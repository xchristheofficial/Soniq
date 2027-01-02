// Stereo reverb (generated impulse), ping-pong style delay, and drive
// saturation for the master bus. All nodes are created on the live
// AudioContext (or an OfflineAudioContext for WAV rendering).

function impulseResponse(ctx, durationSec = 2.8, decay = 2.2) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}

// Returns { input, setMix } — connect sources to `input`, output to destination.
export function createReverb(ctx, destination, { decaySec = 2.8, mix = 0.35 } = {}) {
  const input = ctx.createGain();
  const convolver = ctx.createConvolver();
  convolver.buffer = impulseResponse(ctx, decaySec);
  const wet = ctx.createGain();
  wet.gain.value = mix;
  input.connect(convolver);
  convolver.connect(wet);
  wet.connect(destination);
  return {
    input,
    setMix(v) { wet.gain.setTargetAtTime(Math.min(1, Math.max(0, v)), ctx.currentTime, 0.05); },
    getMix() { return wet.gain.value; },
  };
}

export function createDelay(ctx, destination, { timeSec = 0.28, feedback = 0.35, mix = 0.2 } = {}) {
  const input = ctx.createGain();
  const delayL = ctx.createDelay(2);
  const delayR = ctx.createDelay(2);
  delayL.delayTime.value = timeSec;
  delayR.delayTime.value = timeSec * 1.5; // ping-pong offset
  const fb = ctx.createGain(); fb.gain.value = feedback;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 3200;
  const wet = ctx.createGain(); wet.gain.value = mix;
  // Simple stereo feedback loop (L<->R) without needing a merger node.
  input.connect(delayL);
  input.connect(delayR);
  delayL.connect(filter);
  delayR.connect(filter);
  filter.connect(fb);
  fb.connect(delayL);
  fb.connect(delayR);
  const outL = ctx.createGain(); outL.gain.value = 0.5;
  const outR = ctx.createGain(); outR.gain.value = 0.5;
  delayL.connect(outL); delayR.connect(outR);
  outL.connect(wet); outR.connect(wet);
  wet.connect(destination);
  return {
    input,
    setMix(v) { wet.gain.setTargetAtTime(Math.min(1, Math.max(0, v)), ctx.currentTime, 0.05); },
    setFeedback(v) { fb.gain.setTargetAtTime(Math.min(0.85, Math.max(0, v)), ctx.currentTime, 0.05); },
  };
}

export function driveCurve(amount = 0) {
  const n = 256;
  const curve = new Float32Array(n);
  const k = Math.max(0, Math.min(1, amount)) * 90;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = k === 0 ? x : ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export function setDrive(waveShaper, amount) {
  waveShaper.curve = driveCurve(amount);
}
