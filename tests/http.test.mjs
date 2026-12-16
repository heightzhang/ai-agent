import assert from "node:assert/strict";
import { test } from "node:test";
import { createHttp } from "../packages/http/src/index.ts";
import { http as webHttp } from "../apps/web/src/http.ts";
import { http as adminHttp } from "../apps/admin/src/http.ts";
import { getClientHealth } from "../apps/web/src/client-api/system/health.api.ts";
import { postClientPing } from "../apps/web/src/client-api/system/ping.api.ts";
import {
  BizCode,
  buildFailure,
  buildSuccess,
} from "../packages/contracts/src/index.ts";

const meta = {
  requestId: "test-request",
  timestamp: "2026-12-15T00:00:00.000Z",
};
const success = buildSuccess({ value: "response" }, meta);

test("query adapters preserve successful envelopes and delegate to the existing HTTP methods", async (t) => {
  const health = buildSuccess({ service: "api", env: "test" }, meta);
  const ping = buildSuccess(
    { service: "api", env: "test", message: "pong, client-web" },
    meta,
  );
  t.mock.method(webHttp, "get", async (path) => {
    assert.equal(path, "/health");
    return health;
  });
  t.mock.method(webHttp, "post", async (path, payload) => {
    assert.equal(path, "/rpc/system/ping");
    assert.deepEqual(payload, { name: "client-web" });
    return ping;
  });
  assert.equal(await getClientHealth(), health);
  assert.equal(await postClientPing({ name: "client-web" }), ping);
});

test("query adapters reject both business and transport failure envelopes", async (t) => {
  let response;
  t.mock.method(webHttp, "get", async () => response);
  t.mock.method(webHttp, "post", async () => response);
  for (const [code, message] of [
    [BizCode.COMMON_INVALID_REQUEST, "Invalid request payload"],
    [BizCode.SYSTEM_INTERNAL_ERROR, "API request failed"],
  ]) {
    response = buildFailure({ code, message }, meta);
    await assert.rejects(getClientHealth(), { message: `${code}: ${message}` });
    await assert.rejects(postClientPing({ name: "" }), {
      message: `${code}: ${message}`,
    });
  }
});

test("GET merges existing queries and preserves false, zero, and encoded values", async (t) => {
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    assert.equal(url.origin, "https://api.example.test");
    assert.equal(url.pathname, "/items");
    assert.equal(url.searchParams.get("keep"), "yes");
    assert.equal(url.searchParams.get("replace"), "new");
    assert.equal(url.searchParams.get("q"), "space & /");
    assert.equal(url.searchParams.get("count"), "0");
    assert.equal(url.searchParams.get("enabled"), "false");
    assert.equal(url.searchParams.has("omitted"), false);
    assert.equal(init.method, "GET");
    assert.equal(init.body, undefined);
    return Response.json(success);
  });
  const http = createHttp(() => "https://api.example.test");
  assert.deepEqual(
    await http.get("/items?keep=yes&replace=old", {
      query: {
        replace: "new",
        q: "space & /",
        count: 0,
        enabled: false,
        omitted: undefined,
      },
    }),
    success,
  );
});

test("POST serializes JSON and merges every supported HeadersInit shape", async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, "fetch", async (_input, init) => {
    assert.equal(init.method, "POST");
    assert.equal(init.headers.get("content-type"), "application/json");
    assert.equal(init.headers.get("x-request-source"), "test");
    assert.equal(init.credentials, "omit");
    assert.equal(init.signal, controller.signal);
    assert.deepEqual(JSON.parse(init.body), { name: " web " });
    return Response.json(success);
  });
  const http = createHttp(() => "https://api.example.test");
  for (const headers of [
    { "x-request-source": "test" },
    [["x-request-source", "test"]],
    new Headers({ "x-request-source": "test" }),
  ]) {
    await http.post(
      "/ping",
      { name: " web " },
      {
        init: { headers, signal: controller.signal, credentials: "omit" },
      },
    );
  }
});

test("HTTP business failures preserve their error details and server metadata", async (t) => {
  const failure = buildFailure(
    {
      code: BizCode.COMMON_INVALID_REQUEST,
      message: "Invalid request payload",
      details: { formErrors: [], fieldErrors: { name: ["Required"] } },
    },
    meta,
  );
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(failure, { status: 400 }),
  );
  const http = createHttp(() => "https://api.example.test");
  assert.deepEqual(await http.post("/ping", {}), failure);
});

test("network failures and actual timeouts produce logged, distinct failure envelopes", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const http = createHttp(() => "https://api.example.test");
  let error;
  t.mock.method(globalThis, "fetch", async () => {
    throw error;
  });
  for (const [failure, code] of [
    [new TypeError("fetch failed"), BizCode.SYSTEM_INTERNAL_ERROR],
    [
      new DOMException("timed out", "TimeoutError"),
      BizCode.SYSTEM_UPSTREAM_TIMEOUT,
    ],
  ]) {
    error = failure;
    const result = await http.get("/health");
    assert.equal(result.ok, false);
    assert.equal(result.error.code, code);
    assert.equal(result.meta.requestId, "unavailable");
    assert.ok(Number.isFinite(Date.parse(result.meta.timestamp)));
  }
  assert.equal(log.mock.callCount(), 2);
});

test("cancellation and unexpected programming exceptions are not converted to timeouts", async (t) => {
  const http = createHttp(() => "https://api.example.test");
  let error;
  t.mock.method(globalThis, "fetch", async () => {
    throw error;
  });
  for (const failure of [
    new DOMException("cancelled", "AbortError"),
    new Error("unexpected bug"),
  ]) {
    error = failure;
    await assert.rejects(http.get("/health"), (actual) => actual === failure);
  }
});

test("configuration and serialization errors fail before attempting a network request", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch");
  const configurationError = new Error("missing API URL");
  const http = createHttp(() => {
    throw configurationError;
  });
  await assert.rejects(
    http.get("/health"),
    (error) => error === configurationError,
  );
  const circular = {};
  circular.self = circular;
  await assert.rejects(
    createHttp(() => "https://api.example.test").post("/ping", circular),
    TypeError,
  );
  assert.equal(fetch.mock.callCount(), 0);
});

test("invalid JSON, invalid envelopes, and contradictory HTTP status remain explicit errors", async (t) => {
  const http = createHttp(() => "https://api.example.test");
  let response;
  t.mock.method(globalThis, "fetch", async () => response);
  for (const invalid of [
    new Response("<html>upstream failed</html>", { status: 502 }),
    Response.json({ ok: true }),
    Response.json(success, { status: 500 }),
  ]) {
    response = invalid;
    await assert.rejects(http.get("/health"));
  }
});

test("web/admin server facades read private configuration per call without requiring public values", async (t) => {
  const keys = [
    "APP_ENV",
    "API_BASE_URL",
    "NEXT_PUBLIC_APP_ENV",
    "NEXT_PUBLIC_API_BASE_URL",
  ];
  const original = Object.fromEntries(
    keys.map((key) => [key, process.env[key]]),
  );
  t.after(() => {
    for (const key of keys) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  });
  process.env.APP_ENV = "test";
  delete process.env.NEXT_PUBLIC_APP_ENV;
  delete process.env.NEXT_PUBLIC_API_BASE_URL;
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url.origin, process.env.API_BASE_URL);
    return Response.json(success);
  });
  for (const http of [webHttp, adminHttp]) {
    for (const base of [
      "https://first.example.test",
      "https://second.example.test",
    ]) {
      process.env.API_BASE_URL = base;
      assert.deepEqual(await http.get("/health"), success);
    }
  }
});
