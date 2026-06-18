// A tiny JSON-file "database".
// Good enough for a classroom project / prototype.
// Everything is stored in data/db.json and read/written synchronously.

const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'db-data.json');

function readDB() {
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function findUserById(id) {
  const db = readDB();
  return db.users.find(u => u.id === id) || null;
}

function findUserByEmail(email) {
  const db = readDB();
  return db.users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase()) || null;
}

function findUserByGoogleId(googleId) {
  const db = readDB();
  return db.users.find(u => u.googleId === googleId) || null;
}

function createUser(user) {
  const db = readDB();
  db.users.push(user);
  writeDB(db);
  return user;
}

function updateUser(id, changes) {
  const db = readDB();
  const idx = db.users.findIndex(u => u.id === id);
  if (idx === -1) return null;
  db.users[idx] = { ...db.users[idx], ...changes };
  writeDB(db);
  return db.users[idx];
}

function getPublicRooms() {
  const db = readDB();
  return db.rooms;
}

function findPrivateRoomByCode(code) {
  const db = readDB();
  return db.privateRooms.find(r => r.code === code) || null;
}

function createPrivateRoom(room) {
  const db = readDB();
  db.privateRooms.push(room);
  writeDB(db);
  return room;
}

module.exports = {
  readDB,
  writeDB,
  findUserById,
  findUserByEmail,
  findUserByGoogleId,
  createUser,
  updateUser,
  getPublicRooms,
  findPrivateRoomByCode,
  createPrivateRoom
};
