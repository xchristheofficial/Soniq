// Mixer drawer: console faders, mute/solo, live dB peak meters, master bus.
import { store, TRACK_META } from '../core/store.js';
import { engine, analyserLevel } from '../audio/AudioEngine.js';
import { vocalRecorder } from '../audio/VocalRecorder.js';

const TRACKS = ['drums', 'bass', 'synth', 'vocal'];
let rafId = null;

function dbLabel(vol) {
  if (vol <= 0.01) return '-inf dB';
  return `${(20 * Math.log10(vol)).toFixed(1)} dB`;
}

function stripHTML(name) {
  const meta = TRACK_META[name];
  const t = store.state.tracks[name];
  return `
    <div class="mixer-strip" data-strip="${name}">
      <div class="strip-top">
        <span class="strip-name"><span class="strip-accent" style="background:${meta.color}"></span>${meta.emoji} ${t.name}</span>
        <span class="track-controls">
          ${name !== 'vocal' ? `<button class="mini-btn solo ${t.solo ? 'active' : ''}" data-mixer-action="solo" data-mixer-track="${name}" title="Solo">S</button>` : ''}
          <button class="mini-btn mute ${t.mute ? 'active' : ''}" data-mixer-action="mute" data-mixer-track="${name}" title="Mute">M</button>
        </span>
      </div>
      <div class="mixer-meter"><div class="mixer-meter-fill" id="meter-${name}"></div></div>
      <div class="slider-row">
        <span>VOL</span>
        <input type="range" min="0" max="100" value="${Math.round(t.vol * 100)}" data-mixer-vol="${name}">
        <span class="mixer-db" id="db-${name}">${dbLabel(t.vol)}</span>
      </div>
    </div>`;
}

function masterStripHTML() {
  return `
    <div class="mixer-strip master" data-strip="master">
      <div class="strip-top">
        <span class="strip-name"><span class="strip-accent" style="background:var(--accent-cyan)"></span>🚀 Master Bus</span>
      </div>
      <div class="mixer-meter"><div class="mixer-meter-fill" id="meter-master"></div></div>
      <div class="slider-row">
        <span>OUT</span>
        <input type="range" min="0" max="150" value="90" id="masterVol">
        <span class="mixer-db" id="db-master">-0.9 dB</span>
      </div>
    </div>`;
}

function syncConsoleButtons() {
  document.querySelectorAll('[data-mixer-action]').forEach((btn) => {
    const t = store.state.tracks[btn.dataset.mixerTrack];
    if (t) btn.classList.toggle('active', !!t[btn.dataset.mixerAction]);
  });
}

function syncHeaderButtons() {
  document.querySelectorAll('.mini-btn[data-action]').forEach((btn) => {
    const t = store.state.tracks[btn.dataset.track];
    if (t) btn.classList.toggle('active', !!t[btn.dataset.action]);
  });
}

function meterLoop() {
  const drawer = document.getElementById('mixerDrawer');
  if (!drawer?.classList.contains('open')) { rafId = null; return; }
  for (const name of TRACKS) {
    const fill = document.getElementById(`meter-${name}`);
    if (!fill) continue;
    const level = name === 'vocal'
      ? vocalRecorder.level()
      : analyserLevel(engine.trackAnalyser(name));
    fill.style.width = `${Math.round(Math.min(1, level) * 100)}%`;
  }
  const masterFill = document.getElementById('meter-master');
  if (masterFill) masterFill.style.width = `${Math.round(Math.min(1, analyserLevel(engine.masterAnalyser())) * 100)}%`;
  rafId = requestAnimationFrame(meterLoop);
}

export function initMixer() {
  const rowsEl = document.getElementById('mixerRows');
  const drawer = document.getElementById('mixerDrawer');
  const toggleBtn = document.getElementById('btnMixer');
  if (!rowsEl || !drawer) return { open: () => {}, close: () => {} };

  function render() {
    rowsEl.innerHTML = TRACKS.map(stripHTML).join('') + masterStripHTML();
    bindStripEvents();
  }

  function bindStripEvents() {
    rowsEl.querySelectorAll('[data-mixer-vol]').forEach((slider) => {
      slider.addEventListener('input', (e) => {
        const name = e.target.dataset.mixerVol;
        const vol = Number(e.target.value) / 100;
        store.state.tracks[name].vol = vol;
        const db = document.getElementById(`db-${name}`);
        if (db) db.textContent = dbLabel(vol);
        engine.init(); engine.syncMixer(store.state.tracks);
        // Keep the timeline header slider in sync.
        const header = document.querySelector(`input[data-vol="${name}"]`);
        if (header) header.value = vol;
        if (name === 'vocal') {
          const vv = document.getElementById('vocalVol');
          if (vv) vv.value = vol;
          store.emit('vocal', { vol });
        }
      });
    });

    rowsEl.querySelectorAll('[data-mixer-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.mixerTrack;
        const action = btn.dataset.mixerAction;
        const t = store.state.tracks[name];
        t[action] = !t[action];
        btn.classList.toggle('active', t[action]);
        engine.init(); engine.syncMixer(store.state.tracks);
        syncHeaderButtons();
        if (name === 'vocal') store.emit('vocal', { mute: t.mute });
      });
    });

    const master = document.getElementById('masterVol');
    master?.addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      engine.init(); engine.setMasterVolume(v);
      const db = document.getElementById('db-master');
      if (db) db.textContent = v <= 0.01 ? '-inf dB' : `${(20 * Math.log10(v)).toFixed(1)} dB`;
    });
  }

  function open() {
    drawer.classList.add('open');
    toggleBtn?.classList.add('active');
    engine.init(); engine.syncMixer(store.state.tracks);
    if (!rafId) meterLoop();
  }
  function close() {
    drawer.classList.remove('open');
    toggleBtn?.classList.remove('active');
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  toggleBtn?.addEventListener('click', () => {
    if (drawer.classList.contains('open')) close(); else open();
  });

  store.subscribe((event) => {
    if (event === 'project' || event === 'tracks') {
      render();
      syncConsoleButtons();
    }
  });

  render();
  return { open, close, render };
}
