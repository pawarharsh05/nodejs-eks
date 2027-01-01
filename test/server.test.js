const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const app = require("../server");
const packageJson = require("../package.json");

async function startServer(t) {
  const server = app.listen(0, "127.0.0.1");

  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  return `http://127.0.0.1:${server.address().port}`;
}

function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    http.get(url, options, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => resolve({ response, body }));
    }).on("error", reject);
  });
}

test("GET / returns the application status payload", async (t) => {
  const baseUrl = await startServer(t);
  const { response, body } = await request(baseUrl);

  assert.equal(response.statusCode, 200);
  assert.ok(response.headers["content-type"].includes("application/json"));
  assert.deepEqual(JSON.parse(body), {
    message: "Hello from Node.js on EKS!",
    status: "running"
  });
});

test("GET /health returns a healthy response", async (t) => {
  const baseUrl = await startServer(t);
  const { response, body } = await request(`${baseUrl}/health`);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(body), { status: "healthy" });
});

test("GET /ready returns a readiness response", async (t) => {
  const previousState = app.locals.isShuttingDown;
  app.locals.isShuttingDown = false;
  t.after(() => { app.locals.isShuttingDown = previousState; });

  const baseUrl = await startServer(t);
  const { response, body } = await request(`${baseUrl}/ready`);

  assert.equal(response.statusCode, 200);
  assert.ok(response.headers["content-type"].includes("application/json"));
  assert.deepEqual(JSON.parse(body), { status: "ready" });
});

test("GET /ready returns 503 while the app is draining", async (t) => {
  const previousState = app.locals.isShuttingDown;
  app.locals.isShuttingDown = true;
  t.after(() => { app.locals.isShuttingDown = previousState; });

  const baseUrl = await startServer(t);
  const { response, body } = await request(`${baseUrl}/ready`);

  assert.equal(response.statusCode, 503);
  assert.deepEqual(JSON.parse(body), { status: "shutting_down" });
});

test("GET /version reports the package version and build commit", async (t) => {
  const baseUrl = await startServer(t);
  const { response, body } = await request(`${baseUrl}/version`);

  assert.equal(response.statusCode, 200);
  assert.ok(response.headers["content-type"].includes("application/json"));
  assert.deepEqual(JSON.parse(body), {
    version: packageJson.version,
    commit: process.env.GIT_COMMIT || "unknown"
  });
});

test("GET /version reports an injected build commit", async (t) => {
  const previousCommit = process.env.GIT_COMMIT;
  process.env.GIT_COMMIT = "test-commit-sha";

  t.after(() => {
    if (previousCommit === undefined) {
      delete process.env.GIT_COMMIT;
    } else {
      process.env.GIT_COMMIT = previousCommit;
    }
  });

  const baseUrl = await startServer(t);
  const { response, body } = await request(`${baseUrl}/version`);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(body), {
    version: packageJson.version,
    commit: "test-commit-sha"
  });
});

test("responses include baseline security headers", async (t) => {
  const baseUrl = await startServer(t);

  for (const path of ["/", "/health", "/ready", "/version", "/missing"]) {
    const { response } = await request(`${baseUrl}${path}`);

    assert.equal(response.headers["x-content-type-options"], "nosniff");
    assert.equal(response.headers["x-frame-options"], "DENY");
    assert.equal(
      response.headers["referrer-policy"],
      "strict-origin-when-cross-origin"
    );
    assert.equal(
      response.headers["permissions-policy"],
      "camera=(), microphone=(), geolocation=()"
    );
    assert.match(response.headers["x-request-id"], /^[0-9a-f-]{36}$/);
    assert.equal(response.headers["x-powered-by"], undefined);
  }
});

test("request IDs are unique and do not trust client-supplied values", async (t) => {
  const baseUrl = await startServer(t);
  const first = await request(baseUrl, {
    headers: { "X-Request-ID": "client-controlled-id" }
  });
  const second = await request(`${baseUrl}/health`);

  const firstId = first.response.headers["x-request-id"];
  const secondId = second.response.headers["x-request-id"];

  assert.match(firstId, /^[0-9a-f-]{36}$/);
  assert.notEqual(firstId, "client-controlled-id");
  assert.notEqual(secondId, firstId);
});

test("request logs are structured and exclude query-string secrets", async (t) => {
  const baseUrl = await startServer(t);
  const originalLog = console.log;
  const entries = [];
  let responseRequestId;
  console.log = (message) => entries.push(message);

  try {
    const { response } = await request(
      `${baseUrl}/ready?access_token=do-not-log-this`
    );
    assert.equal(response.statusCode, 200);
    responseRequestId = response.headers["x-request-id"];
  } finally {
    console.log = originalLog;
  }

  assert.equal(entries.length, 1);
  const record = JSON.parse(entries[0]);

  assert.equal(record.event, "http_request");
  assert.equal(record.request_id, responseRequestId);
  assert.equal(record.method, "GET");
  assert.equal(record.path, "/ready");
  assert.equal(record.status_code, 200);
  assert.ok(record.duration_ms >= 0);
  assert.equal(entries[0].includes("do-not-log-this"), false);
  assert.equal(entries[0].includes("access_token"), false);
});

test("unknown routes return 404", async (t) => {
  const baseUrl = await startServer(t);
  const { response } = await request(`${baseUrl}/missing`);

  assert.equal(response.statusCode, 404);
});

test("Express does not disclose its framework header", async (t) => {
  const baseUrl = await startServer(t);
  const { response } = await request(baseUrl);

  assert.equal(response.headers["x-powered-by"], undefined);
});
