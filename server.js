const express = require('express');
const path = require('path');
const { createPlatformService } = require('./platform_server.js');

const app = express();
const trustProxyRaw = process.env.NEWAR_TRUST_PROXY;
if (trustProxyRaw === 'false' || trustProxyRaw === '0') {
  app.set('trust proxy', false);
} else if (trustProxyRaw === '1' || trustProxyRaw === '2') {
  app.set('trust proxy', Number(trustProxyRaw));
} else {
  app.set('trust proxy', 1);
}
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';
const platformService = createPlatformService({ rootDir: __dirname });

// Prevent serving internal tooling/config/store/backup/lock files (including encoded/traversal variants) & apply security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const rawUrlPath = String(req.originalUrl || req.url || req.path || '').split('?')[0].split('#')[0];
  let decoded = rawUrlPath;
  for (let i = 0; i < 3; i += 1) {
    try {
      const nextDecoded = decodeURIComponent(decoded);
      if (nextDecoded === decoded) break;
      decoded = nextDecoded;
    } catch (_) {
      return res.status(404).end();
    }
  }
  if (decoded.includes('\0') || rawUrlPath.includes('\0')) {
    return res.status(404).end();
  }
  const slashNorm = decoded.replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  if (slashNorm.split('/').some((seg) => seg === '..')) {
    return res.status(404).end();
  }
  const normalized = path.posix.normalize(slashNorm).toLowerCase();
  const blocked = [
    '/scripts',
    '/tests',
    '/cloudflare-worker',
    '/.github',
    '/.git',
    '/.newar-store',
    '/backups',
    '/server.js',
    '/platform_server.js',
    '/auth_service.js',
    '/authz_service.js',
    '/owner_security.js',
    '/mp_billing_service.js',
    '/mp_ledger.json',
    '/platform_state.json',
    '/package.json',
    '/package-lock.json',
    '/.env',
    '/.env.example'
  ];
  const segments = normalized.split('/').filter(Boolean);
  const hasSensitiveDot = segments.some((seg) => seg.startsWith('.') && seg !== '.well-known');
  const hasSensitiveSuffix = normalized.endsWith('.lock') || normalized.includes('mp_ledger') || normalized.includes('platform_state') || normalized.includes('owner_mfa_key');
  if (
    hasSensitiveDot
    || hasSensitiveSuffix
    || blocked.some((prefix) => normalized === prefix || normalized.startsWith(prefix + '/'))
  ) {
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
