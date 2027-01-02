// Piano roll drawer/modal: 16 steps x F# minor scale for the synth track.
import { store } from '../core/store.js';
import { engine } from '../audio/AudioEngine.js';
import { SCALE_NAMES, SCALE_FREQS, pluck } from '../audio/PolySynth.js';
import { showToast } from '../core/api.js';

let collabRef = null;

function render() {
  const grid = document.getElementById('pianoGrid');
  if (!grid) return;
  const roll = store.state.tracks.synth.pianoRoll;
  const head = document.createElement('div');
  head.className = 'pr-steps-head';
  head.innerHTML = '<span></span>' + Array.from({ length: 16 }, (_, i) => `<span>${i + 1}</span>`).join('');
  grid.innerHTML = '';
  grid.appendChild(head);

  for (let pitch = SCALE_FREQS.length - 1; pitch >= 0; pitch--) {
    const row = document.createElement('div');
    row.className = 'pr-row' + (pitch === 0 ? ' root' : '');
    const label = document.createElement('div');
    label.className = 'pr-label';
    label.textContent = SCALE_NAMES[pitch];
    row.appendChild(label);
    for (let step = 0; step < 16; step++) {
      const cell = document.createElement('div');
      cell.className = 'pr-cell'
        + (roll[step] === pitch ? ' active' : '')
        + (step % 4 === 0 ? ' beat' : '');
      cell.dataset.step = String(step);
      cell.dataset.pitch = String(pitch);
      cell.addEventListener('click', () => toggleCell(step, pitch));
      row.appendChild(cell);
    }
    grid.appendChild(row);
  }
}

function toggleCell(step, pitch) {
  const roll = store.state.tracks.synth.pianoRoll;
  const turningOn = roll[step] !== pitch;
  roll[step] = turningOn ? pitch : null;
  render();
  store.emit('tracks'); // refresh pad note dots
  if (turningOn) {
    engine.init();
    engine.syncMixer(store.state.tracks);
    pluck(engine.ctx, engine.trackGain('synth'), SCALE_FREQS[pitch], engine.now(), 1, { send: engine.fxSend() });
    collabRef?.send({
      type: 'pattern',
      tracks: Object.values(store.state.tracks).map((t) => ({ type: t.type, steps: t.steps, pianoRoll: t.pianoRoll })),
    });
  }
}

export function initPianoRoll({ collab = null } = {}) {
  collabRef = collab;
  const modal = document.getElementById('pianoModal');
  const openBtn = document.getElementById('btnPianoRoll');
  const closeBtn = document.getElementById('pianoClose');
  const clearBtn = document.getElementById('pianoClear');

  const open = () => { render(); modal?.classList.add('open'); };
  const close = () => modal?.classList.remove('open');

  openBtn?.addEventListener('click', open);
  closeBtn?.addEventListener('click', close);
  modal?.addEventListener('click', (e) => { if (e.target === modal) close(); });
  clearBtn?.addEventListener('click', () => {
    store.state.tracks.synth.pianoRoll.fill(null);
    render();
    store.emit('tracks');
    collabRef?.send({
      type: 'pattern',
      tracks: Object.values(store.state.tracks).map((t) => ({ type: t.type, steps: t.steps, pianoRoll: t.pianoRoll })),
    });
    showToast('Piano roll cleared — synth uses the default melody again.');
  });

  store.subscribe((event) => {
    if ((event === 'project' || event === 'tracks') && modal?.classList.contains('open')) render();
  });

  return { open, close, render };
}
