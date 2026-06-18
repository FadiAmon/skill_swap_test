document.addEventListener('DOMContentLoaded', async () => {
  await SkillSwapI18N.init();

  const me = await loadCurrentUser();
  if (!me) {
    window.location.href = '/login.html';
    return;
  }

  setupHeader(me);

  const state = {
    username: me.username,
    avatar: me.avatar,
    wantToLearn: [...(me.wantToLearn || [])],
    canTeach: [...(me.canTeach || [])]
  };

  await renderAvatarOptions(state);
  document.getElementById('profile-username').value = state.username;
  renderTags('learn', state.wantToLearn);
  renderTags('teach', state.canTeach);

  setupTagInput('learn', state);
  setupTagInput('teach', state);
  setupSaveForm(state);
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
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login.html';
    });
  }
}

async function renderAvatarOptions(state) {
  const container = document.getElementById('avatar-picker');
  if (!container) return;

  try {
    const res = await fetch('/api/profile');
    const data = await res.json();
    const avatars = data.availableAvatars || ['🙂'];

    container.innerHTML = '';
    avatars.forEach(avatar => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'avatar-option' + (avatar === state.avatar ? ' selected' : '');
      btn.textContent = avatar;
      btn.setAttribute('aria-pressed', avatar === state.avatar ? 'true' : 'false');

      btn.addEventListener('click', () => {
        state.avatar = avatar;
        container.querySelectorAll('.avatar-option').forEach(b => {
          b.classList.toggle('selected', b === btn);
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
      });

      container.appendChild(btn);
    });
  } catch (err) {
    console.error('Failed to load avatars', err);
  }
}

function renderTags(type, list) {
  const container = document.getElementById(`${type}-tags`);
  if (!container) return;

  container.innerHTML = '';

  list.forEach((skill, index) => {
    const tag = document.createElement('span');
    tag.className = `tag ${type}-tag`;

    const label = document.createElement('span');
    label.textContent = skill;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.textContent = '✕';
    removeBtn.setAttribute('aria-label', skill);

    removeBtn.addEventListener('click', () => {
      list.splice(index, 1);
      renderTags(type, list);
    });

    tag.appendChild(label);
    tag.appendChild(removeBtn);
    container.appendChild(tag);
  });
}

function setupTagInput(type, state) {
  const input = document.getElementById(`${type}-input`);
  if (!input) return;

  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();

    const value = input.value.trim();
    if (!value) return;

    const list = type === 'learn' ? state.wantToLearn : state.canTeach;
    if (list.length >= 12) return;
    if (list.includes(value)) {
      input.value = '';
      return;
    }

    list.push(value);
    renderTags(type, list);
    input.value = '';
  });
}

function setupSaveForm(state) {
  const form = document.getElementById('profile-form');
  const successEl = document.getElementById('profile-saved');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('profile-username').value.trim();
    successEl.hidden = true;

    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          avatar: state.avatar,
          wantToLearn: state.wantToLearn,
          canTeach: state.canTeach
        })
      });

      if (!res.ok) throw new Error('save_failed');

      const profileLink = document.getElementById('profile-link');
      if (profileLink) profileLink.textContent = state.avatar;

      successEl.hidden = false;
    } catch (err) {
      console.error(err);
    }
  });
}
