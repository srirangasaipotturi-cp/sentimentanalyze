/**
 * Browser-only: pull the audio track out of a video file and re-encode it as a
 * small 16 kHz mono WAV, so speech can be transcribed without uploading the
 * whole video. Returns null when the browser can't decode the file's audio.
 */

const TARGET_RATE = 16000;
/** Speech services cap the file they accept, so keep the clip well under it. */
export const MAX_CLIP_SECONDS = 600;
const BYTES_PER_SECOND = TARGET_RATE * 2; // 16-bit mono
const MAX_CLIP_BYTES = 24 * 1024 * 1024;
const MAX_CLIP_BY_BYTES = Math.floor(MAX_CLIP_BYTES / BYTES_PER_SECOND);

export interface AudioClip {
  blob: Blob;
  seconds: number;
  /** True when the clip was cut short because the recording was longer. */
  trimmed: boolean;
}

async function openContext(): Promise<AudioContext> {
  try {
    return new AudioContext({ sampleRate: TARGET_RATE });
  } catch {
    return new AudioContext();
  }
}

/** Indexed reads are `number | undefined` under strict checking; a hole reads as silence. */
function sample(data: Float32Array, i: number): number {
  return data[i] ?? 0;
}

/** Mix every channel to mono and resample to TARGET_RATE with linear interpolation. */
function toMonoPcm(buffer: AudioBuffer, seconds: number): Float32Array {
  const frames = Math.max(1, Math.floor(seconds * TARGET_RATE));
  const out = new Float32Array(frames);
  const step = buffer.sampleRate / TARGET_RATE;
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) {
    const pos = i * step;
    const i0 = Math.min(Math.floor(pos), data.length - 1);
    const i1 = Math.min(i0 + 1, data.length - 1);
    const frac = pos - i0;
    out[i] = sample(data, i0) * (1 - frac) + sample(data, i1) * frac;
  }
  for (let c = 1; c < buffer.numberOfChannels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < frames; i++) {
      const pos = i * step;
      const i0 = Math.min(Math.floor(pos), ch.length - 1);
      const i1 = Math.min(i0 + 1, ch.length - 1);
      const frac = pos - i0;
      out[i] = sample(out, i) + (sample(ch, i0) * (1 - frac) + sample(ch, i1) * frac) / buffer.numberOfChannels;
    }
  }
  return out;
}

/** Wrap mono PCM samples in a RIFF/WAVE header (16-bit, little-endian). */
export function encodeWav(pcm: Float32Array, sampleRate: number): Blob {
  const bytes = new Uint8Array(44 + pcm.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, sample(pcm, i)));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([bytes], { type: "audio/wav" });
}

export async function extractAudio(file: File, maxSeconds = MAX_CLIP_SECONDS): Promise<AudioClip | null> {
  let ctx: AudioContext | null = null;
  try {
    ctx = await openContext();
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    const limit = Math.min(maxSeconds, MAX_CLIP_BY_BYTES);
    const seconds = Math.min(decoded.duration, limit);
    const clip = encodeWav(toMonoPcm(decoded, seconds), TARGET_RATE);
    return { blob: clip, seconds, trimmed: decoded.duration > seconds + 0.5 };
  } catch {
    return null;
  } finally {
    void ctx?.close();
  }
}
