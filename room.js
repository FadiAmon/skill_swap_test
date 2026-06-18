document.addEventListener('DOMContentLoaded', async () => {
  await SkillSwapI18N.init();

  const me = await loadCurrentUser();
  if (!me) {
    window.location.href = '/login.html';
    return;
  }

  const roomInfo = await resolveRoom();
  if (!roomInfo) {
    showRoomNotFound();
    return;
  }

  setupHeader(me);
  renderRoomTitle(roomInfo);

  const els = getElements();
  let muted = false;
  const participants = new Map(); // socketId -> { username, avatar, muted, audioEl }

  // --- Connect to the realtime server -------------------------------------
  const socket = io();

  socket.on('connect_error', (err) => {
    if (err && err.message === 'not_authenticated') {
      window.location.href = '/login.html';
    }
  });

  // --- Ask for the microphone (optional - chat still works without it) ----
  let localStream = null;
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    console.warn('Microphone not available', err);
    els.micPermissionNotice.hidden = false;
    els.micBtn.disabled = true;
  }

  SkillSwapWebRTC.init({
    socket,
    localStream,
    onRemoteStream: (socketId, stream) => attachRemoteAudio(socketId, stream),
    onPeerLeft: (socketId) => {
      const p = participants.get(socketId);
      if (p && p.audioEl) p.audioEl.remove();
    }
  });

  // --- Join the room ---------------------------------------------------------
  socket.emit('join-room', { roomId: roomInfo.socketRoomId });

  // Render "me" first so I always appear in the cloud.
  renderParticipant('me', { userId: me.id, username: me.username, avatar: me.avatar, muted: false }, true);

  socket.on('room-state', ({ participants: existing }) => {
    existing.forEach(p => renderParticipant(p.socketId, p, false));
  });

  socket.on('user-joined', (p) => {
    renderParticipant(p.socketId, p, false);
  });

  socket.on('user-left', ({ socketId }) => {
    removeParticipant(socketId);
  });

  socket.on('mic-status', ({ socketId, muted: isMuted }) => {
    setParticipantMuted(socketId, isMuted);
  });

  // --- Chat -------------------------------------------------------------------
  socket.on('chat-message', (msg) => {
    appendChatMessage(msg, msg.socketId === socket.id);
  });

  els.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = els.chatInput.value.trim();
    if (!text) return;
    socket.emit('chat-message', { text });
    els.chatInput.value = '';
  });

  els.chatToggleBtn.addEventListener('click', () => {
    els.chatPanel.classList.toggle('open');
  });

  els.chatCloseBtn.addEventListener('click', () => {
    els.chatPanel.classList.remove('open');
  });

  // --- Reactions ----------------------------------------------------------------
  socket.on('reaction', ({ emoji }) => {
    spawnFloatingEmoji(emoji);
  });

  els.reactionBtn.addEventListener('click', () => {
    togglePopover(els.emojiPopover);
  });

  els.emojiPopover.querySelectorAll('button[data-emoji]').forEach(btn => {
    btn.addEventListener('click', () => {
      const emoji = btn.getAttribute('data-emoji');
      socket.emit('reaction', { emoji });
      spawnFloatingEmoji(emoji);
      els.emojiPopover.hidden = true;
    });
  });

  // --- Microphone toggle -------------------------------------------------------
  els.micBtn.addEventListener('click', () => {
    muted = !muted;
    SkillSwapWebRTC.setMuted(muted);
    socket.emit('mic-status', { muted });
    setParticipantMuted('me', muted);
    updateMicButton();
  });

  function updateMicButton() {
    els.micBtn.classList.toggle('muted', muted);
    els.micBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    els.micBtnIcon.textContent = muted ? '🔇' : '🎤';
    els.micBtnLabel.textContent = SkillSwapI18N.t(muted ? 'room.unmute' : 'room.mute');
  }
  updateMicButton();
  document.addEventListener('i18n:applied', updateMicButton);

  // --- Background / "sky" picker ------------------------------------------------
  const SKY_THEMES = ['day', 'sunset', 'night', 'aurora', 'rainy'];
  const savedTheme = localStorage.getItem('ss_sky_theme') || 'day';
  applySkyTheme(savedTheme);

  els.bgBtn.addEventListener('click', () => {
    togglePopover(els.bgPopover);
  });

  els.bgPopover.querySelectorAll('.bg-option').forEach(btn => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme');
      applySkyTheme(theme);
      localStorage.setItem('ss_sky_theme', theme);
      els.bgPopover.hidden = true;
    });
  });

  function applySkyTheme(theme) {
    SKY_THEMES.forEach(t => els.roomSky.classList.remove(`sky-${t}`));
    els.roomSky.classList.add(`sky-${theme}`);
    els.bgPopover.querySelectorAll('.bg-option').forEach(btn => {
      btn.classList.toggle('selected', btn.getAttribute('data-theme') === theme);
    });
  }

  // --- Leave room ------------------------------------------------------------------
  els.leaveBtn.addEventListener('click', () => {
    leaveRoom();
    window.location.href = '/index.html';
  });

  window.addEventListener('beforeunload', leaveRoom);

  function leaveRoom() {
    socket.emit('leave-room');
    SkillSwapWebRTC.destroy();
  }

  // ===== helpers ==================================================================

  function getElements() {
    return {
      roomSky: document.getElementById('room-sky'),
      participantCloud: document.getElementById('participant-cloud'),
      reactionLayer: document.getElementById('reaction-layer'),
      micBtn: document.getElementById('mic-btn'),
      micBtnIcon: document.getElementById('mic-btn-icon'),
      micBtnLabel: document.getElementById('mic-btn-label'),
      micPermissionNotice: document.getElementById('mic-permission-notice'),
      reactionBtn: document.getElementById('reaction-btn'),
      emojiPopover: document.getElementById('emoji-popover'),
      bgBtn: document.getElementById('bg-btn'),
      bgPopover: document.getElementById('bg-popover'),
      chatToggleBtn: document.getElementById('chat-toggle-btn'),
      chatCloseBtn: document.getElementById('chat-close-btn'),
      chatPanel: document.getElementById('chat-panel'),
      chatMessages: document.getElementById('chat-messages'),
      chatForm: document.getElementById('chat-form'),
      chatInput: document.getElementById('chat-input'),
      leaveBtn: document.getElementById('leave-btn')
    };
  }

  function renderParticipant(key, info, isMe) {
    if (participants.has(key)) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'participant' + (isMe ? ' is-you' : '');
    wrapper.dataset.key = key;

    const avatar = document.createElement('div');
    avatar.className = 'participant-avatar';
    avatar.textContent = info.avatar || '🙂';

    const micIndicator = document.createElement('div');
    micIndicator.className = 'mic-indicator';
    micIndicator.textContent = '🎤';

    avatar.appendChild(micIndicator);

    const name = document.createElement('div');
    name.className = 'participant-name';
    name.textContent = isMe ? `${info.username} (${SkillSwapI18N.t('room.you')})` : info.username;

    wrapper.appendChild(avatar);
    wrapper.appendChild(name);
    els.participantCloud.appendChild(wrapper);

    participants.set(key, { ...info, el: wrapper, micIndicator });
    setParticipantMuted(key, !!info.muted);
  }

  function removeParticipant(key) {
    const p = participants.get(key);
    if (!p) return;
    if (p.el) p.el.remove();
    if (p.audioEl) p.audioEl.remove();
    participants.delete(key);
  }

  function setParticipantMuted(key, isMuted) {
    const p = participants.get(key);
    if (!p) return;
    p.muted = isMuted;
    if (p.micIndicator) {
      p.micIndicator.classList.toggle('muted', isMuted);
      p.micIndicator.textContent = isMuted ? '🔇' : '🎤';
    }
  }

  function attachRemoteAudio(socketId, stream) {
    let audio = document.getElementById(`audio-${socketId}`);
    if (!audio) {
      audio = document.createElement('audio');
      audio.id = `audio-${socketId}`;
      audio.autoplay = true;
      audio.style.display = 'none';
      document.body.appendChild(audio);
    }
    audio.srcObject = stream;

    const p = participants.get(socketId);
    if (p) p.audioEl = audio;
  }

  function appendChatMessage(msg, isOwn) {
    const item = document.createElement('div');
    item.className = 'chat-message' + (isOwn ? ' own' : '');

    const author = document.createElement('span');
    author.className = 'chat-author';
    author.textContent = `${msg.avatar || ''} ${msg.username}`.trim();

    const text = document.createElement('span');
    text.textContent = msg.text;

    item.appendChild(author);
    item.appendChild(document.createElement('br'));
    item.appendChild(text);

    els.chatMessages.appendChild(item);
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }

  function spawnFloatingEmoji(emoji) {
    const span = document.createElement('span');
    span.className = 'floating-emoji';
    span.textContent = emoji;
    span.style.left = `${10 + Math.random() * 80}%`;
    els.reactionLayer.appendChild(span);
    span.addEventListener('animationend', () => span.remove());
  }

  function togglePopover(popover) {
    const wasHidden = popover.hidden;
    [els.emojiPopover, els.bgPopover].forEach(p => { p.hidden = true; });
    popover.hidden = !wasHidden;
  }
});

// === Setup that doesn't depend on socket connection =============================

async function loadCurrentUser() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    return data.user;
  } catch (err) {
    console.error(err);
    return null;
  }
}

function setupHeader(user) {
  const avatarLink = document.getElementById('profile-link');
  if (avatarLink) avatarLink.textContent = user.avatar || '🙂';
}

// Figures out whether we're joining a public cloud room (?id=) or a
// private room (?code=), and returns shared display info.
async function resolveRoom() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const code = params.get('code');

  if (id) {
    try {
      const res = await fetch('/api/rooms');
      const data = await res.json();
      const room = data.rooms.find(r => r.id === id);
      if (!room) return null;

      return {
        socketRoomId: room.id,
        icon: room.icon,
        topicKey: room.topicKey,
        isPrivate: false
      };
    } catch (err) {
      console.error(err);
      return null;
    }
  }

  if (code) {
    try {
      const res = await fetch(`/api/rooms/private/${encodeURIComponent(code)}`);
      if (!res.ok) return null;
      const data = await res.json();

      return {
        socketRoomId: data.room.id,
        icon: '☁️',
        topic: data.room.topic,
        isPrivate: true,
        code: data.room.code,
        joinUrl: data.joinUrl
      };
    } catch (err) {
      console.error(err);
      return null;
    }
  }

  return null;
}

function renderRoomTitle(roomInfo) {
  const iconEl = document.getElementById('room-icon');
  const nameEl = document.getElementById('room-name');
  const privateBadge = document.getElementById('private-badge');
  const privateBar = document.getElementById('private-link-bar');

  iconEl.textContent = roomInfo.icon;

  if (roomInfo.isPrivate) {
    nameEl.textContent = roomInfo.topic;
    privateBadge.hidden = false;
    privateBar.hidden = false;

    const codeEl = document.getElementById('private-room-code');
    const linkInput = document.getElementById('private-room-link-input');
    const copyLinkBtn = document.getElementById('copy-room-link-btn');
    const copyCodeBtn = document.getElementById('copy-room-code-btn');

    codeEl.textContent = roomInfo.code;
    linkInput.value = roomInfo.joinUrl;

    copyLinkBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(roomInfo.joinUrl).then(() => flashCopied(copyLinkBtn));
    });

    copyCodeBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(roomInfo.code).then(() => flashCopied(copyCodeBtn));
    });
  } else {
    nameEl.setAttribute('data-i18n', roomInfo.topicKey);
    nameEl.textContent = SkillSwapI18N.t(roomInfo.topicKey);
    document.addEventListener('i18n:applied', () => {
      nameEl.textContent = SkillSwapI18N.t(roomInfo.topicKey);
    });
  }
}

function flashCopied(button) {
  const original = button.textContent;
  button.textContent = SkillSwapI18N.t('room.copied');
  setTimeout(() => { button.textContent = original; }, 1500);
}

function showRoomNotFound() {
  const main = document.getElementById('room-sky');
  main.innerHTML = '';
  const msg = document.createElement('p');
  msg.className = 'room-status';
  msg.setAttribute('data-i18n', 'home.joinError');
  msg.textContent = SkillSwapI18N.t('home.joinError');
  main.appendChild(msg);
}
