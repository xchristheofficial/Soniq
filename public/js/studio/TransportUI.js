// Transport: play/stop/record, sequencer clock, BPM/LCD, spectrum
// visualizer, genre presets, FX pills, WAV export, autosave-to-server.
import { store, toProjectPayload } from '../core/store.js';
import { engine } from '../audio/AudioEngine.js';
import { playDrumStep } from '../audio/DrumSynth.js';
import { playBassStep } from '../audio/BassSynth.js';
import { playSynthStep } from '../audio/PolySynth.js';
import { vocalRecorder, drawLevelBars, drawPlaceholderWaveform } from '../audio/VocalRecorder.js';
import { downloadProjectWav } from '../audio/WavExporter.js';
import { api, getToken, showToast } from '../core/api.js';
import { goToAuth } from '../core/router.js';
import { setPlayingStep } from './TimelineUI.js';

let isPlaying = false;
let currentStep = 0;
let timerID = null;
let collabRef = null;
let takeAudio = null;
let takeCount = 0;
let recordTimer = null;
let visualizerStarted = false;

const clampBpm = (v) => Math.min(200, Math.max(60, Number.parseInt(v, 10) || 124));

function updateLcd() {
  const bar = Math.floor(currentStep / 4) + 1;
  const beat = (currentStep % 4) + 1;
  const el = document.getElementById('barDisplay');
  if (el) el.textContent = `${String(bar).padStart(2, '0')}.${beat}`;
}

function tick() {
  const s = currentStep;
  setPlayingStep(s);
  updateLcd();
  const tracks = store.state.tracks;
  const when = engine.now();
  if (tracks.drums.steps[s]) playDrumStep(engine.ctx, engine.trackGain('drums'), s, 1, when);
  if (tracks.bass.steps[s]) playBassStep(engine.ctx, engine.trackGain('bass'), s, 1, when);
  if (tracks.synth.steps[s]) {
    playSynthStep(engine.ctx, engine.trackGain('synth'), s, 1, {
      pianoRoll: tracks.synth.pianoRoll,
      send: engine.fxSend(),
      when,
    });
  }
  currentStep = (currentStep + 1) % 16;
  timerID = setTimeout(tick, (60 / clampBpm(store.state.bpm) / 4) * 1000);
}

function setPlaying(next, { remote = false } = {}) {
  const btn = document.getElementById('btnPlay');
  if (next === isPlaying) return;
  engine.init();
  engine.syncMixer(store.state.tracks);
  isPlaying = next;
  if (isPlaying) {
    btn?.classList.add('active');
    if (btn) btn.textContent = '⏸';
    startVisualizer();
    tick();
  } else {
    clearTimeout(timerID);
    btn?.classList.remove('active');
    if (btn) btn.textContent = '▶';
  }
  if (document.activeElement) document.activeElement.blur();
  if (!remote) collabRef?.send({ type: 'transport', action: isPlaying ? 'play' : 'stop' });
}

function stopAll({ remote = false } = {}) {
  setPlaying(false, { remote });
  currentStep = 0;
  setPlayingStep(-1);
  updateLcd();
  if (takeAudio) takeAudio.pause();
}

function startVisualizer() {
  if (visualizerStarted) return;
  visualizerStarted = true;
  const canvas = document.getElementById('visualizer');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const data = new Uint8Array(32);
  (function render() {
    requestAnimationFrame(render);
    const analyser = engine.masterAnalyser();
    if (!analyser) return;
    analyser.getByteFrequencyData(data);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const barWidth = canvas.width / data.length;
    data.forEach((v, i) => {
      const h = (v / 255) * canvas.height;
      ctx.fillStyle = i < 10 ? '#00f0ff' : '#9d4edd';
      ctx.fillRect(i * barWidth, canvas.height - h, Math.max(1, barWidth - 1), h);
    });
  })();
}

function applyVocalVolume() {
  if (!takeAudio) return;
  const v = store.state.tracks.vocal;
  takeAudio.volume = v.mute ? 0 : v.vol;
}

async function stopRecording() {
  if (!vocalRecorder.recording) return;
  clearInterval(recordTimer);
  recordTimer = null;
  const btn = document.getElementById('btnRecord');
  const status = document.getElementById('vocalStatus');
  try {
    const { url } = await vocalRecorder.stop();
    takeAudio = new Audio(url);
    applyVocalVolume();
    takeCount += 1;
    drawPlaceholderWaveform(document.getElementById('vocalCanvas'));
    if (status) {
      status.innerHTML = `<span style="color: var(--accent-green);">✔ Vocal Take ${takeCount} Captured — Click here to preview take</span>`;
      status.style.pointerEvents = 'auto';
      status.style.cursor = 'pointer';
      status.onclick = () => {
        applyVocalVolume();
        takeAudio.currentTime = 0;
        takeAudio.play().catch(() => showToast('Could not play back the take.'));
      };
    }
    showToast('Vocal take saved to timeline!');
  } catch (err) {
    showToast(err.message || 'Recording failed.');
  } finally {
    btn?.classList.remove('active');
  }
}

async function toggleRecord() {
  const btn = document.getElementById('btnRecord');
  const status = document.getElementById('vocalStatus');
  if (vocalRecorder.recording) { await stopRecording(); return; }
  if (!store.state.vocalArmed) { showToast('Arm the vocal track first (pink R button)'); return; }
  try {
    engine.init();
    await vocalRecorder.start();
    btn?.classList.add('active');
    if (status) {
      status.innerHTML = `<span style="color: var(--accent-pink);">● Recording live microphone... Click ● again to stop</span>`;
      status.style.pointerEvents = 'none';
      status.onclick = null;
    }
    recordTimer = setInterval(() => {
      vocalRecorder.sampleLevel();
      drawLevelBars(document.getElementById('vocalCanvas'), vocalRecorder.levelHistory);
    }, 90);
    if (!isPlaying) setPlaying(true);
  } catch (err) {
    showToast(err.message?.startsWith('Microphone') ? err.message : 'Microphone access blocked or unavailable.');
  }
}

// Save (create/update) the current studio state on the server.
// Guests get their beat stashed and are sent to login/signup first.
export async function saveCurrentProject() {
  const payload = toProjectPayload(store.state);
  if (!getToken()) {
    try { localStorage.setItem('soniq_pending_project', JSON.stringify(payload)); } catch { /* ignore */ }
    showToast('Log in or sign up to save this beat to your account.');
    goToAuth('/studio.html');
    return null;
  }
  try {
    const data = store.state.projectId
      ? await api.updateProject(store.state.projectId, payload)
      : await api.createProject(payload);
    store.state.projectId = data.project.id;
    store.state.published = data.project.published;
    store.emit('project', { project: data.project });
    showToast(`Saved "${data.project.title}"`);
    return data.project;
  } catch (err) {
    showToast(err.message);
    return null;
  }
}

export function initTransport({ collab = null } = {}) {
  collabRef = collab;
  const btnPlay = document.getElementById('btnPlay');
  const btnStop = document.getElementById('btnStop');
  const btnRecord = document.getElementById('btnRecord');
  const bpmInput = document.getElementById('bpmInput');

  btnPlay?.addEventListener('click', () => setPlaying(!isPlaying));
  btnStop?.addEventListener('click', () => stopAll());
  btnRecord?.addEventListener('click', toggleRecord);
  window.addEventListener('soniq:arm-changed', (e) => {
    if (!e.detail.armed && vocalRecorder.recording) stopRecording();
  });

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName || '';
    if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
      e.preventDefault();
      setPlaying(!isPlaying);
    }
  });

  bpmInput?.addEventListener('change', (e) => {
    const bpm = clampBpm(e.target.value);
    e.target.value = bpm;
    store.state.bpm = bpm;
    collab?.send({ type: 'bpm', bpm });
  });

  // Project title + genre
  const titleInput = document.getElementById('projectTitle');
  titleInput?.addEventListener('input', (e) => { store.state.title = e.target.value; });
  const genreSelect = document.getElementById('genreSelect');
  genreSelect?.addEventListener('change', (e) => { store.state.genre = e.target.value; });

  // Genre pattern presets
  document.querySelectorAll('.pill[data-preset]').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.pill[data-preset]').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      store.applyPreset(pill.dataset.preset);
      if (bpmInput) bpmInput.value = store.state.bpm;
      engine.init(); engine.syncMixer(store.state.tracks);
      collab?.send({
        type: 'pattern',
        tracks: Object.values(store.state.tracks).map((t) => ({ type: t.type, steps: t.steps, pianoRoll: t.pianoRoll })),
      });
      collab?.send({ type: 'bpm', bpm: store.state.bpm });
      showToast(`Loaded ${pill.textContent} pattern (${store.state.bpm} BPM)`);
    });
  });

  // FX pills: vocal chain + mastering actually drive the audio engine.
  const driveByMastering = { 'Club Punch': 0.22, 'Streaming Clarity': 0, 'Tape Warmth': 0.55 };
  document.querySelectorAll('.preset-pills[data-group]').forEach((group) => {
    const label = group.dataset.group;
    group.querySelectorAll('.pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        group.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        engine.init();
        if (label === 'Mastering' && pill.textContent in driveByMastering) {
          engine.setDrive(driveByMastering[pill.textContent]);
        }
        if (label === 'Vocal chain') {
          if (pill.textContent === 'Hyper-Pop Pitch') { engine.setDelayMix(0.3); engine.setReverbMix(0.15); }
          else if (pill.textContent === 'Lo-Fi Radio') { engine.setReverbMix(0.5); engine.setDelayMix(0.1); }
          else { engine.setReverbMix(0.32); engine.setDelayMix(0.16); }
        }
        showToast(`${label}: ${pill.textContent}`);
      });
    });
  });

  const reverbRange = document.getElementById('reverbRange');
  const reverbVal = document.getElementById('reverbVal');
  reverbRange?.addEventListener('input', () => {
    if (reverbVal) reverbVal.textContent = `${reverbRange.value}%`;
    engine.init();
    engine.setReverbMix((Number(reverbRange.value) / 100) * 0.8);
  });

  // Save + WAV export
  document.getElementById('btnSave')?.addEventListener('click', () => saveCurrentProject());
  document.getElementById('btnExportWav')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await downloadProjectWav(store.state, { bars: 2 });
      showToast('WAV rendered — check your downloads.');
    } catch (err) {
      showToast(`Export failed: ${err.message}`);
    } finally {
      btn.disabled = false;
    }
  });

  // Keep header in sync with loaded projects / remote BPM changes.
  store.subscribe((event, data) => {
    if (event === 'project') {
      if (titleInput && document.activeElement !== titleInput) titleInput.value = store.state.title;
      if (genreSelect) genreSelect.value = store.state.genre;
      if (bpmInput && document.activeElement !== bpmInput) bpmInput.value = store.state.bpm;
    }
    if (event === 'bpm' && bpmInput && document.activeElement !== bpmInput) {
      bpmInput.value = data.bpm;
    }
    if (event === 'vocal') applyVocalVolume();
  });

  updateLcd();

  return {
    play: (opts) => setPlaying(true, opts),
    stop: (opts) => stopAll(opts),
    toggle: () => setPlaying(!isPlaying),
    isPlaying: () => isPlaying,
    stopRecording: () => stopRecording(),
    setBpm: (bpm, { remote = false } = {}) => {
      store.state.bpm = clampBpm(bpm);
      if (bpmInput) bpmInput.value = store.state.bpm;
      if (!remote) collab?.send({ type: 'bpm', bpm: store.state.bpm });
    },
  };
}
