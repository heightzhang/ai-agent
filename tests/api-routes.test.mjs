import assert from "node:assert/strict";
import { test } from "node:test";
import { HealthResponseSchema } from "../packages/contracts/src/system/health.contract.ts";
import { PingResponseSchema } from "../packages/contracts/src/system/ping.contract.ts";
import { CatalogListResponseSchema } from "../packages/contracts/src/catalog/list.contract.ts";
import { UserProfileResponseSchema } from "../packages/contracts/src/user/profile.contract.ts";
import { OrderDetailResponseSchema } from "../packages/contracts/src/order/detail.contract.ts";

const baseUrl = process.env.API_TEST_BASE_URL ?? "http://127.0.0.1:8787";

async function request(path, init) {
  const response = await fetch(new URL(path, baseUrl), {
    ...init,
    signal: AbortSignal.timeout(5_000),
  });
  const result = await response.json();
  assert.match(result.meta.requestId, /^[0-9a-f-]{36}$/);
  assert.ok(Number.isFinite(Date.parse(result.meta.timestamp)));
  return { response, result };
}

for (const [path, schema] of [
  ["/health", HealthResponseSchema],
  ["/rpc/catalog/list", CatalogListResponseSchema],
  ["/rpc/user/profile", UserProfileResponseSchema],
  ["/rpc/order/detail", OrderDetailResponseSchema],
]) {
  test(`mounted GET ${path} returns its shared response contract`, async () => {
    const { response, result } = await request(path);
    assert.equal(response.status, 200);
    assert.equal(result.ok, true);
    schema.parse(result.data);
  });
}

test("mounted ping receives the schema-transformed input", async () => {
  const { response, result } = await request("/rpc/system/ping", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "  web  " }),
  });
  assert.equal(response.status, 200);
  assert.equal(result.ok, true);
  PingResponseSchema.parse(result.data);
  assert.equal(result.data.message, "pong, web");
});

test("mounted ping preserves flattened validation failures", async () => {
  for (const payload of [{}, { name: "   " }, { name: 123 }]) {
    const { response, result } = await request("/rpc/system/ping", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    assert.equal(response.status, 400);
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "COMMON.INVALID_REQUEST");
    assert.equal(result.error.message, "Invalid request payload");
    assert.deepEqual(result.error.details.formErrors, []);
    assert.ok(result.error.details.fieldErrors.name.length > 0);
    assert.ok(!("data" in result));
  }
});

test("subroute JSON errors reach the app-level error handler", async () => {
  const { response, result } = await request("/rpc/system/ping", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{",
  });
  assert.equal(response.status, 400);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "COMMON.INVALID_REQUEST");
  assert.equal(result.error.message, "Malformed JSON in request body");
});

test("unknown root and nested paths retain the app-level 404 envelope", async () => {
  for (const path of ["/missing", "/rpc/catalog/missing"]) {
    const { response, result } = await request(path);
    assert.equal(response.status, 404);
    assert.equal(result.ok, false);
    assert.deepEqual(result.error, {
      code: "COMMON.NOT_FOUND",
      message: "Not found",
    });
  }
});

test("public demo routes allow browser JSON requests without credentialed CORS", async () => {
  const origin = "http://localhost:3000";
  const preflight = await fetch(new URL("/rpc/system/ping", baseUrl), {
    method: "OPTIONS",
    headers: {
      origin,
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type",
    },
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
  assert.ok(
    preflight.headers.get("access-control-allow-methods").includes("POST"),
  );
  assert.ok(
    preflight.headers
      .get("access-control-allow-headers")
      .includes("content-type"),
  );
  assert.equal(preflight.headers.get("access-control-allow-credentials"), null);

  const { response } = await request("/rpc/system/ping", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: "{}",
  });
  assert.equal(response.status, 400);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
});
