const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { passport, GOOGLE_ENABLED } = require('./passport-config');

const router = express.Router();

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, googleId, ...rest } = user;
  return rest;
}

// --- Email + password ------------------------------------------------

router.post('/api/auth/register', async (req, res) => {
  const { email, password, username } = req.body || {};

  if (!email || !password || !username) {
    return res.status(400).json({ error: 'missing_fields' });
  }

  if (db.findUserByEmail(email)) {
    return res.status(409).json({ error: 'email_taken' });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = db.createUser({
    id: crypto.randomUUID(),
    email,
    passwordHash,
    googleId: null,
    username,
    avatar: '🙂',
    wantToLearn: [],
    canTeach: [],
    createdAt: new Date().toISOString()
  });

  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

router.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'missing_fields' });
  }

  const user = db.findUserByEmail(email);

  if (!user || !user.passwordHash) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

router.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

router.get('/api/auth/me', (req, res) => {
  if (!req.session || !req.session.userId) {
    return res.json({ user: null, googleEnabled: GOOGLE_ENABLED });
  }
  const user = db.findUserById(req.session.userId);
  res.json({ user: publicUser(user), googleEnabled: GOOGLE_ENABLED });
});

// --- Google OAuth ------------------------------------------------------

if (GOOGLE_ENABLED) {
  router.get('/auth/google', passport.authenticate('google', {
    scope: ['profile', 'email']
  }));

  router.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/login.html?error=google' }),
    (req, res) => {
      // passport.authenticate populates req.user; mirror it into our
      // own simple session so the rest of the app only has to know
      // about req.session.userId.
      req.session.userId = req.user.id;
      res.redirect('/index.html');
    });
} else {
  // Friendly fallback if Google credentials aren't configured.
  router.get('/auth/google', (req, res) => {
    res.redirect('/login.html?error=google_not_configured');
  });
}

module.exports = router;
