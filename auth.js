document.addEventListener('DOMContentLoaded', async () => {
  await SkillSwapI18N.init();

  // If already logged in, skip straight to the home page.
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.user) {
      window.location.href = '/index.html';
      return;
    }

    setupGoogleButton(data.googleEnabled);
  } catch (err) {
    console.error(err);
  }

  setupTabs();
  setupForms();
  showUrlError();
});

function setupTabs() {
  const loginTab = document.getElementById('tab-login');
  const registerTab = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  loginTab.addEventListener('click', () => {
    loginTab.classList.add('active');
    registerTab.classList.remove('active');
    loginForm.hidden = false;
    registerForm.hidden = true;
  });

  registerTab.addEventListener('click', () => {
    registerTab.classList.add('active');
    loginTab.classList.remove('active');
    registerForm.hidden = false;
    loginForm.hidden = true;
  });
}

function setupForms() {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');
    errorEl.hidden = true;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (!res.ok) {
        errorEl.textContent = SkillSwapI18N.t(
          data.error === 'missing_fields' ? 'auth.missingFields' : 'auth.invalidCredentials'
        );
        errorEl.hidden = false;
        return;
      }

      window.location.href = '/index.html';
    } catch (err) {
      console.error(err);
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('register-username').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const errorEl = document.getElementById('register-error');
    errorEl.hidden = true;

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      const data = await res.json();

      if (!res.ok) {
        const key = data.error === 'email_taken' ? 'auth.emailTaken' : 'auth.missingFields';
        errorEl.textContent = SkillSwapI18N.t(key);
        errorEl.hidden = false;
        return;
      }

      window.location.href = '/index.html';
    } catch (err) {
      console.error(err);
    }
  });
}

function setupGoogleButton(googleEnabled) {
  const googleBtn = document.getElementById('google-btn');
  if (!googleBtn) return;

  googleBtn.addEventListener('click', () => {
    if (!googleEnabled) {
      const notice = document.getElementById('google-notice');
      notice.hidden = false;
      return;
    }
    window.location.href = '/auth/google';
  });
}

function showUrlError() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('error') === 'google_not_configured' || params.get('error') === 'google') {
    const notice = document.getElementById('google-notice');
    if (notice) notice.hidden = false;
  }
}
