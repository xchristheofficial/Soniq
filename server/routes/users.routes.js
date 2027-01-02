// Creator profiles, followers & pinned tracks.
const express = require('express');
const { one, all, run } = require('../db/database');
const { authRequired, authOptional } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { serializeProject, loadTracks, PROJECT_SELECT } = require('./projects.routes');

const router = express.Router();

function findByUsername(username) {
  return one('SELECT * FROM users WHERE username = ?', [username]);
}

router.get('/:username', authOptional, asyncHandler(async (req, res) => {
  const user = findByUsername(String(req.params.username || '').trim());
  if (!user) throw new HttpError(404, 'Creator not found.');

  const stats = one(
    `SELECT
       (SELECT COUNT(*) FROM follows WHERE followee_id = ?) AS followers,
       (SELECT COUNT(*) FROM follows WHERE follower_id = ?) AS following,
       (SELECT COUNT(*) FROM projects WHERE owner_id = ? AND published = 1) AS published_projects,
       (SELECT COUNT(*) FROM forks WHERE source_project_id IN (SELECT id FROM projects WHERE owner_id = ?)) AS forks_received,
       (SELECT COUNT(*) FROM likes l JOIN projects p ON p.id = l.project_id WHERE p.owner_id = ?) AS likes_received`,
    [user.id, user.id, user.id, user.id, user.id],
  );

  const isFollowing = req.user
    ? !!one('SELECT 1 AS ok FROM follows WHERE follower_id = ? AND followee_id = ?', [req.user.id, user.id])
    : false;

  const projectRows = all(`${PROJECT_SELECT} WHERE p.owner_id = ? AND p.published = 1 ORDER BY p.created_at DESC`, [user.id]);
  const projects = projectRows.map((r) => serializeProject(r, req.user?.id));
  const pinnedRow = projectRows.find((r) => r.pinned) || null;
  const pinned = pinnedRow
    ? { ...serializeProject(pinnedRow, req.user?.id), tracks: loadTracks(pinnedRow.id) }
    : null;

  res.json({
    profile: {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      bio: user.bio,
      avatarColor: user.avatar_color,
      createdAt: user.created_at,
      isOwn: !!req.user && req.user.id === user.id,
      isFollowing,
      stats: {
        followers: stats.followers,
        following: stats.following,
        publishedProjects: stats.published_projects,
        forksReceived: stats.forks_received,
        likesReceived: stats.likes_received,
      },
    },
    pinned,
    projects,
  });
}));

router.post('/:username/follow', authRequired, asyncHandler(async (req, res) => {
  const target = findByUsername(String(req.params.username || '').trim());
  if (!target) throw new HttpError(404, 'Creator not found.');
  if (target.id === req.user.id) throw new HttpError(400, 'You cannot follow yourself.');

  const existing = one(
    'SELECT 1 AS ok FROM follows WHERE follower_id = ? AND followee_id = ?',
    [req.user.id, target.id],
  );
  if (existing) run('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?', [req.user.id, target.id]);
  else run('INSERT INTO follows (follower_id, followee_id) VALUES (?, ?)', [req.user.id, target.id]);

  const count = one('SELECT COUNT(*) AS n FROM follows WHERE followee_id = ?', [target.id]);
  res.json({ following: !existing, followerCount: count.n });
}));

module.exports = router;
