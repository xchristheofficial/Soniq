// Offline rendering: schedule the whole pattern loop on an
// OfflineAudioContext (reusing the live synth functions), encode
// 16-bit PCM WAV, and download it.
import { playDrumStep } from './DrumSynth.js';
import { playBassStep } from './BassSynth.js';
import { playSynthStep } from './PolySynth.js';
import { isAudible } from './AudioEngine.js';

function encodeWavPCM16(audioBuffer) {
  const numChannels = 2;
  const sampleRate = audioBuffer.sampleRate;
  const frames = audioBuffer.length;
  const bytesPerFrame = 2 * numChannels;
  const buffer = new ArrayBuffer(44 + frames * bytesPerFrame);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + frames * bytesPerFrame, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerFrame, true);
  view.setUint16(32, bytesPerFrame, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, frames * bytesPerFrame, true);

  const channels = [audioBuffer.getChannelData(0), audioBuffer.getChannelData(1) || audioBuffer.getChannelData(0)];
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export async function renderProjectWav(state, { bars = 2 } = {}) {
  const bpm = Math.min(240, Math.max(40, state.bpm || 124));
  const stepDur = 60 / bpm / 4;
  const totalSteps = 16 * bars;
  const sampleRate = 44100;
  const duration = totalSteps * stepDur + 0.4;

  const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 12;
  master.connect(limiter); limiter.connect(ctx.destination);

  const gains = {};
  for (const name of ['drums', 'bass', 'synth']) {
    const g = ctx.createGain();
    g.gain.value = isAudible(state.tracks, name) ? state.tracks[name].vol : 0;
    g.connect(master);
    gains[name] = g;
  }

  for (let i = 0; i < totalSteps; i++) {
    const s = i % 16;
    const t = i * stepDur;
    if (state.tracks.drums.steps[s]) playDrumStep(ctx, gains.drums, s, 1, t);
    if (state.tracks.bass.steps[s]) playBassStep(ctx, gains.bass, s, 1, t);
    if (state.tracks.synth.steps[s]) {
      playSynthStep(ctx, gains.synth, s, 1, { pianoRoll: state.tracks.synth.pianoRoll, when: t });
    }
  }

  const rendered = await ctx.startRendering();
  return encodeWavPCM16(rendered);
}

export async function downloadProjectWav(state, { bars = 2 } = {}) {
  const blob = await renderProjectWav(state, { bars });
  const url = URL.createObjectURL(blob);
  const slug = (state.title || 'soniq-session').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'soniq-session';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-${state.bpm}bpm.wav`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return blob;
}
