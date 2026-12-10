import { describe, expect, it } from "vitest";
import { encodeWav } from "@/lib/audio";

async function header(pcm: Float32Array) {
  const blob = encodeWav(pcm, 16000);
  const bytes = new Uint8Array(
    await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    }),
  );
  const view = new DataView(bytes.buffer);
  const text = (at: number, n: number) => String.fromCharCode(...bytes.subarray(at, at + n));
  return { bytes, view, text };
}

describe("encodeWav", () => {
  it("writes a 16-bit mono RIFF header for the given sample rate", async () => {
    const { view, text } = await header(new Float32Array(10));
    expect(text(0, 4)).toBe("RIFF");
    expect(text(8, 4)).toBe("WAVE");
    expect(text(12, 4)).toBe("fmt ");
    expect(text(36, 4)).toBe("data");
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(34, true)).toBe(16); // bits
  });

  it("sizes the file as 44 header bytes plus two bytes per sample", async () => {
    const pcm = new Float32Array(16000);
    const { bytes, view } = await header(pcm);
    expect(bytes.length).toBe(44 + pcm.length * 2);
    expect(view.getUint32(4, true)).toBe(36 + pcm.length * 2);
    expect(view.getUint32(40, true)).toBe(pcm.length * 2);
  });

  it("clips samples to the full 16-bit range", async () => {
    const { view } = await header(new Float32Array([1, -1, 2, -2, 0]));
    expect(view.getInt16(44, true)).toBe(0x7fff);
    expect(view.getInt16(46, true)).toBe(-0x8000);
    expect(view.getInt16(48, true)).toBe(0x7fff);
    expect(view.getInt16(50, true)).toBe(-0x8000);
    expect(view.getInt16(52, true)).toBe(0);
  });
});
