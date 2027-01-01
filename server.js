const { randomUUID } = require("node:crypto");
const { performance } = require("node:perf_hooks");
const express = require("express");
const packageJson = require("./package.json");

const app = express();
const PORT = Number.parseInt(process.env.PORT || "3000", 10);

app.disable("x-powered-by");
app.locals.isShuttingDown = false;

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

// Generate correlation IDs on the server; never trust a client-supplied ID.
app.use((req, res, next) => {
  const requestId = randomUUID();
  const startedAt = performance.now();

  res.setHeader("X-Request-ID", requestId);
  res.on("finish", () => {
    // Log the URL path only. Query strings may contain credentials or personal data.
    console.log(JSON.stringify({
      event: "http_request",
      request_id: requestId,
      method: req.method,
      path: req.path,
      status_code: res.statusCode,
      duration_ms: Number((performance.now() - startedAt).toFixed(2))
    }));
  });

  next();
});

app.get("/", (_req, res) => {
  res.json({
    message: "Hello from Node.js on EKS!",
    status: "running"
  });
});

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "healthy"
  });
});

app.get("/ready", (_req, res) => {
  if (app.locals.isShuttingDown) {
    return res.status(503).json({ status: "shutting_down" });
  }

  return res.status(200).json({ status: "ready" });
});

app.get("/version", (_req, res) => {
  res.status(200).json({
    version: packageJson.version,
    commit: process.env.GIT_COMMIT || "unknown"
  });
});

// Keep the app importable so tests can run it on an ephemeral port.
if (require.main === module) {
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });

  const shutdown = (signal) => {
    if (app.locals.isShuttingDown) {
      return;
    }

    // Fail readiness before closing the listener so Kubernetes can drain traffic.
    app.locals.isShuttingDown = true;
    console.log(`${signal} received; marking the app unready and closing HTTP server`);

    server.close((error) => {
      if (error) {
        console.error("Failed to close HTTP server cleanly:", error);
        process.exitCode = 1;
      }
    });
  };

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

module.exports = app;
