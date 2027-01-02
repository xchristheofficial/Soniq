// MediaRecorder mic capture with input monitoring (level metering)
// and waveform drawing helpers. Also re-used by the mixer for the
// vocal channel meter while recording.
import { engine, analyserLevel } from './AudioEngine.js';

export function drawLevelBars(canvas, values, { colorA = '#ff2a85', colorB = '#9d4edd' } = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  const bars = Math.max(1, values.length);
  const barWidth = width / bars;
  values.forEach((v, i) => {
    const h = Math.max(2, Math.min(1, v) * height * 0.92 * (0.35 + 0.65 * Math.sin((i / bars) * Math.PI)));
    const x = i * barWidth;
    const y = (height - h) / 2;
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(x + 1, y, Math.max(1, barWidth - 2), h);
  });
}

export function drawPlaceholderWaveform(canvas) {
  const bars = 120;
  const values = Array.from({ length: bars }, (_, i) =>
    Math.abs(Math.sin((i / bars) * Math.PI)) * (0.45 + 0.4 * Math.sin(i * 0.35 + 1.3) * Math.sin(i * 0.07)));
  drawLevelBars(canvas, values);
}

class VocalRecorder {
  constructor() {
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
    this.analyser = null;
    this.levelHistory = [];
    this.recording = false;
  }

  get mimeType() {
    return (this.recorder && this.recorder.mimeType) || 'audio/webm';
  }

  async start() {
    if (this.recording) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone recording is not supported in this browser/context.');
    }
    engine.init();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = engine.ctx.createMediaStreamSource(this.stream);
    this.analyser = engine.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    source.connect(this.analyser); // monitor only — not routed to destination (no feedback)

    this.recorder = new MediaRecorder(this.stream);
    this.chunks = [];
    this.levelHistory = [];
    this.recorder.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    this.recorder.start();
    this.recording = true;
  }

  // Push one level sample (call from a UI interval while recording).
  sampleLevel() {
    const level = analyserLevel(this.analyser);
    this.levelHistory.push(level);
    if (this.levelHistory.length > 140) this.levelHistory.shift();
    return level;
  }

  level() {
    return this.recording ? analyserLevel(this.analyser) : 0;
  }

  stop() {
    return new Promise((resolve, reject) => {
      if (!this.recorder || !this.recording) { reject(new Error('Not recording')); return; }
      this.recorder.onstop = () => {
        if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
        this.stream = null;
        this.recording = false;
        const blob = new Blob(this.chunks, { type: this.mimeType });
        resolve({ blob, url: URL.createObjectURL(blob) });
      };
      this.recorder.stop();
    });
  }

  cancel() {
    if (this.recorder && this.recording) {
      this.recorder.onstop = null;
      try { this.recorder.stop(); } catch { /* already stopped */ }
    }
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recording = false;
  }
}

export const vocalRecorder = new VocalRecorder();
