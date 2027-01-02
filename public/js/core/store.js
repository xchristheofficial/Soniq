// Reactive global DAW state: BPM, key, tracks, selection, project meta.
// Modules subscribe to events: 'step', 'tracks', 'transport', 'bpm', 'project'.

export const GENRES = ['Trap', 'Amapiano', 'House', 'Drill', 'Lo-Fi', 'Electro', 'Other'];
export const TRACK_META = {
  drums: { name: '808 Trap Kit', emoji: '🥁', typeLabel: 'SYNTH DRUM ENGINE', color: 'var(--accent-cyan)' },
  bass: { name: 'Sub 808 Glide', emoji: '🎸', typeLabel: 'ANALOG SUB BASS', color: 'var(--accent-purple)' },
  synth: { name: 'Neon Pluck', emoji: '🎹', typeLabel: 'POLY WAVE SYNTH', color: 'var(--accent-amber)' },
  vocal: { name: 'Lead Vocal', emoji: '🎙️', typeLabel: 'LIVE MIC INPUT', color: 'var(--accent-pink)' },
};

export const PRESETS = {
  trap: {
    bpm: 132, label: 'Midnight Trap',
    drums: [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,1,1,0],
    bass:  [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,0],
    synth: [1,0,1,0, 0,1,0,1, 1,0,1,0, 0,1,0,1],
  },
  amapiano: {
    bpm: 113, label: 'Amapiano Bounce',
    drums: [1,0,0,1, 1,0,1,0, 1,0,0,1, 1,0,1,1],
    bass:  [0,0,1,0, 0,1,0,1, 0,0,1,1, 0,1,0,0],
    synth: [1,0,0,0, 0,0,1,0, 0,1,0,0, 1,0,0,0],
  },
  house: {
    bpm: 126, label: 'Deep House',
    drums: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    bass:  [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,1,1,0],
    synth: [0,1,0,0, 1,0,0,1, 0,1,0,0, 1,0,1,0],
  },
  drill: {
    bpm: 142, label: 'UK Drill',
    drums: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,1,0,1],
    bass:  [1,0,0,0, 0,0,1,1, 0,0,1,0, 1,0,0,1],
    synth: [1,0,0,0, 1,0,0,0, 0,0,1,0, 0,1,0,0],
  },
};

export function normalizeSteps(v) {
  const arr = Array.isArray(v) ? v : [];
  return Array.from({ length: 16 }, (_, i) => (arr[i] ? 1 : 0));
}
export function normalizePianoRoll(v) {
  const arr = Array.isArray(v) ? v : [];
  return Array.from({ length: 16 }, (_, i) => {
    const n = arr[i];
    return Number.isInteger(n) && n >= 0 && n <= 15 ? n : null;
  });
}

function trackState(type, steps, vol) {
  return {
    name: TRACK_META[type].name,
    type,
    steps: normalizeSteps(steps),
    pianoRoll: normalizePianoRoll([]),
    vol,
    mute: false,
    solo: false,
  };
}

export function defaultState() {
  const p = PRESETS.trap;
  return {
    projectId: null,
    title: 'Untitled Midnight Session',
    genre: 'Trap',
    bpm: 132,
    key: 'F# min',
    published: false,
    forkedFrom: null,
    preset: 'trap',
    vocalArmed: true,
    tracks: {
      drums: trackState('drums', p.drums, 0.85),
      bass: trackState('bass', p.bass, 0.8),
      synth: trackState('synth', p.synth, 0.7),
      vocal: { name: TRACK_META.vocal.name, type: 'vocal', steps: normalizeSteps([]), pianoRoll: normalizePianoRoll([]), vol: 0.9, mute: false, solo: false },
    },
  };
}

class Store {
  constructor() {
    this.state = defaultState();
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event, data = {}) {
    for (const fn of this.listeners) {
      try { fn(event, data, this.state); } catch (err) { console.error('[store]', err); }
    }
  }

  loadProject(project) {
    const s = defaultState();
    s.projectId = project.id ?? null;
    s.title = project.title || s.title;
    s.genre = project.genre || s.genre;
    s.bpm = project.bpm || s.bpm;
    s.key = project.key || s.key;
    s.published = !!project.published;
    s.forkedFrom = project.forkedFrom ?? null;
    s.preset = null;
    for (const t of project.tracks || []) {
      if (!s.tracks[t.type]) continue;
      s.tracks[t.type] = {
        name: t.name || TRACK_META[t.type].name,
        type: t.type,
        steps: normalizeSteps(t.steps),
        pianoRoll: normalizePianoRoll(t.pianoRoll),
        vol: typeof t.vol === 'number' ? t.vol : s.tracks[t.type].vol,
        mute: !!t.mute,
        solo: !!t.solo,
      };
    }
    this.state = s;
    this.emit('project', { project });
    this.emit('tracks');
    return s;
  }

  applyPreset(name) {
    const p = PRESETS[name];
    if (!p) return;
    this.state.preset = name;
    this.state.bpm = p.bpm;
    this.state.tracks.drums.steps = [...p.drums];
    this.state.tracks.bass.steps = [...p.bass];
    this.state.tracks.synth.steps = [...p.synth];
    this.emit('tracks', { preset: name });
    this.emit('bpm', { bpm: p.bpm });
  }
}

// Server payload (matches POST/PUT /api/projects).
export function toProjectPayload(state) {
  return {
    title: state.title,
    genre: state.genre,
    bpm: state.bpm,
    key: state.key,
    published: state.published,
    tracks: Object.values(state.tracks).map((t) => ({
      name: t.name,
      type: t.type,
      steps: t.steps,
      pianoRoll: t.pianoRoll,
      vol: t.vol,
      mute: t.mute,
      solo: t.solo,
    })),
  };
}

export const store = new Store();
