# ☁️ SkillSwap (flat structure)

A skill-exchange website where rooms are shaped like floating clouds. Each
cloud is a topic-based "study room" with live voice chat, text chat, emoji
reactions, and a customizable sky background. Users sign up, build a profile
listing what they want to learn and what they can teach in return, then join
public topic clouds or create private invite-only rooms.

This version is functionally identical to the original — same features, same
behaviour — but every file lives in a single folder with no subdirectories.

## Features

- 🎙️ **Voice chat** in every room (peer-to-peer via WebRTC), with mute/unmute
- ☁️ **Topic clouds** on the home page (Python, Guitar, Art, Math, Web Design,
  Robotics, English, Music) showing how many people are learning right now
- 🔐 **Login / signup** with email + password, or Google sign-in (optional)
- 👤 **Profile page** — pick an avatar, set your username, and list what you
  want to learn and what you can teach
- 🎤 **Mute / unmute microphone** with a live mic indicator on every avatar
- 💬 **Text chat panel** inside every room
- 😀 **Floating emoji reactions** that pop up over the room when clicked
- 🎨 **Background ("Sky") picker** — Day, Sunset, Night, Aurora, Rainy
- 🌍 **Multi-language UI** — English, Hebrew, and Arabic, with full
  right-to-left (RTL) layout support
- "**Welcome to SkillSwap!**" always appears in English, regardless of the
  selected site language
- 🔒 **Private rooms** — create a room with a shareable code or link, and
  copy it to invite a friend

## Tech stack

- **Backend:** Node.js, Express, Socket.io, Passport (Google OAuth), bcrypt
- **Frontend:** plain HTML, CSS, and JavaScript (no framework)
- **Data storage:** a simple JSON file database (`db-data.json`) — no
  external database required
- **Realtime:** Socket.io for chat, presence, reactions, and mic status;
  WebRTC (mesh topology) for voice

## Project structure

Everything is in one folder — no subdirectories at all:

```
skillswap/
├── server.js              # Express app entry point
├── passport-config.js      # Google OAuth strategy (optional)
├── auth-middleware.js      # Session-based auth guard
├── db.js                    # JSON file database helpers
├── auth-routes.js            # Auth API routes (register/login/logout/Google)
├── profile-routes.js          # Profile API routes
├── rooms-routes.js              # Room API routes (public + private)
├── socket-handlers.js            # Socket.io handlers (chat, voice, reactions)
├── room-state.js                  # In-memory room presence tracking
├── db-data.json                    # Seed data (users, public/private rooms)
├── index.html / login.html / profile.html / room.html
├── variables.css / style.css / clouds.css / auth.css / profile.css / room.css
├── i18n.js / main.js / auth.js / profile.js / room.js / webrtc.js
└── en.json / he.json / ar.json     # Language translations
```

### A note on file serving

Because the server code and the browser-facing files now sit side by side in
the same folder, `server.js` is careful to only serve a specific allow-list
of files to visitors (the HTML/CSS/JS/translation files above). This keeps
`server.js` itself, `db-data.json` (which stores password hashes!), and other
internal files from being downloadable — even though they're in the same
folder.

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and adjust as needed:

```bash
cp .env.example .env
```

At minimum, change `SESSION_SECRET` to a random string. The app works fine
with email/password login even if you skip the Google setup below.

### 3. (Optional) Set up Google sign-in

If you want the "Continue with Google" button to work:

1. Go to the [Google Cloud Console credentials page](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** of type "Web application".
3. Add an authorized redirect URI matching `GOOGLE_CALLBACK_URL` in your
   `.env` (default: `http://localhost:3000/auth/google/callback`).
4. Copy the generated **Client ID** and **Client Secret** into `.env`:

```
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback
```

If these are left blank, the Google button will simply show a small notice
that Google sign-in isn't configured — everything else still works.

### 4. Run the server

```bash
npm start
```

For development with auto-restart on file changes:

```bash
npm run dev
```

Then open **http://localhost:3000** in your browser.

## Notes

- Microphone access requires the browser's permission prompt; if it's
  denied, the room still works for text chat and reactions, but the mic
  button is disabled.
- Voice chat uses a peer-to-peer WebRTC mesh, which works great for small
  groups (a handful of people per room).
- To deploy on Render's free tier, set the **Build Command** to
  `npm install`, the **Start Command** to `npm start`, and add a
  `SESSION_SECRET` environment variable. See `.env.example` for all
  available variables.
