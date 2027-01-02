// Poly wave synth for the Neon Pluck lead + piano-roll notes (F# minor).

export const SCALE_NAMES = ['F#3', 'G#3', 'A3', 'B3', 'C#4', 'D4', 'E4', 'F#4'];
export const SCALE_FREQS = [185.0, 207.65, 220.0, 246.94, 277.18, 293.66, 329.63, 369.99];

export const DEFAULT_MELODY = [369.99, 440.0, 554.37, 493.88, 369.99, 659.25, 554.37, 440.0];

export function freqForStep(step, pianoRoll = null) {
  const picked = pianoRoll ? pianoRoll[step] : null;
  if (picked !== null && picked !== undefined) {
    return SCALE_FREQS[picked % SCALE_FREQS.length];
  }
  return DEFAULT_MELODY[step % DEFAULT_MELODY.length];
}

export function pluck(ctx, out, freq, when = ctx.currentTime, vol = 0.7, { dur = 0.24, send = null } = {}) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, when);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, when);
  filter.frequency.exponentialRampToValueAtTime(450, when + 0.2);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.0002, vol * 0.35), when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);

  osc.connect(filter); filter.connect(gain); gain.connect(out);
  if (send) {
    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.55;
    gain.connect(sendGain); sendGain.connect(send);
  }
  osc.start(when); osc.stop(when + dur + 0.05);
}

export function playSynthStep(ctx, out, step, vol = 0.7, { pianoRoll = null, send = null, when = ctx.currentTime } = {}) {
  pluck(ctx, out, freqForStep(step, pianoRoll), when, vol, { send });
}
