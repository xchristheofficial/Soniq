# Soniq

A BandLab-inspired music creation workspace built with React and Vite. Soniq combines a dark, studio-grade arrangement editor with project dashboards, a sound library, and an AI-inspired creation flow.

## Run locally

```bash
npm install
npm run dev
```

The Vite server listens on `0.0.0.0:5173`.

```bash
npm run build
npm run preview
```

## Included experiences

- Arrangement view with waveform/MIDI regions, seeking, playhead, loop, metronome, and master volume
- Simulated Web Audio playback with play, pause, stop, and skip controls
- Track mute/solo controls and an interactive mixer with channel faders
- Project creation, project search, grid/list views, and recent-project navigation
- Sound library with category filters and preview states
- AI Studio prompt flow with style suggestions and an add-to-project result
- Share, export, invitation, and search dialogs
- Responsive desktop and mobile navigation
- Keyboard shortcuts: `Cmd/Ctrl + K` for search and `Cmd/Ctrl + N` for a new project

## Design reference

The Canva visual-direction design is titled **Soniq — Web UI visual direction** (design ID `DAHfSijkXdI`). It uses a neon studio reference asset; the implemented interface translates that direction into a dark panel system, lime accents, and colorful audio regions.

Local visual references are in `public/images/`. The studio imagery comes from Stockcake: https://stockcake.com/i/neon-studio-vibes_1775817_1231407

## Prototype scope

This is a frontend prototype. Project data is held in React state, AI generation is a local simulated result, and export/share actions provide product-flow feedback rather than connecting to a backend. Playback uses the browser Web Audio API when available.
