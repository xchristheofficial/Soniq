# SONIQ Studio — Cloud DAW & Social Music Collaboration Platform

A glassmorphic, BandLab-inspired DAW that runs entirely in the browser, backed by an
Express + SQLite API with auth, a social feed with one-click **Fork/Remix**, sample packs,
creator profiles, and live WebSocket co-production.

## Quick setup

```bash
npm install
cp .env.example .env   # optional — sane dev defaults work without it
npm start
```

Open http://localhost:3000 — the database auto-seeds on first start
(demo creators, beats, likes/comments, and sample packs). To reseed manually:

```bash
npm run seed            # no-op if data exists
npm run seed -- --force # wipe + reseed
```

**Demo login:** `demo@soniq.dev` / `demo1234` (or sign up your own account).

## What's inside

- **Studio** (`/studio.html`) — 4-track step sequencer (808 drums, sub bass, poly synth,
  live vocal mic), piano roll, mixer with live meters, genre presets
  (Trap / Amapiano / House / Drill), reverb+delay FX, master limiter/drive,
  offline **WAV export**, save/publish, and live collab rooms.
  Shortcuts: `Space` play/stop. Links: `?projectId=7`, `?forkId=7`, `?room=my-room`.
- **Explore** (`/explore.html`) — trending feed with genre/search/sort filters,
  instant audition player, likes, timestamped-style comments, **Fork in Studio**,
  plus a royalty-free sample-pack browser with live synth previews.
- **Profiles** (`/profile.html?u=username`) — bio, stats, followers, pinned track, discography.
- **Auth** (`/auth.html`) — bcrypt passwords + signed bearer tokens.

## Architecture

```
server/                     Express API + WebSocket server
  index.js                  entry point (static frontend, /api, /health, collab)
  config/env.js             .env loading + validation
  db/database.js            SQLite (better-sqlite3, WAL; node:sqlite fallback)
  db/schema.sql             users, projects, tracks, forks, likes, comments, samples, follows
  db/seed.js                demo creators/beats/samples (auto-runs on fresh DB)
  middleware/               auth (HS256 tokens), rate limiting, JSON errors
  routes/                   auth, projects CRUD/fork/publish, feed, samples, users
  realtime/collabSocket.js  rooms: step/pattern/transport/BPM/cursor/presence sync
public/                     multi-page frontend (ES modules)
  *.html                    landing, studio, explore, profile, auth
  css/                      tokens, base, components, studio, piano-roll, mixer, feed
  js/core/                  api, store (DAW state), router, SVG icons
  js/audio/                 AudioEngine, Drum/Bass/Poly synths, VocalRecorder,
                            EffectsRack (reverb/delay/drive), WavExporter (OfflineAudioContext)
  js/studio/                TransportUI, TimelineUI, PianoRollUI, MixerUI, CollabClient
  js/social/                FeedUI (+preview player), ProfileUI, PublishModal
  assets/icons/             soniq-logo.svg
```

## API (all under `/api`, JSON `{ error }` on failure)

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/signup` · `/auth/login` · `GET /auth/me` | token auth |
| GET/POST/PUT/DELETE | `/projects` | `?mine=1` lists yours; create/update carries full track state |
| GET | `/projects/:id` | owner or published |
| POST | `/projects/:id/fork` | copy into your workspace (fork lineage) |
| POST | `/projects/:id/publish` · `/pin` · `/play` | |
| GET | `/feed?genre=&q=&sort=trending\|new\|top` | published beats |
| POST | `/feed/:id/like` · `/feed/:id/comments` · `/feed/:id/play` | |
| GET | `/samples?pack=&genre=&kind=&q=` · `POST /samples/:id/play` | |
| GET | `/users/:username` · `POST /users/:username/follow` | profile, pinned, stats |

Realtime: `ws(s)://host/collab?projectId=<id|room>&name=<name>&token=<jwt>` —
messages: `step`, `pattern`, `transport`, `bpm`, `cursor`, `presence`, `chat`.

## Notes & honest scope

- **DB driver:** uses `better-sqlite3` when its native binding is installed;
  in restricted sandboxes (no compiler/network for prebuilds) it transparently
  falls back to Node ≥22.5's built-in `node:sqlite` — same synchronous API.
- **Vocals:** mic takes are recorded with `MediaRecorder` and previewed from a
  session blob URL; publishing shares the sequencer pattern (stems upload is future work).
- **WAV export** renders 2 bars of the loop offline at 44.1kHz/16-bit.
- Frontend is framework-free ES modules — no build step.
