const express = require('express');
const db = require('./db');
const { ensureAuthenticated } = require('./auth-middleware');

const router = express.Router();

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, googleId, ...rest } = user;
  return rest;
}

// A small, safe list of avatar emojis users can pick from.
const AVAILABLE_AVATARS = ['🙂', '😎', '🦊', '🐱', '🐼', '🐸', '🦉', '🐧', '🦄', '🐙', '🌟', '🚀'];

router.get('/api/profile', ensureAuthenticated, (req, res) => {
  const user = db.findUserById(req.session.userId);
  if (!user) return res.status(404).json({ error: 'not_found' });
  res.json({ user: publicUser(user), availableAvatars: AVAILABLE_AVATARS });
});

router.put('/api/profile', ensureAuthenticated, (req, res) => {
  const { username, avatar, wantToLearn, canTeach } = req.body || {};

  const changes = {};

  if (typeof username === 'string' && username.trim()) {
    changes.username = username.trim().slice(0, 40);
  }

  if (typeof avatar === 'string' && AVAILABLE_AVATARS.includes(avatar)) {
    changes.avatar = avatar;
  }

  if (Array.isArray(wantToLearn)) {
    changes.wantToLearn = wantToLearn
      .filter(s => typeof s === 'string' && s.trim())
      .map(s => s.trim().slice(0, 30))
      .slice(0, 12);
  }

  if (Array.isArray(canTeach)) {
    changes.canTeach = canTeach
      .filter(s => typeof s === 'string' && s.trim())
      .map(s => s.trim().slice(0, 30))
      .slice(0, 12);
  }

  const updated = db.updateUser(req.session.userId, changes);
  res.json({ user: publicUser(updated) });
});

module.exports = router;
