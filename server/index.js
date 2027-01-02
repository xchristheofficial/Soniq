// SONIQ server entry point: Express API + static frontend + WebSocket collab.
const http = require('http');
const path = require('path');
const express = require('express');
const config = require('./config/env');
const { driver } = require('./db/database'); // ensures DB + schema are ready
const { seedIfEmpty } = require('./db/seed');
seedIfEmpty(); // fresh DB -> demo creators/beats/samples appear automatically
const { apiLimiter, authLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { attachCollabSocket } = require('./realtime/collabSocket');

const authRoutes = require('./routes/auth.routes');
const projectsRoutes = require('./routes/projects.routes');
const feedRoutes = require('./routes/feed.routes');
const samplesRoutes = require('./routes/samples.routes');
const usersRoutes = require('./routes/users.routes');

const app = express();
app.disable('x-powered-by');

// Permissive CORS (same-origin by default; set CORS_ORIGIN to lock down).
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});

app.use(express.json({ limit: '2mb' }));

app.get('/health', (req, res) => {
  res.json({ ok: true, env: config.NODE_ENV, driver, uptimeSeconds: Math.round(process.uptime()) });
});

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/samples', samplesRoutes);
app.use('/api/users', usersRoutes);

// Frontend (multi-page app in public/)
app.use(express.static(config.publicDir, { extensions: ['html'] }));

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return notFound(req, res);
  return res.status(404).send('<!DOCTYPE html><title>404 — SONIQ</title><body style="background:#07080c;color:#f4f6fb;font-family:Inter,sans-serif;display:grid;place-items:center;height:100vh;margin:0"><div><h1>404</h1><p>That page drifted off the grid. <a style="color:#00f0ff" href="/">Back to SONIQ</a></p></div></body>');
});
app.use(errorHandler);

const server = http.createServer(app);
const collab = attachCollabSocket(server);

server.listen(config.port, config.host, () => {
  console.log(`[soniq] Listening on http://${config.host}:${config.port} (${config.NODE_ENV}, db: ${driver})`);
  console.log(`[soniq] Studio: http://localhost:${config.port}/studio.html`);
});

function shutdown(signal) {
  console.log(`[soniq] ${signal} received — shutting down…`);
  collab.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', shutdown.bind(null, 'SIGINT'));
process.on('SIGTERM', shutdown.bind(null, 'SIGTERM'));

module.exports = { app, server, collab, path };
