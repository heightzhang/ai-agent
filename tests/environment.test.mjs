import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { getWebServerEnv } from "../apps/web/src/env.server.ts";
import { getWebClientEnv } from "../apps/web/src/env.client.ts";
import { getAdminServerEnv } from "../apps/admin/src/env.server.ts";
import { getAdminClientEnv } from "../apps/admin/src/env.client.ts";
import { getApiEnv } from "../apps/api/src/env.ts";

const keys = [
  "APP_ENV",
  "API_BASE_URL",
  "NEXT_PUBLIC_APP_ENV",
  "NEXT_PUBLIC_API_BASE_URL",
];
let original;

beforeEach(() => {
  original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];
});

afterEach(() => {
  for (const key of keys) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
});

for (const [app, server, client] of [
  ["web", getWebServerEnv, getWebClientEnv],
  ["admin", getAdminServerEnv, getAdminClientEnv],
]) {
  test(`${app}: server and browser readers use their own configuration`, () => {
    for (const mode of ["development", "test", "production"]) {
      process.env.APP_ENV = mode;
      process.env.API_BASE_URL = "http://127.0.0.1:8787";
      process.env.NEXT_PUBLIC_APP_ENV = mode;
      process.env.NEXT_PUBLIC_API_BASE_URL = "https://public-api.example.com";
      assert.deepEqual(server(), {
        APP_ENV: mode,
        API_BASE_URL: "http://127.0.0.1:8787",
      });
      assert.deepEqual(client(), {
        NEXT_PUBLIC_APP_ENV: mode,
        NEXT_PUBLIC_API_BASE_URL: "https://public-api.example.com",
      });
    }
  });

  test(`${app}: missing public variables never fall back to private values`, () => {
    process.env.APP_ENV = "development";
    process.env.API_BASE_URL = "http://127.0.0.1:8787";
    assert.throws(client, /NEXT_PUBLIC_APP_ENV/);
    assert.throws(client, /NEXT_PUBLIC_API_BASE_URL/);
  });

  test(`${app}: missing private variables never fall back to public values`, () => {
    process.env.NEXT_PUBLIC_APP_ENV = "development";
    process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8787";
    assert.throws(server, /APP_ENV/);
    assert.throws(server, /API_BASE_URL/);
  });

  test(`${app}: invalid modes and non-HTTP API URLs are rejected`, () => {
    process.env.APP_ENV = "staging";
    process.env.API_BASE_URL = "http://127.0.0.1:8787";
    process.env.NEXT_PUBLIC_APP_ENV = "staging";
    process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8787";
    assert.throws(server, /APP_ENV/);
    assert.throws(client, /NEXT_PUBLIC_APP_ENV/);

    process.env.APP_ENV = "test";
    process.env.NEXT_PUBLIC_APP_ENV = "test";
    for (const url of [
      "",
      "not-a-url",
      "file:///tmp/api",
      "ftp://example.com",
    ]) {
      process.env.API_BASE_URL = url;
      process.env.NEXT_PUBLIC_API_BASE_URL = url;
      assert.throws(server, /API_BASE_URL/);
      assert.throws(client, /NEXT_PUBLIC_API_BASE_URL/);
    }
  });
}

test("Worker reads bindings instead of process.env", () => {
  process.env.APP_ENV = "production";
  assert.deepEqual(getApiEnv({ APP_ENV: "test" }), { APP_ENV: "test" });
  for (const mode of ["development", "test", "production"]) {
    assert.equal(getApiEnv({ APP_ENV: mode }).APP_ENV, mode);
  }
  for (const bindings of [{}, { APP_ENV: "" }, { APP_ENV: "staging" }]) {
    assert.throws(() => getApiEnv(bindings), /APP_ENV/);
  }
});
