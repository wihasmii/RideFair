#!/usr/bin/env node
/**
 * CORS proxy for local ICP development on web.
 *
 * The dfx replica at 127.0.0.1:4943 doesn't send CORS headers, so the browser
 * blocks requests from the Expo app (e.g. localhost:8081). This proxy:
 * - Listens on PORT (default 8081)
 * - Forwards /api/* to the dfx replica (127.0.0.1:4943)
 * - Forwards everything else to the Expo Metro server (8082)
 *
 * Usage:
 *   Terminal 1: npx expo start --web --port 8082
 *   Terminal 2: node scripts/dev-proxy.js
 *   Open: http://localhost:8081
 *
 * Or: npm run web:dev (runs both)
 */

const http = require('http');
const httpProxy = require('http-proxy');

const PROXY_PORT = parseInt(process.env.PROXY_PORT || '8081', 10);
const EXPO_PORT = parseInt(process.env.EXPO_PORT || '8082', 10);
const ICP_REPLICA = process.env.ICP_REPLICA || 'http://127.0.0.1:4943';
const GPS_AGGREGATOR = process.env.GPS_AGGREGATOR || 'http://127.0.0.1:3001';

const proxy = httpProxy.createProxyServer({});

const server = http.createServer((req, res) => {
  if (req.url?.startsWith('/api')) {
    proxy.web(req, res, { target: ICP_REPLICA });
  } else if (req.url?.startsWith('/gps')) {
    // Forward /gps/* to GPS aggregator (e.g. /gps/drivers/nearby -> localhost:3001/drivers/nearby)
    const path = req.url.replace(/^\/gps/, '') || '/';
    req.url = path;
    proxy.web(req, res, { target: GPS_AGGREGATOR });
  } else {
    proxy.web(req, res, { target: `http://127.0.0.1:${EXPO_PORT}` });
  }
});

proxy.on('error', (err, req, res) => {
  console.error('[Proxy] Error:', err.message);
  if (res.writeHead) {
    res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end('Proxy error: ' + err.message);
  }
});

// WebSocket upgrades for driver GPS pings (frontend connects to ws://host:8081/gps)
server.on('upgrade', (req, socket, head) => {
  if (req.url?.startsWith('/gps')) {
    const path = req.url.replace(/^\/gps/, '') || '/';
    req.url = path;
    proxy.ws(req, socket, head, { target: GPS_AGGREGATOR });
    return;
  }
  socket.destroy();
});

server.listen(PROXY_PORT, () => {
  console.log(`[Proxy] CORS proxy running on http://localhost:${PROXY_PORT}`);
  console.log(`[Proxy] /api/* -> ${ICP_REPLICA}`);
  console.log(`[Proxy] /gps/* -> ${GPS_AGGREGATOR} (HTTP + WebSocket)`);
  console.log(`[Proxy] /*     -> http://127.0.0.1:${EXPO_PORT}`);
  console.log(`[Proxy] Run Expo first: npx expo start --web --port ${EXPO_PORT}`);
});
