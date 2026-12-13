const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

// Prevent serving internal tooling/config directories & apply security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const blocked = ['/scripts', '/tests', '/cloudflare-worker', '/.github', '/.git'];
  if (blocked.some((prefix) => req.path === prefix || req.path.startsWith(prefix + '/'))) {
    return res.status(404).end();
  }
  next();
});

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

app.listen(PORT, HOST, () => {
  console.log(`NEWAR server listening on http://${HOST}:${PORT}`);
});
