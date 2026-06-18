document.addEventListener('DOMContentLoaded', async () => {
  await SkillSwapI18N.init();

  const me = await loadCurrentUser();
  if (!me) {
    window.location.href = '/login.html';
    return;
  }

  setupHeader(me);
  await loadRooms();
  setupPrivateRoomControls();

  // Re-render room names whenever the language changes.
  document.addEventListener('i18n:applied', loadRooms);
});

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
  if (avatarLink) {
    avatarLink.textContent = user.avatar || '🙂';
    avatarLink.title = user.username;
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login.html';
    });
  }
}

async function loadRooms() {
  const grid = document.getElementById('rooms-grid');
  if (!grid) return;

  try {
    const res = await fetch('/api/rooms');
    const data = await res.json();

    grid.innerHTML = '';

    data.rooms.forEach(room => {
      const link = document.createElement('a');
      link.className = 'room-cloud cloud-shape cloud-float';
      link.style.setProperty('background', 'var(--cloud-white)');
      link.href = `/room.html?id=${encodeURIComponent(room.id)}`;

      const icon = document.createElement('div');
      icon.className = 'room-icon';
      icon.textContent = room.icon;

      const name = document.createElement('div');
      name.className = 'room-name';
      name.textContent = SkillSwapI18N.t(room.topicKey);

      const count = document.createElement('div');
      count.className = 'room-count';
      count.textContent = SkillSwapI18N.t('home.participants', { n: room.participants });

      link.appendChild(icon);
      link.appendChild(name);
      link.appendChild(count);
      grid.appendChild(link);
    });
  } catch (err) {
    console.error('Failed to load rooms', err);
  }
}

function setupPrivateRoomControls() {
  const createBtn = document.getElementById('create-private-btn');
  const createModal = document.getElementById('create-private-modal');
  const createForm = document.getElementById('create-private-form');
  const cancelBtn = document.getElementById('create-private-cancel');
  const resultBox = document.getElementById('create-private-result');
  const linkInput = document.getElementById('private-room-link');
  const copyBtn = document.getElementById('copy-link-btn');
  const goToRoomBtn = document.getElementById('go-to-room-btn');

  if (createBtn && createModal) {
    createBtn.addEventListener('click', () => {
      resultBox.hidden = true;
      createForm.hidden = false;
      createModal.hidden = false;
    });

    cancelBtn.addEventListener('click', () => {
      createModal.hidden = true;
    });

    createModal.addEventListener('click', (e) => {
      if (e.target === createModal) createModal.hidden = true;
    });

    createForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const topic = document.getElementById('private-room-topic').value;

      try {
        const res = await fetch('/api/rooms/private', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic })
        });
        const data = await res.json();

        if (!res.ok) throw new Error(data.error || 'failed');

        linkInput.value = data.joinUrl;
        goToRoomBtn.href = `/room.html?code=${data.room.code}`;

        createForm.hidden = true;
        resultBox.hidden = false;
      } catch (err) {
        console.error(err);
      }
    });

    copyBtn.addEventListener('click', () => copyToClipboard(linkInput.value, copyBtn));
  }

  // Join with a code
  const joinForm = document.getElementById('join-private-form');
  const joinInput = document.getElementById('join-code-input');
  const joinError = document.getElementById('join-error');

  if (joinForm) {
    joinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = joinInput.value.trim().toUpperCase();
      if (!code) return;

      joinError.hidden = true;

      try {
        const res = await fetch(`/api/rooms/private/${encodeURIComponent(code)}`);
        if (!res.ok) {
          joinError.hidden = false;
          return;
        }
        window.location.href = `/room.html?code=${code}`;
      } catch (err) {
        console.error(err);
        joinError.hidden = false;
      }
    });
  }
}

function copyToClipboard(text, button) {
  navigator.clipboard.writeText(text).then(() => {
    const original = button.textContent;
    button.textContent = SkillSwapI18N.t('home.copied');
    setTimeout(() => { button.textContent = original; }, 1500);
  }).catch(err => console.error('Copy failed', err));
}
