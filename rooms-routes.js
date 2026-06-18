const express = require('express');
const crypto = require('crypto');
const db = require('./db');
const roomState = require('./room-state');
const { ensureAuthenticated } = require('./auth-middleware');

const router = express.Router();

function generateRoomCode() {
  // 6 character, easy-to-read code (no 0/O/1/I confusion)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[crypto.randomInt(alphabet.length)];
  }
  return code;
}

// List all public cloud rooms with how many people are in each right now.
router.get('/api/rooms', (req, res) => {
  const rooms = db.getPublicRooms().map(room => ({
    ...room,
    participants: roomState.getParticipantCount(room.id)
  }));
  res.json({ rooms });
});

// Create a new private room. Returns a join code and a shareable link.
router.post('/api/rooms/private', ensureAuthenticated, (req, res) => {
  const { topic } = req.body || {};
  const code = generateRoomCode();

  const room = db.createPrivateRoom({
    code,
    id: `private-${code}`,
    topic: (typeof topic === 'string' && topic.trim()) ? topic.trim().slice(0, 60) : 'Private Room',
    createdBy: req.session.userId,
    createdAt: new Date().toISOString()
  });

  res.json({ room, joinUrl: `${req.protocol}://${req.get('host')}/room.html?code=${code}` });
});

// Look up a private room by its join code.
router.get('/api/rooms/private/:code', (req, res) => {
  const code = (req.params.code || '').toUpperCase();
  const room = db.findPrivateRoomByCode(code);

  if (!room) {
    return res.status(404).json({ error: 'not_found' });
  }

  res.json({
    room: {
      ...room,
      participants: roomState.getParticipantCount(room.id)
    },
    joinUrl: `${req.protocol}://${req.get('host')}/room.html?code=${code}`
  });
});

module.exports = router;
