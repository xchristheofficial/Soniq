// Sub-808 glide bass: triangle fundamental + sine sub, gentle pitch fall.

export const BASS_FREQS = [92.5, 92.5, 110.0, 82.41]; // F#2-ish rotation per beat

export function bassFreqForStep(step) {
  return BASS_FREQS[Math.floor(step / 4) % BASS_FREQS.length];
}

export function glide(ctx, out, freq, when = ctx.currentTime, vol = 0.8, dur = 0.32) {
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, when);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * 0.98), when + dur * 0.9);

  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, when);
  sub.frequency.exponentialRampToValueAtTime(Math.max(20, freq * 0.985), when + dur * 0.9);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(900, when);
  filter.frequency.exponentialRampToValueAtTime(220, when + dur);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.8), when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);

  const subGain = ctx.createGain();
  subGain.gain.value = 0.6;

  osc.connect(filter);
  sub.connect(subGain); subGain.connect(filter);
  filter.connect(gain); gain.connect(out);
  osc.start(when); osc.stop(when + dur + 0.05);
  sub.start(when); sub.stop(when + dur + 0.05);
}

export function playBassStep(ctx, out, step, vol = 0.8, when = ctx.currentTime) {
  glide(ctx, out, bassFreqForStep(step), when, vol);
}
