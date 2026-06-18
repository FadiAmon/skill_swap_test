// Sets up Passport for "Sign in with Google".
//
// If GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set in the .env file,
// the Google strategy is simply not registered, and the "Sign in with
// Google" button on the login page will show a helpful message instead
// of crashing the server.

const passport = require('passport');
const crypto = require('crypto');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const db = require('./db');

const uuidv4 = () => crypto.randomUUID();

const GOOGLE_ENABLED = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

if (GOOGLE_ENABLED) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/auth/google/callback'
  }, (accessToken, refreshToken, profile, done) => {
    try {
      let user = db.findUserByGoogleId(profile.id);

      if (!user) {
        const email = (profile.emails && profile.emails[0] && profile.emails[0].value) || '';

        // If someone already registered with this email via the normal
        // form, link the Google account to that existing profile instead
        // of creating a duplicate.
        user = email ? db.findUserByEmail(email) : null;

        if (user) {
          user = db.updateUser(user.id, { googleId: profile.id });
        } else {
          user = db.createUser({
            id: uuidv4(),
            email,
            googleId: profile.id,
            passwordHash: null,
            username: profile.displayName || email.split('@')[0] || 'New Learner',
            avatar: '🙂',
            wantToLearn: [],
            canTeach: [],
            createdAt: new Date().toISOString()
          });
        }
      }

      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }));
}

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser((id, done) => {
  const user = db.findUserById(id);
  done(null, user || false);
});

module.exports = { passport, GOOGLE_ENABLED };
