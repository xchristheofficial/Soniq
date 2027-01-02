// DAW project CRUD, stems (tracks), fork lineage, publish/pin.
const express = require('express');
const { one, all, run, transaction } = require('../db/database');
const { authRequired, authOptional } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

const TRACK_TYPES = ['drums', 'bass', 'synth', 'vocal'];
const TRACK_NAMES = { drums: '808 Trap Kit', bass: 'Sub 808 Glide', synth: 'Neon Pluck', vocal: 'Lead Vocal' };

const PROJECT_SELECT = `
  SELECT p.*, u.username, u.display_name, u.avatar_color,
    (SELECT COUNT(*) FROM likes l WHERE l.project_id = p.id) AS like_count,
    (SELECT COUNT(*) FROM comments c WHERE c.project_id = p.id) AS comment_count,
    (SELECT COUNT(*) FROM forks f WHERE f.source_project_id = p.id) AS fork_count
  FROM projects p JOIN users u ON u.id = p.owner_id`;

function parseJson(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

function loadTracks(projectId) {
  return all('SELECT * FROM tracks WHERE project_id = ? ORDER BY position ASC', [projectId]).map((t) => ({
    name: t.name,
    type: t.type,
    steps: parseJson(t.steps, []),
    pianoRoll: parseJson(t.piano_roll, []),
    vol: t.vol,
    mute: !!t.mute,
    solo: !!t.solo,
  }));
}

function serializeProject(row, viewerId = null, { withTracks = false } = {}) {
  if (!row) return null;
  const liked = viewerId
    ? !!one('SELECT 1 AS ok FROM likes WHERE user_id = ? AND project_id = ?', [viewerId, row.id])
    : false;
  const project = {
    id: row.id,
    title: row.title,
    genre: row.genre,
    bpm: row.bpm,
    key: row.musical_key,
    published: !!row.published,
    pinned: !!row.pinned,
    forkedFrom: row.forked_from,
    playCount: row.play_count,
    likeCount: row.like_count,
    commentCount: row.comment_count,
    forkCount: row.fork_count,
    liked,
    owner: { id: row.owner_id, username: row.username, displayName: row.display_name, avatarColor: row.avatar_color },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (withTracks) project.tracks = loadTracks(row.id);
  return project;
}

function normalizeSteps(v) {
  const arr = Array.isArray(v) ? v : [];
  return Array.from({ length: 16 }, (_, i) => (arr[i] ? 1 : 0));
}
function normalizePianoRoll(v) {
  const arr = Array.isArray(v) ? v : [];
  return Array.from({ length: 16 }, (_, i) => {
    const n = arr[i];
    return Number.isInteger(n) && n >= 0 && n <= 15 ? n : null;
  });
}

function defaultTracks() {
  return [
    { name: TRACK_NAMES.drums, type: 'drums', steps: [1,0,0,0, 1,0,1,0, 1,0,0,1, 1,0,1,0], pianoRoll: normalizePianoRoll([]), vol: 0.85, mute: false, solo: false },
    { name: TRACK_NAMES.bass, type: 'bass', steps: [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,0], pianoRoll: normalizePianoRoll([]), vol: 0.8, mute: false, solo: false },
    { name: TRACK_NAMES.synth, type: 'synth', steps: [0,0,1,0, 0,1,0,1, 0,0,1,0, 1,0,0,1], pianoRoll: normalizePianoRoll([]), vol: 0.7, mute: false, solo: false },
    { name: TRACK_NAMES.vocal, type: 'vocal', steps: normalizeSteps([]), pianoRoll: normalizePianoRoll([]), vol: 0.9, mute: false, solo: false },
  ];
}

function normalizeBody(body) {
  const b = body || {};
  const bpm = Number.parseInt(b.bpm, 10);
  let tracks = defaultTracks();
  if (Array.isArray(b.tracks) && b.tracks.length) {
    tracks = b.tracks
      .filter((t) => t && TRACK_TYPES.includes(t.type))
      .map((t) => ({
        name: String(t.name || TRACK_NAMES[t.type]).slice(0, 60),
        type: t.type,
        steps: normalizeSteps(t.steps),
        pianoRoll: normalizePianoRoll(t.pianoRoll || t.piano_roll),
        vol: Math.min(1, Math.max(0, Number(t.vol ?? 0.8))),
        mute: !!t.mute,
        solo: !!t.solo,
      }));
    if (!tracks.length) tracks = defaultTracks();
  }
  return {
    title: String(b.title || 'Untitled Session').trim().slice(0, 120) || 'Untitled Session',
    genre: String(b.genre || 'Trap').trim().slice(0, 40) || 'Trap',
    bpm: Number.isInteger(bpm) ? Math.min(240, Math.max(40, bpm)) : 124,
    musicalKey: String(b.key || b.musical_key || 'F# min').trim().slice(0, 30) || 'F# min',
    published: b.published ? 1 : 0,
    tracks,
  };
}

function saveTracks(projectId, tracks) {
  run('DELETE FROM tracks WHERE project_id = ?', [projectId]);
  const insert = 'INSERT INTO tracks (project_id, name, type, steps, piano_roll, vol, mute, solo, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
  tracks.forEach((t, i) => {
    run(insert, [
      projectId, t.name, t.type,
      JSON.stringify(t.steps), JSON.stringify(t.pianoRoll),
      t.vol, t.mute ? 1 : 0, t.solo ? 1 : 0, i,
    ]);
  });
}

function parseId(req) {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid project id.');
  return id;
}

function findProject(id) {
  return one(`${PROJECT_SELECT} WHERE p.id = ?`, [id]);
}

function assertCanView(row, req) {
  if (!row) throw new HttpError(404, 'Project not found.');
  if (!row.published && (!req.user || req.user.id !== row.owner_id)) {
    throw new HttpError(404, 'Project not found.');
  }
}
function assertOwner(row, req) {
  if (!row) throw new HttpError(404, 'Project not found.');
  if (req.user.id !== row.owner_id) throw new HttpError(403, 'You do not own this project.');
}

// List: ?mine=1 (auth) -> own projects; otherwise published projects.
router.get('/', authOptional, asyncHandler(async (req, res) => {
  if (req.query.mine === '1') {
    if (!req.user) throw new HttpError(401, 'Authentication required');
    const rows = all(`${PROJECT_SELECT} WHERE p.owner_id = ? ORDER BY p.updated_at DESC`, [req.user.id]);
    return res.json({ projects: rows.map((r) => serializeProject(r, req.user.id)) });
  }
  const rows = all(`${PROJECT_SELECT} WHERE p.published = 1 ORDER BY p.updated_at DESC LIMIT 50`);
  return res.json({ projects: rows.map((r) => serializeProject(r, req.user?.id)) });
}));

router.post('/', authRequired, asyncHandler(async (req, res) => {
  const data = normalizeBody(req.body);
  const project = transaction(() => {
    const { lastInsertRowid } = run(
      'INSERT INTO projects (owner_id, title, genre, bpm, musical_key, published) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, data.title, data.genre, data.bpm, data.musicalKey, data.published],
    );
    saveTracks(lastInsertRowid, data.tracks);
    return findProject(lastInsertRowid);
  });
  res.status(201).json({ project: serializeProject(project, req.user.id, { withTracks: true }) });
}));

router.get('/:id', authOptional, asyncHandler(async (req, res) => {
  const row = findProject(parseId(req));
  assertCanView(row, req);
  res.json({ project: serializeProject(row, req.user?.id, { withTracks: true }) });
}));

router.put('/:id', authRequired, asyncHandler(async (req, res) => {
  const id = parseId(req);
  const row = findProject(id);
  assertOwner(row, req);
  const data = normalizeBody({ ...row, key: row.musical_key, ...(req.body || {}) });
  // Partial updates: only overwrite published when explicitly sent.
  const published = req.body && 'published' in req.body ? data.published : (row.published ? 1 : 0);
  transaction(() => {
    run(
      `UPDATE projects SET title = ?, genre = ?, bpm = ?, musical_key = ?, published = ?,
         updated_at = datetime('now') WHERE id = ?`,
      [data.title, data.genre, data.bpm, data.musicalKey, published, id],
    );
    if (req.body && Array.isArray(req.body.tracks)) saveTracks(id, data.tracks);
  });
  res.json({ project: serializeProject(findProject(id), req.user.id, { withTracks: true }) });
}));

router.delete('/:id', authRequired, asyncHandler(async (req, res) => {
  const id = parseId(req);
  const row = findProject(id);
  assertOwner(row, req);
  run('DELETE FROM projects WHERE id = ?', [id]);
  res.json({ ok: true });
}));

// Fork lineage: copy someone's beat into your own workspace.
router.post('/:id/fork', authRequired, asyncHandler(async (req, res) => {
  const sourceId = parseId(req);
  const source = findProject(sourceId);
  assertCanView(source, req);
  const tracks = loadTracks(sourceId);
  const fork = transaction(() => {
    const { lastInsertRowid } = run(
      'INSERT INTO projects (owner_id, title, genre, bpm, musical_key, published, forked_from) VALUES (?, ?, ?, ?, ?, 0, ?)',
      [req.user.id, `${source.title} (Fork)`.slice(0, 120), source.genre, source.bpm, source.musical_key, sourceId],
    );
    saveTracks(lastInsertRowid, tracks.length ? tracks : defaultTracks());
    run('INSERT INTO forks (project_id, source_project_id, user_id) VALUES (?, ?, ?)', [lastInsertRowid, sourceId, req.user.id]);
    return findProject(lastInsertRowid);
  });
  res.status(201).json({ project: serializeProject(fork, req.user.id, { withTracks: true }) });
}));

router.post('/:id/publish', authRequired, asyncHandler(async (req, res) => {
  const id = parseId(req);
  const row = findProject(id);
  assertOwner(row, req);
  const published = !(req.body && 'published' in req.body && !req.body.published);
  run("UPDATE projects SET published = ?, updated_at = datetime('now') WHERE id = ?", [published ? 1 : 0, id]);
  res.json({ project: serializeProject(findProject(id), req.user.id, { withTracks: true }) });
}));

router.post('/:id/pin', authRequired, asyncHandler(async (req, res) => {
  const id = parseId(req);
  const row = findProject(id);
  assertOwner(row, req);
  const pinned = row.pinned ? 0 : 1;
  run('UPDATE projects SET pinned = ? WHERE id = ?', [pinned, id]);
  res.json({ pinned: !!pinned });
}));

router.post('/:id/play', authOptional, asyncHandler(async (req, res) => {
  const id = parseId(req);
  const row = findProject(id);
  assertCanView(row, req);
  run('UPDATE projects SET play_count = play_count + 1 WHERE id = ?', [id]);
  res.json({ playCount: (row.play_count || 0) + 1 });
}));

module.exports = router;
module.exports.serializeProject = serializeProject;
module.exports.loadTracks = loadTracks;
module.exports.defaultTracks = defaultTracks;
module.exports.PROJECT_SELECT = PROJECT_SELECT;
