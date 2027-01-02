// 808 drum synthesis: kick, snare/clap burst, and hi-hats.
// All functions are context-agnostic (live ctx or OfflineAudioContext).

const noiseCache = new WeakMap();
function noiseBuffer(ctx) {
  if (noiseCache.has(ctx)) return noiseCache.get(ctx);
  const len = Math.floor(ctx.sampleRate * 1);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseCache.set(ctx, buffer);
  return buffer;
}

export function kick(ctx, out, when = ctx.currentTime, vol = 1) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(145, when);
  osc.frequency.exponentialRampToValueAtTime(38, when + 0.14);
  gain.gain.setValueAtTime(vol, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.26);
  osc.connect(gain); gain.connect(out);
  osc.start(when); osc.stop(when + 0.28);
}

export function snare(ctx, out, when = ctx.currentTime, vol = 1) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 1900; filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol * 0.7, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.16);
  src.connect(filter); filter.connect(gain); gain.connect(out);
  src.start(when, Math.random() * 0.4); src.stop(when + 0.18);
  // Body tone underneath
  const osc = ctx.createOscillator();
  osc.type = 'triangle'; osc.frequency.setValueAtTime(185, when);
  const og = ctx.createGain();
  og.gain.setValueAtTime(vol * 0.35, when);
  og.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
  osc.connect(og); og.connect(out);
  osc.start(when); osc.stop(when + 0.1);
}

export function hat(ctx, out, when = ctx.currentTime, vol = 1, { open = false, bright = false } = {}) {
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(bright ? 950 : 4200, when);
  // A second detuned square adds metallic partials.
  const osc2 = ctx.createOscillator();
  osc2.type = 'square';
  osc2.frequency.setValueAtTime(bright ? 1420 : 6100, when);
  const gain = ctx.createGain();
  const dur = open ? 0.3 : 0.06;
  gain.gain.setValueAtTime(vol * 0.22, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  osc.connect(gain); osc2.connect(gain); gain.connect(out);
  osc.start(when); osc.stop(when + dur + 0.02);
  osc2.start(when); osc2.stop(when + dur + 0.02);
}

// One 16th-note drum hit. `when` optional for lookahead/offline scheduling.
export function playDrumStep(ctx, out, step, vol = 0.85, when = ctx.currentTime) {
  if (step % 4 === 0 || step === 11) {
    kick(ctx, out, when, vol);
  } else if (step === 8) {
    snare(ctx, out, when, vol);
  } else if (step === 14) {
    hat(ctx, out, when, vol, { open: true });
  } else {
    hat(ctx, out, when, vol, { bright: step % 4 === 2 });
  }
}
