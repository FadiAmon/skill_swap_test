// In-memory tracking of who is currently in each room.
// Shared between sockets/index.js (which updates it) and
// routes/rooms.js (which reads it for participant counts).
//
// Shape: Map<roomId, Map<socketId, { userId, username, avatar, muted }>>

const rooms = new Map();

function getRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Map());
  }
  return rooms.get(roomId);
}

function addParticipant(roomId, socketId, info) {
  getRoom(roomId).set(socketId, info);
}

function removeParticipant(roomId, socketId) {
  const room = rooms.get(roomId);
  if (!room) return;
  room.delete(socketId);
  if (room.size === 0) rooms.delete(roomId);
}

function getParticipants(roomId) {
  const room = rooms.get(roomId);
  return room ? Array.from(room.entries()) : [];
}

function getParticipantCount(roomId) {
  const room = rooms.get(roomId);
  return room ? room.size : 0;
}

function findRoomOfSocket(socketId) {
  for (const [roomId, members] of rooms.entries()) {
    if (members.has(socketId)) return roomId;
  }
  return null;
}

module.exports = {
  getRoom,
  addParticipant,
  removeParticipant,
  getParticipants,
  getParticipantCount,
  findRoomOfSocket
};
