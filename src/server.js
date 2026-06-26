const express = require('express');
const path    = require('path');

// `__dirname` is `<project>/src/` — public dir is one level up
const PROJECT_ROOT = path.join(__dirname, '..');
const PUBLIC_DIR   = path.join(PROJECT_ROOT, 'public');
const PORT         = process.env.PORT || 3000;

// File extensions the browser will not infer correctly on its own
const CUSTOM_MIME_TYPES = {
  '.wasm': 'application/wasm',
  '.drc':  'application/octet-stream',
  '.font': 'application/octet-stream',
  '.icon': 'application/octet-stream',
  '.ktx2': 'image/ktx2',
};

const app = express();

// ── Request logging ───────────────────────────────────────────────────────────

app.use((req, res, next) => {
  const requestStartTime = Date.now();
  res.on('finish', () => {
    const elapsedMs      = Date.now() - requestStartTime;
    const contentLength  = res.getHeader('content-length') ?? '-';
    const statusCode     = res.statusCode;
    const logLine        = `[${statusCode}] ${req.method} ${req.url}  ${contentLength}b  ${elapsedMs}ms`;
    if (statusCode >= 400) {
      console.warn(logLine);
    } else {
      console.log(logLine);
    }
  });
  next();
});

// ── MIME types ────────────────────────────────────────────────────────────────

// Set correct Content-Type for extensions Express doesn't know about.
// This middleware runs before static() so the header is set before the file streams.
app.use((req, res, next) => {
  const fileExtension = path.extname(req.path).toLowerCase();
  const mimeType      = CUSTOM_MIME_TYPES[fileExtension];
  if (mimeType) {
    res.setHeader('Content-Type', mimeType);
  }
  next();
});

// ── Cross-origin headers ──────────────────────────────────────────────────────

// Web Workers that load sub-resources (e.g. dracoworker fetching draco_decoder.wasm)
// need the response to carry Cross-Origin-Resource-Policy so the browser allows it.
// We do NOT set COEP/COOP — those headers would require every resource to declare
// CORP, which is unnecessary here since we serve everything from the same origin.
app.use('/assets', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  next();
});

// ── Static files ──────────────────────────────────────────────────────────────

app.use(express.static(PUBLIC_DIR, {
  index:        'index.html',
  etag:         false,  // disable ETags during development to avoid stale-cache issues
  lastModified: false,
  setHeaders(res, filePath) {
    // Tell browsers not to cache our patched JS bundles between restarts
    if (path.extname(filePath).toLowerCase() === '.js') {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

// ── SPA / 404 fallback ────────────────────────────────────────────────────────

// If a request has a file extension (but wasn't found by static middleware), it's a
// missing asset — return 404 instead of silently serving index.html, which would
// make asset-load failures impossible to diagnose.
app.get('*', (req, res) => {
  const fileExtension = path.extname(req.path);
  const isAssetRequest = fileExtension !== '' && fileExtension !== '.html';

  if (isAssetRequest) {
    console.error(`[404] Asset not found: ${req.url}`);
    res.status(404).send(`Asset not found: ${req.path}`);
    return;
  }

  // Extensionless paths are treated as SPA page routes
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// ── Start (only when run directly, not when required by tests) ────────────────

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\nMessenger (offline build) → http://localhost:${PORT}\n`);
  });
}

module.exports = { app };
