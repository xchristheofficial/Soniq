// Seed demo creators, beats, likes/comments/follows and sample packs.
// Usage: npm run seed        (no-op if data already exists)
//        npm run seed -- --force   (wipe and reseed)
const bcrypt = require('bcryptjs');
const { one, run, transaction, driver } = require('./database');

const PATTERNS = {
  trap: {
    bpm: 132,
    drums: [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,1,1,0],
    bass:  [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,0],
    synth: [1,0,1,0, 0,1,0,1, 1,0,1,0, 0,1,0,1],
  },
  amapiano: {
    bpm: 113,
    drums: [1,0,0,1, 1,0,1,0, 1,0,0,1, 1,0,1,1],
    bass:  [0,0,1,0, 0,1,0,1, 0,0,1,1, 0,1,0,0],
    synth: [1,0,0,0, 0,0,1,0, 0,1,0,0, 1,0,0,0],
  },
  house: {
    bpm: 126,
    drums: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    bass:  [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,1,1,0],
    synth: [0,1,0,0, 1,0,0,1, 0,1,0,0, 1,0,1,0],
  },
  drill: {
    bpm: 142,
    drums: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,1,0,1],
    bass:  [1,0,0,0, 0,0,1,1, 0,0,1,0, 1,0,0,1],
    synth: [1,0,0,0, 1,0,0,0, 0,0,1,0, 0,1,0,0],
  },
};

const TRACK_DEFS = [
  { name: '808 Trap Kit', type: 'drums', vol: 0.85 },
  { name: 'Sub 808 Glide', type: 'bass', vol: 0.8 },
  { name: 'Neon Pluck', type: 'synth', vol: 0.7 },
  { name: 'Lead Vocal', type: 'vocal', vol: 0.9 },
];

function insertTracks(projectId, pattern) {
  const emptyPR = JSON.stringify(Array(16).fill(null));
  TRACK_DEFS.forEach((def, i) => {
    const steps = pattern && pattern[def.type] ? pattern[def.type] : Array(16).fill(0);
    run(
      'INSERT INTO tracks (project_id, name, type, steps, piano_roll, vol, position) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [projectId, def.name, def.type, JSON.stringify(steps), emptyPR, def.vol, i],
    );
  });
}

function insertProject({ ownerId, title, genre, bpm, key, published, pinned, plays, pattern, forkedFrom }) {
  const { lastInsertRowid: id } = run(
    'INSERT INTO projects (owner_id, title, genre, bpm, musical_key, published, pinned, forked_from, play_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [ownerId, title, genre, bpm, key, published ? 1 : 0, pinned ? 1 : 0, forkedFrom || null, plays || 0],
  );
  insertTracks(id, pattern);
  return id;
}

function wipe() {
  for (const table of ['likes', 'comments', 'forks', 'follows', 'tracks', 'projects', 'samples', 'users']) {
    run(`DELETE FROM ${table}`);
  }
}

function seed() {
  transaction(() => {
    const mkUser = (username, email, password, displayName, bio, color) => {
      const { lastInsertRowid: id } = run(
        'INSERT INTO users (username, email, password_hash, display_name, bio, avatar_color) VALUES (?, ?, ?, ?, ?, ?)',
        [username, email, bcrypt.hashSync(password, 10), displayName, bio, color],
      );
      return id;
    };

    const demo = mkUser('demo', 'demo@soniq.dev', 'demo1234', 'Demo Producer', 'Midnight-session trap & amapiano bounce from the browser DAW.', '#00f0ff');
    const mika = mkUser('mikaloops', 'mika@soniq.dev', 'demo1234', 'Mika Loops', 'Log drums, soft chords, Nairobi nights.', '#ff2a85');
    const kito = mkUser('kitodrums', 'kito@soniq.dev', 'demo1234', 'Kito Drums', 'House & drill percussionist. Fork my beats.', '#ffb703');
    const kairo = mkUser('kairo_beats', 'kairo@soniq.dev', 'demo1234', 'Kairo Waves', 'Amapiano & Afro-Fusion producer in Mombasa', '#00e676');
    const nova = mkUser('nova_synth', 'nova@soniq.dev', 'demo1234', 'Nova Synth', 'Analog synthwave & melodic trap architect', '#ff2a85');
    const drill = mkUser('drillsmith', 'drill@soniq.dev', 'demo1234', 'DrillSmith', 'Heavy 808 glides & dark UK drill percussion', '#ffb703');

    const pTrap = insertProject({ ownerId: demo, title: 'Midnight Trap Confessions', genre: 'Trap', bpm: 132, key: 'F# min', published: true, pinned: true, plays: 1284, pattern: PATTERNS.trap });
    const pAmapiano = insertProject({ ownerId: mika, title: 'Log Drum Prayer', genre: 'Amapiano', bpm: 113, key: 'F# min', published: true, plays: 942, pattern: PATTERNS.amapiano });
    const pHouse = insertProject({ ownerId: kito, title: 'Warehouse Hearts', genre: 'House', bpm: 126, key: 'F# min', published: true, plays: 733, pattern: PATTERNS.house });
    const pDrill = insertProject({ ownerId: demo, title: 'Sliding 808s on the Thames', genre: 'Drill', bpm: 142, key: 'F# min', published: true, plays: 512, pattern: PATTERNS.drill });
    insertProject({ ownerId: demo, title: 'Untitled Ideas (Draft)', genre: 'Trap', bpm: 124, key: 'F# min', published: false, plays: 0, pattern: PATTERNS.trap });

    // A published fork by Kito of the trap beat — shows fork lineage in the feed.
    const pFork = insertProject({ ownerId: kito, title: 'Midnight Trap Confessions (Fork)', genre: 'Trap', bpm: 132, key: 'F# min', published: true, plays: 210, pattern: PATTERNS.trap, forkedFrom: pTrap });
    run('INSERT INTO forks (project_id, source_project_id, user_id) VALUES (?, ?, ?)', [pFork, pTrap, kito]);

    const like = (u, p) => run('INSERT OR IGNORE INTO likes (user_id, project_id) VALUES (?, ?)', [u, p]);
    [mika, kito].forEach((u) => like(u, pTrap));
    [demo, kito].forEach((u) => like(u, pAmapiano));
    [demo, mika].forEach((u) => like(u, pHouse));
    like(mika, pDrill); like(kito, pDrill); like(demo, pFork);

    const comment = (u, p, body) => run('INSERT INTO comments (project_id, user_id, body) VALUES (?, ?, ?)', [p, u, body]);
    comment(mika, pTrap, 'That bass glide at the end of bar 4 is criminal. Forking this tonight.');
    comment(kito, pTrap, 'Clean bounce. The open hat placement on step 11 made me replay it.');
    comment(demo, pAmapiano, 'The log drum pocket here is perfect. Instant save.');
    comment(mika, pHouse, 'Played this in my set last weekend — dancefloor approved.');
    comment(demo, pDrill, 'Those slides… how are you automating the glide pitch?');

    // Community creators from the consolidated spec — Mombasa/coast flavour.
    const pCoast = insertProject({ ownerId: kairo, title: 'Coastline Amapiano Log', genre: 'Amapiano', bpm: 113, key: 'C# min', published: true, plays: 2210, pattern: PATTERNS.amapiano });
    const pCyber = insertProject({ ownerId: nova, title: 'Cyberpunk 808 Anthem', genre: 'Trap', bpm: 134, key: 'F# min', published: true, plays: 2640, pattern: PATTERNS.trap });
    const pNairobi = insertProject({ ownerId: drill, title: 'Nairobi Night Drill', genre: 'Drill', bpm: 142, key: 'D min', published: true, pinned: true, plays: 1980, pattern: PATTERNS.drill });
    [demo, mika, nova].forEach((u) => like(u, pCoast));
    [demo, kito, drill].forEach((u) => like(u, pCyber));
    [demo, kairo, mika].forEach((u) => like(u, pNairobi));
    comment(nova, pCoast, 'That log-drum bounce is pure coast. Instant fork from me.');
    comment(kairo, pCyber, 'The synth arp on this is nasty — had to remix it.');
    comment(demo, pNairobi, 'Dark drill done right. Those 808 slides at bar 4…');
    run('INSERT OR IGNORE INTO follows (follower_id, followee_id) VALUES (?, ?)', [demo, kairo]);
    run('INSERT OR IGNORE INTO follows (follower_id, followee_id) VALUES (?, ?)', [demo, nova]);
    run('INSERT OR IGNORE INTO follows (follower_id, followee_id) VALUES (?, ?)', [kairo, demo]);
    run('INSERT OR IGNORE INTO follows (follower_id, followee_id) VALUES (?, ?)', [nova, demo]);
    run('INSERT OR IGNORE INTO follows (follower_id, followee_id) VALUES (?, ?)', [drill, kairo]);

    const follow = (a, b) => run('INSERT OR IGNORE INTO follows (follower_id, followee_id) VALUES (?, ?)', [a, b]);
    follow(demo, mika); follow(mika, demo); follow(kito, demo); follow(kito, mika); follow(demo, kito);

    const samples = [
      ['Deep 808 Kick — Midnight', 'Midnight 808 Kit', 'Trap', 'kick', 132, 'F# min', 'kitodrums', 4312],
      ['Snare Crack — Noir', 'Midnight 808 Kit', 'Trap', 'snare', 132, '—', 'kitodrums', 2874],
      ['Closed Hat Loop 16ths', 'Midnight 808 Kit', 'Trap', 'hat', 132, '—', 'demo', 3105],
      ['Open Hat Shimmer', 'Soniq Essentials', 'House', 'hat', 126, '—', 'mikaloops', 1980],
      ['Sub Glide 808 — F#', 'Sub Bass Lab', 'Drill', 'bass', 142, 'F# min', 'demo', 3654],
      ['Log Drum One-Shot', 'Amapiano Tools', 'Amapiano', 'bass', 113, 'F# min', 'mikaloops', 2988],
      ['Neon Pluck Melody — F# min', 'Soniq Essentials', 'Trap', 'pluck', 132, 'F# min', 'demo', 2541],
      ['Warehouse Stab Chords', 'Soniq Essentials', 'House', 'pluck', 126, 'F# min', 'kitodrums', 1760],
      ['Shaker Percussion Loop', 'Amapiano Tools', 'Amapiano', 'percussion', 113, '—', 'mikaloops', 2214],
      ['Vinyl Noise Bed 8s', 'Tape Room', 'Lo-Fi', 'loop', 90, '—', 'demo', 1544],
    ];
    for (const [title, pack, genre, kind, bpm, key, creator, plays] of samples) {
      run(
        'INSERT INTO samples (title, pack, genre, kind, bpm, musical_key, creator_name, plays) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [title, pack, genre, kind, bpm, key, creator, plays],
      );
    }
  });
}

// Exported so server/index.js can auto-seed a fresh database on startup
// (spec behaviour: `npm start` just works). CLI: `npm run seed [-- --force]`.
function seedIfEmpty(force = false) {
  const existing = one('SELECT COUNT(*) AS n FROM users');
  if (existing && existing.n > 0 && !force) {
    console.log('[seed] Data already exists — skipping seed.');
    return false;
  }
  if (force) { wipe(); console.log('[seed] Existing data wiped.'); }
  seed();
  console.log(`[seed] Done (driver: ${driver}). Demo login: demo@soniq.dev / demo1234`);
  return true;
}

if (require.main === module) {
  seedIfEmpty(process.argv.includes('--force'));
  process.exit(0);
}

module.exports = { seedIfEmpty, seed, wipe };
