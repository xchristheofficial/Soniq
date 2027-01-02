// Track lanes: step pads (with audible preview), mute/solo/arm, volume sliders.
import { store, TRACK_META } from '../core/store.js';
import { engine } from '../audio/AudioEngine.js';
import { playDrumStep } from '../audio/DrumSynth.js';
import { playBassStep } from '../audio/BassSynth.js';
import { playSynthStep } from '../audio/PolySynth.js';
import { showToast } from '../core/api.js';

const SEQ = ['drums', 'bass', 'synth'];

function previewStep(track, step) {
  engine.init();
  engine.syncMixer(store.state.tracks);
  const ctx = engine.ctx;
  if (track === 'drums') playDrumStep(ctx, engine.trackGain('drums'), step, 1);
  else if (track === 'bass') playBassStep(ctx, engine.trackGain('bass'), step, 1);
  else if (track === 'synth') {
    playSynthStep(ctx, engine.trackGain('synth'), step, 1, {
      pianoRoll: store.state.tracks.synth.pianoRoll,
      send: engine.fxSend(),
    });
  }
}

export function padElement(track, step) {
  return document.querySelector(`.step-pad[data-track="${track}"][data-step="${step}"]`);
}

export function refreshPad(track, step) {
  const pad = padElement(track, step);
  if (!pad) return;
  const t = store.state.tracks[track];
  pad.classList.toggle('active', !!t.steps[step]);
  pad.classList.toggle('has-note', track === 'synth' && t.pianoRoll[step] !== null && t.pianoRoll[step] !== undefined);
}

export function refreshAllPads() {
  for (const track of SEQ) for (let s = 0; s < 16; s++) refreshPad(track, s);
}

export function setPlayingStep(step) {
  document.querySelectorAll('.step-pad.playing').forEach((p) => p.classList.remove('playing'));
  if (step === null || step === undefined || step < 0) return;
  document.querySelectorAll(`.step-pad[data-step="${step}"]`).forEach((p) => p.classList.add('playing'));
}

export function setRemoteCursor(track, step) {
  document.querySelectorAll('.step-pad.remote-cursor').forEach((p) => p.classList.remove('remote-cursor'));
  if (track && step !== null && step !== undefined) padElement(track, step)?.classList.add('remote-cursor');
}

export function syncTrackButtons() {
  document.querySelectorAll('.mini-btn[data-action]').forEach((btn) => {
    const t = store.state.tracks[btn.dataset.track];
    if (!t) return;
    btn.classList.toggle('active', !!t[btn.dataset.action]);
  });
  const arm = document.getElementById('btnArmVocal');
  if (arm) arm.classList.toggle('active', !!store.state.vocalArmed);
}

export function syncSliders() {
  document.querySelectorAll('input[data-vol]').forEach((slider) => {
    const t = store.state.tracks[slider.dataset.vol];
    if (t) slider.value = t.vol;
  });
  const vocalVol = document.getElementById('vocalVol');
  if (vocalVol) vocalVol.value = store.state.tracks.vocal.vol;
}

export function applyRemoteStep({ track, step, value }) {
  if (!SEQ.includes(track)) return;
  store.state.tracks[track].steps[step] = value ? 1 : 0;
  refreshPad(track, step);
}

export function applyRemotePattern(tracks) {
  if (!Array.isArray(tracks)) return;
  for (const t of tracks) {
    if (!store.state.tracks[t.type]) continue;
    store.state.tracks[t.type].steps = Array.from({ length: 16 }, (_, i) => (t.steps?.[i] ? 1 : 0));
    if (t.pianoRoll) store.state.tracks[t.type].pianoRoll = t.pianoRoll;
  }
  refreshAllPads();
}

function buildPads(collab) {
  for (const track of SEQ) {
    const lane = document.getElementById(`lane-${track}`);
    if (!lane) continue;
    lane.innerHTML = '';
    store.state.tracks[track].steps.forEach((val, idx) => {
      const pad = document.createElement('div');
      pad.className = `step-pad ${val ? 'active' : ''}`;
      pad.dataset.track = track;
      pad.dataset.step = String(idx);
      if (track === 'synth' && store.state.tracks.synth.pianoRoll[idx] != null) pad.classList.add('has-note');
      pad.addEventListener('click', () => {
        const t = store.state.tracks[track];
        t.steps[idx] = t.steps[idx] ? 0 : 1;
        pad.classList.toggle('active', !!t.steps[idx]);
        if (t.steps[idx]) previewStep(track, idx);
        collab?.send({ type: 'step', track, step: idx, value: t.steps[idx] });
      });
      pad.addEventListener('mouseenter', () => {
        collab?.send({ type: 'cursor', track, step: idx });
      });
      lane.appendChild(pad);
    });
  }
}

export function initTimeline({ collab = null } = {}) {
  buildPads(collab);

  // Mute / Solo (incl. vocal mute)
  document.querySelectorAll('.mini-btn[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const track = btn.dataset.track;
      const action = btn.dataset.action;
      const t = store.state.tracks[track];
      if (!t) return;
      t[action] = !t[action];
      btn.classList.toggle('active', t[action]);
      engine.init(); engine.syncMixer(store.state.tracks);
      if (track === 'vocal') store.emit('vocal', { mute: t.mute, vol: t.vol });
    });
  });

  // Per-track volume sliders
  document.querySelectorAll('input[data-vol]').forEach((slider) => {
    slider.addEventListener('input', (e) => {
      const track = e.target.dataset.vol;
      store.state.tracks[track].vol = parseFloat(e.target.value);
      engine.init(); engine.syncMixer(store.state.tracks);
    });
  });

  const vocalVol = document.getElementById('vocalVol');
  vocalVol?.addEventListener('input', (e) => {
    store.state.tracks.vocal.vol = parseFloat(e.target.value);
    store.emit('vocal', { vol: store.state.tracks.vocal.vol });
  });

  // Arm / disarm vocal track
  const armBtn = document.getElementById('btnArmVocal');
  armBtn?.addEventListener('click', () => {
    store.state.vocalArmed = !store.state.vocalArmed;
    armBtn.classList.toggle('active', store.state.vocalArmed);
    window.dispatchEvent(new CustomEvent('soniq:arm-changed', { detail: { armed: store.state.vocalArmed } }));
    showToast(store.state.vocalArmed ? 'Vocal track armed — hit ● to record' : 'Vocal track disarmed');
  });

  // Reset grid
  document.getElementById('btnClearAll')?.addEventListener('click', () => {
    for (const track of SEQ) store.state.tracks[track].steps.fill(0);
    refreshAllPads();
    collab?.send({
      type: 'pattern',
      tracks: Object.values(store.state.tracks).map((t) => ({ type: t.type, steps: t.steps, pianoRoll: t.pianoRoll })),
    });
    showToast('Grid cleared');
  });

  store.subscribe((event) => {
    if (event === 'tracks' || event === 'project') {
      // Rebuild pads (cheap for 48 pads) then re-sync controls.
      const playing = document.querySelector('.step-pad.playing')?.dataset.step;
      buildPads(collab);
      if (playing !== undefined) setPlayingStep(Number(playing));
      syncTrackButtons();
      syncSliders();
    }
  });

  syncTrackButtons();
  syncSliders();
}

export { TRACK_META };
