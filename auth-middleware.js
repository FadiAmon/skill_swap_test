// Blocks access to a route unless the user has an active session.
function ensureAuthenticated(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }
  return res.status(401).json({ error: 'not_authenticated' });
}

module.exports = { ensureAuthenticated };
