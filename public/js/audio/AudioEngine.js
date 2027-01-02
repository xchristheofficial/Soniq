// Master AudioContext, per-track gains/analysers, limiter, FX sends.
// Pure helpers in this module are reused by the offline WAV renderer.
import { createReverb, createDelay, setDrive } from './EffectsRack.js';

export const SEQ_TRACKS = ['drums', 'bass', 'synth'];

export function isAudible(tracksState, name) {
  if (name === 'vocal') return !tracksState.vocal?.mute;
  const anySolo = SEQ_TRACKS.some((t) => tracksState[t]?.solo);
  if (anySolo) return !!tracksState[name]?.solo;
  return !tracksState[name]?.mute;
}

export function analyserLevel(analyser) {
  if (!analyser) return 0;
  const data = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(data);
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const v = (data[i] - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / data.length) * 3.2);
}

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.driveNode = null;
    this.limiter = null;
    this.analyser = null;
    this.trackGains = {};
    this.trackAnalysers = {};
    this.reverb = null;
    this.delay = null;
    this.mixer = null;
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;

      this.driveNode = this.ctx.createWaveShaper();
      setDrive(this.driveNode, 0);

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -14;
      this.limiter.knee.value = 18;
      this.limiter.ratio.value = 14;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.18;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;

      this.masterGain.connect(this.driveNode);
      this.driveNode.connect(this.limiter);
      this.limiter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      for (const name of [...SEQ_TRACKS, 'vocal']) {
        const gain = this.ctx.createGain();
        const analyser = this.ctx.createAnalyser();
        analyser.fftSize = 512;
        gain.connect(analyser);
        analyser.connect(this.masterGain);
        this.trackGains[name] = gain;
        this.trackAnalysers[name] = analyser;
      }

      this.reverb = createReverb(this.ctx, this.masterGain, { mix: 0.32 });
      this.delay = createDelay(this.ctx, this.masterGain, { mix: 0.16 });
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  now() { return this.ctx ? this.ctx.currentTime : 0; }
  trackGain(name) { this.init(); return this.trackGains[name]; }
  trackAnalyser(name) { return this.trackAnalysers[name] || null; }
  masterAnalyser() { return this.analyser; }
  reverbInput() { this.init(); return this.reverb.input; }
  delayInput() { this.init(); return this.delay.input; }

  // Shared send: sources connect here to reach both reverb + delay.
  fxSend() {
    this.init();
    if (!this._fxSend) {
      const g = this.ctx.createGain();
      g.gain.value = 0.7;
      g.connect(this.reverb.input);
      g.connect(this.delay.input);
      this._fxSend = g;
    }
    return this._fxSend;
  }

  syncMixer(tracksState) {
    this.mixer = tracksState;
    if (!this.ctx) return;
    for (const name of [...SEQ_TRACKS, 'vocal']) {
      const t = tracksState[name];
      if (!t || !this.trackGains[name]) continue;
      const target = isAudible(tracksState, name) ? t.vol : 0;
      this.trackGains[name].gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
  }

  setMasterVolume(v) {
    this.init();
    this.masterGain.gain.setTargetAtTime(Math.min(1.5, Math.max(0, v)), this.ctx.currentTime, 0.03);
  }

  setDrive(amount) {
    this.init();
    setDrive(this.driveNode, amount);
  }

  setReverbMix(v) { this.init(); this.reverb.setMix(v); }
  setDelayMix(v) { this.init(); this.delay.setMix(v); }
}

export const engine = new AudioEngine();
