// Signup, login, session profile.
const express = require('express');
const bcrypt = require('bcryptjs');
const { one, run } = require('../db/database');
const { signToken, authRequired } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

const USER_SELECT = 'id, username, email, display_name, bio, avatar_color, created_at';
const AVATAR_COLORS = ['#00f0ff', '#9d4edd', '#ff2a85', '#ffb703', '#00e676'];

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.display_name,
    bio: user.bio,
    avatarColor: user.avatar_color,
    createdAt: user.created_at,
  };
}

router.post('/signup', asyncHandler(async (req, res) => {
  const { username = '', email = '', password = '', displayName = '' } = req.body || {};
  const name = String(username).trim();
  const mail = String(email).trim().toLowerCase();

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(name)) {
    throw new HttpError(400, 'Username must be 3-24 characters (letters, numbers, underscore).');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) throw new HttpError(400, 'A valid email is required.');
  if (String(password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');

  const existing = one('SELECT id FROM users WHERE username = ? OR email = ?', [name, mail]);
  if (existing) throw new HttpError(409, 'Username or email already in use.');

  const hash = bcrypt.hashSync(String(password), 10);
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const { lastInsertRowid } = run(
    'INSERT INTO users (username, email, password_hash, display_name, avatar_color) VALUES (?, ?, ?, ?, ?)',
    [name, mail, hash, String(displayName).trim() || name, color],
  );
  const user = one(`SELECT ${USER_SELECT} FROM users WHERE id = ?`, [lastInsertRowid]);
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email = '', username = '', identifier = '', password = '' } = req.body || {};
  const id = String(identifier || email || username).trim();
  if (!id || !password) throw new HttpError(400, 'Email/username and password are required.');

  const user = one(
    `SELECT ${USER_SELECT}, password_hash FROM users WHERE email = ? OR username = ?`,
    [id.toLowerCase(), id],
  );
  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    throw new HttpError(401, 'Invalid credentials.');
  }
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', authRequired, asyncHandler(async (req, res) => {
  const stats = one(
    `SELECT
       (SELECT COUNT(*) FROM projects WHERE owner_id = ?) AS projects,
       (SELECT COUNT(*) FROM follows WHERE followee_id = ?) AS followers,
       (SELECT COUNT(*) FROM follows WHERE follower_id = ?) AS following,
       (SELECT COUNT(*) FROM likes l JOIN projects p ON p.id = l.project_id WHERE p.owner_id = ?) AS likes_received`,
    [req.user.id, req.user.id, req.user.id, req.user.id],
  );
  res.json({ user: publicUser(req.user), stats });
}));

module.exports = router;
