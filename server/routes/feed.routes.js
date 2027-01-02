// Trending feed, genre filters, likes & comments.
const express = require('express');
const { one, all, run } = require('../db/database');
const { authRequired, authOptional } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { serializeProject, PROJECT_SELECT } = require('./projects.routes');

const router = express.Router();

function parseId(req) {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid project id.');
  return id;
}

function findVisible(id, req) {
  const row = one(`${PROJECT_SELECT} WHERE p.id = ?`, [id]);
  if (!row) throw new HttpError(404, 'Project not found.');
  if (!row.published && (!req.user || req.user.id !== row.owner_id)) {
    throw new HttpError(404, 'Project not found.');
  }
  return row;
}

router.get('/', authOptional, asyncHandler(async (req, res) => {
  const genre = String(req.query.genre || '').trim();
  const q = String(req.query.q || '').trim();
  const sort = ['trending', 'new', 'top'].includes(req.query.sort) ? req.query.sort : 'trending';
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);

  const where = ['p.published = 1'];
  const params = [];
  if (genre && genre.toLowerCase() !== 'all') { where.push('LOWER(p.genre) = LOWER(?)'); params.push(genre); }
  if (q) { where.push('(p.title LIKE ? OR u.username LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }

  const order = sort === 'new'
    ? 'p.created_at DESC'
    : sort === 'top'
      ? 'like_count DESC, p.play_count DESC, p.created_at DESC'
      : '(like_count * 3 + p.play_count + comment_count * 2) DESC, p.created_at DESC';

  const rows = all(
    `${PROJECT_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  res.json({
    projects: rows.map((r) => serializeProject(r, req.user?.id)),
    genres: all('SELECT DISTINCT genre FROM projects WHERE published = 1 ORDER BY genre'),
  });
}));

router.get('/:id/comments', authOptional, asyncHandler(async (req, res) => {
  const id = parseId(req);
  findVisible(id, req);
  const comments = all(
    `SELECT c.id, c.body, c.created_at, u.id AS user_id, u.username, u.display_name, u.avatar_color
       FROM comments c JOIN users u ON u.id = c.user_id
      WHERE c.project_id = ? ORDER BY c.created_at ASC`,
    [id],
  ).map((c) => ({
    id: c.id, body: c.body, createdAt: c.created_at,
    author: { id: c.user_id, username: c.username, displayName: c.display_name, avatarColor: c.avatar_color },
  }));
  res.json({ comments });
}));

router.post('/:id/comments', authRequired, asyncHandler(async (req, res) => {
  const id = parseId(req);
  findVisible(id, req);
  const body = String((req.body || {}).body || '').trim().slice(0, 500);
  if (!body) throw new HttpError(400, 'Comment body is required.');
  const { lastInsertRowid } = run(
    'INSERT INTO comments (project_id, user_id, body) VALUES (?, ?, ?)',
    [id, req.user.id, body],
  );
  const row = one('SELECT * FROM comments WHERE id = ?', [lastInsertRowid]);
  res.status(201).json({
    comment: {
      id: row.id, body: row.body, createdAt: row.created_at,
      author: {
        id: req.user.id, username: req.user.username,
        displayName: req.user.display_name, avatarColor: req.user.avatar_color,
      },
    },
  });
}));

router.post('/:id/like', authRequired, asyncHandler(async (req, res) => {
  const id = parseId(req);
  findVisible(id, req);
  const existing = one('SELECT 1 AS ok FROM likes WHERE user_id = ? AND project_id = ?', [req.user.id, id]);
  if (existing) run('DELETE FROM likes WHERE user_id = ? AND project_id = ?', [req.user.id, id]);
  else run('INSERT INTO likes (user_id, project_id) VALUES (?, ?)', [req.user.id, id]);
  const count = one('SELECT COUNT(*) AS n FROM likes WHERE project_id = ?', [id]);
  res.json({ liked: !existing, likeCount: count.n });
}));

router.post('/:id/play', authOptional, asyncHandler(async (req, res) => {
  const id = parseId(req);
  const row = findVisible(id, req);
  run('UPDATE projects SET play_count = play_count + 1 WHERE id = ?', [id]);
  res.json({ playCount: (row.play_count || 0) + 1 });
}));

module.exports = router;
