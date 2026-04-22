const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");
const { generateMarketSnapshot } = require("./lib/marketData");
const { rankSignals } = require("./lib/signalEngine");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8"
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function serveFile(response, filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[extension] || "application/octet-stream";

  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendJson(response, 404, { error: "Not found" });
      return;
    }

    response.writeHead(200, { "Content-Type": contentType });
    response.end(data);
  });
}

function buildPayload(url) {
  const minimumConfidence = Number(url.searchParams.get("minConfidence") || 0);
  const maxRisk = Number(url.searchParams.get("maxRisk") || 10);
  const snapshot = generateMarketSnapshot();
  const signals = rankSignals(snapshot).filter(
    (signal) => signal.confidence >= minimumConfidence && signal.risk <= maxRisk
  );

  return {
    app: "crypto-short-finder",
    generatedAt: new Date(snapshot.updatedAt).toISOString(),
    provider: snapshot.provider,
    filters: {
      minConfidence: minimumConfidence,
      maxRisk
    },
    overview: {
      assetsScanned: snapshot.assets.length,
      highConvictionSetups: signals.filter((signal) => signal.confidence >= 70).length,
      averageConfidence: signals.length
        ? Math.round(signals.reduce((sum, signal) => sum + signal.confidence, 0) / signals.length)
        : 0
    },
    signals
  };
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      app: "crypto-short-finder",
      time: new Date().toISOString()
    });
    return;
  }

  if (url.pathname === "/api/signals") {
    sendJson(response, 200, buildPayload(url));
    return;
  }

  let requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  requestedPath = requestedPath.replace(/^\/+/, "");
  const safePath = path.normalize(path.join(PUBLIC_DIR, requestedPath));

  if (!safePath.startsWith(PUBLIC_DIR)) {
    sendJson(response, 403, { error: "Forbidden" });
    return;
  }

  serveFile(response, safePath);
});

server.listen(PORT, HOST, () => {
  console.log(`crypto-short-finder is running at http://${HOST}:${PORT}`);
});
