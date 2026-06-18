const db = require('./db');
const roomState = require('./room-state');

// Wraps an Express middleware so it can run inside Socket.IO's pipeline.
function wrap(middleware) {
  return (socket, next) => middleware(socket.request, {}, next);
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, googleId, ...rest } = user;
  return rest;
}

function registerSocketHandlers(io, sessionMiddleware, passport) {
  io.use(wrap(sessionMiddleware));
  io.use(wrap(passport.initialize()));
  io.use(wrap(passport.session()));

  io.use((socket, next) => {
    const session = socket.request.session;
    if (!session || !session.userId) {
      return next(new Error('not_authenticated'));
    }
    const user = db.findUserById(session.userId);
    if (!user) return next(new Error('not_authenticated'));
    socket.user = publicUser(user);
    next();
  });

  io.on('connection', (socket) => {
    // --- Join a cloud room -------------------------------------------------
    socket.on('join-room', ({ roomId }) => {
      if (!roomId) return;

      socket.join(roomId);
      socket.data.roomId = roomId;

      const me = {
        userId: socket.user.id,
        username: socket.user.username,
        avatar: socket.user.avatar,
        muted: false
      };

      roomState.addParticipant(roomId, socket.id, me);

      // Send the new participant the current roster (so they can set up
      // WebRTC connections to everyone already in the room).
      const existing = roomState.getParticipants(roomId)
        .filter(([id]) => id !== socket.id)
        .map(([socketId, info]) => ({ socketId, ...info }));

      socket.emit('room-state', { participants: existing });

      // Tell everyone else a new person joined.
      socket.to(roomId).emit('user-joined', { socketId: socket.id, ...me });
    });

    // --- Leave a cloud room (explicit, e.g. "Leave room" button) ----------
    socket.on('leave-room', () => {
      leaveCurrentRoom(socket);
    });

    // --- Text chat -----------------------------------------------------------
    socket.on('chat-message', ({ text }) => {
      const roomId = socket.data.roomId;
      if (!roomId || typeof text !== 'string') return;

      const message = text.trim().slice(0, 500);
      if (!message) return;

      io.to(roomId).emit('chat-message', {
        socketId: socket.id,
        username: socket.user.username,
        avatar: socket.user.avatar,
        text: message,
        time: new Date().toISOString()
      });
    });

    // --- Emoji reactions ------------------------------------------------------
    socket.on('reaction', ({ emoji }) => {
      const roomId = socket.data.roomId;
      if (!roomId || typeof emoji !== 'string') return;

      // Keep this list small and predictable.
      const ALLOWED = ['😀', '😂', '❤️', '👍', '🎉', '🤔', '👏', '🔥'];
      if (!ALLOWED.includes(emoji)) return;

      io.to(roomId).emit('reaction', {
        socketId: socket.id,
        username: socket.user.username,
        emoji
      });
    });

    // --- Microphone mute status ------------------------------------------------
    socket.on('mic-status', ({ muted }) => {
      const roomId = socket.data.roomId;
      if (!roomId) return;

      const room = roomState.getRoom(roomId);
      const info = room.get(socket.id);
      if (info) {
        info.muted = !!muted;
        room.set(socket.id, info);
      }

      io.to(roomId).emit('mic-status', { socketId: socket.id, muted: !!muted });
    });

    // --- WebRTC signaling relay -----------------------------------------------
    // The actual audio never touches the server - we just pass along the
    // offer/answer/ICE candidate messages between two specific peers.
    socket.on('webrtc-offer', ({ to, offer }) => {
      if (!to || !offer) return;
      io.to(to).emit('webrtc-offer', { from: socket.id, offer });
    });

    socket.on('webrtc-answer', ({ to, answer }) => {
      if (!to || !answer) return;
      io.to(to).emit('webrtc-answer', { from: socket.id, answer });
    });

    socket.on('webrtc-ice-candidate', ({ to, candidate }) => {
      if (!to || !candidate) return;
      io.to(to).emit('webrtc-ice-candidate', { from: socket.id, candidate });
    });

    // --- Disconnect -------------------------------------------------------------
    socket.on('disconnect', () => {
      leaveCurrentRoom(socket);
    });
  });

  function leaveCurrentRoom(socket) {
    const roomId = socket.data.roomId;
    if (!roomId) return;

    roomState.removeParticipant(roomId, socket.id);
    socket.to(roomId).emit('user-left', { socketId: socket.id });
    socket.leave(roomId);
    socket.data.roomId = null;
  }
}

module.exports = { registerSocketHandlers };
