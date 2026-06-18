require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const http = require('http');
const { Server } = require('socket.io');

const { passport } = require('./passport-config');
const authRoutes = require('./auth-routes');
const profileRoutes = require('./profile-routes');
const roomRoutes = require('./rooms-routes');
const { registerSocketHandlers } = require('./socket-handlers');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// --- Core middleware -------------------------------------------------------

app.use(express.json());

const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'skillswap-dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 * 7 // 1 week
  }
});

app.use(sessionMiddleware);
app.use(passport.initialize());
app.use(passport.session());

// --- Static files -----------------------------------------------------------
//
// Everything now lives in this one folder (server code, the JSON "database",
// and the browser-facing files all side by side). We can't just hand the
// whole folder to express.static() like before, or visitors could download
// server.js, db-data.json (which has password hashes!), package.json, etc.
// Instead we explicitly list the files that ARE safe to serve to the browser.

const PUBLIC_FILES = new Set([
  'index.html', 'login.html', 'profile.html', 'room.html',
  'variables.css', 'style.css', 'clouds.css', 'auth.css', 'profile.css', 'room.css',
  'i18n.js', 'main.js', 'auth.js', 'profile.js', 'room.js', 'webrtc.js',
  'en.json', 'he.json', 'ar.json'
]);

app.use((req, res, next) => {
  const fileName = req.path.replace(/^\//, '');
  if (PUBLIC_FILES.has(fileName)) {
    return res.sendFile(path.join(__dirname, fileName));
  }
  next();
});

// --- API routes --------------------------------------------------------------

app.use(authRoutes);
app.use(profileRoutes);
app.use(roomRoutes);

// Fallback to the home page for unknown routes (simple SPA-ish behaviour
// for direct links, while still serving real static files above).
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/auth')) return next();
  res.sendFile(path.join(__dirname, 'index.html'));
});

// --- Real-time -----------------------------------------------------------------

registerSocketHandlers(io, sessionMiddleware, passport);

// --- Start ------------------------------------------------------------------------

server.listen(PORT, () => {
  console.log(`SkillSwap server running at http://localhost:${PORT}`);
});
