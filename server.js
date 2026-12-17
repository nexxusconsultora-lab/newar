const express = require('express');
const path = require('path');
const { createPlatformService } = require('./platform_server.js');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';
const platformService = createPlatformService({ rootDir: __dirname });

// Prevent serving internal tooling/config/store directories & apply security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const blocked = ['/scripts', '/tests', '/cloudflare-worker', '/.github', '/.git', '/.newar-store', '/platform_server.js'];
  if (blocked.some((prefix) => req.path === prefix || req.path.startsWith(prefix + '/'))) {
    return res.status(404).end();
  }
  next();
});

// Mount authenticated API routes (NEWAR OWNER, NEWAR CLIENTES, status público)
platformService.attachToExpress(app, express);

app.use(express.static(__dirname, {
  dotfiles: 'deny',
  index: 'index.html',
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.json')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// Return 404 for missing data/asset/script files instead of HTML fallback
app.use((req, res, next) => {
  if (
    req.path.startsWith('/data/') ||
    req.path.startsWith('/assets/') ||
    req.path.startsWith('/fonts/') ||
    /\.[a-z0-9]+$/i.test(req.path)
  ) {
    return res.status(404).end();
  }
  next();
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Safe error handler (never leaks internal stack traces)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (req.path && req.path.startsWith('/api/')) {
    return res.status(err && err.status ? err.status : 500).json({ ok: false, error: 'Error interno al procesar la solicitud.' });
  }
  res.status(500).send('Error interno del servidor.');
});

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`NEWAR server listening on http://${HOST}:${PORT}`);
  });
}

module.exports = app;
