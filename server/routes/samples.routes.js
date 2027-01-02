// Royalty-free loop & 808 pack browser.
const express = require('express');
const { one, all, run } = require('../db/database');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

function serialize(s) {
  return {
    id: s.id, title: s.title, pack: s.pack, genre: s.genre, kind: s.kind,
    bpm: s.bpm, key: s.musical_key, creator: s.creator_name,
    url: s.url, plays: s.plays, createdAt: s.created_at,
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  for (const field of ['pack', 'genre', 'kind']) {
    const value = String(req.query[field] || '').trim();
    if (value && value.toLowerCase() !== 'all') { where.push(`LOWER(${field}) = LOWER(?)`); params.push(value); }
  }
  const q = String(req.query.q || '').trim();
  if (q) { where.push('(title LIKE ? OR creator_name LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }

  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
  const rows = all(
    `SELECT * FROM samples ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY plays DESC, title ASC LIMIT ?`,
    [...params, limit],
  );
  res.json({
    samples: rows.map(serialize),
    packs: all('SELECT DISTINCT pack FROM samples ORDER BY pack'),
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const row = Number.isInteger(id) ? one('SELECT * FROM samples WHERE id = ?', [id]) : null;
  if (!row) throw new HttpError(404, 'Sample not found.');
  res.json({ sample: serialize(row) });
}));

router.post('/:id/play', asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const row = Number.isInteger(id) ? one('SELECT * FROM samples WHERE id = ?', [id]) : null;
  if (!row) throw new HttpError(404, 'Sample not found.');
  run('UPDATE samples SET plays = plays + 1 WHERE id = ?', [id]);
  res.json({ plays: row.plays + 1 });
}));

module.exports = router;
