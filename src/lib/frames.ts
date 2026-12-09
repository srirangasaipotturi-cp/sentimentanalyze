/** Browser-only: sample evenly spaced frames from a video file as small JPEG data URLs. */
export async function extractFrames(file: File, count = 8, width = 320): Promise<{ dataUrl: string; timeSec: number }[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.preload = "auto"; video.src = url;
  try {
    await new Promise<void>((res, rej) => { video.onloadedmetadata = () => res(); video.onerror = () => rej(new Error("This video can't be read. Try an MP4 file.")); });
    const duration = isFinite(video.duration) ? video.duration : 0;
    if (!duration || !video.videoWidth) throw new Error("This video can't be read. Try an MP4 file.");
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = Math.round((video.videoHeight / video.videoWidth) * width);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser can't process video frames.");
    const out: { dataUrl: string; timeSec: number }[] = [];
    for (let i = 0; i < count; i++) {
      const t = (duration * (i + 0.5)) / count;
      await new Promise<void>((res) => { video.onseeked = () => res(); video.currentTime = t; });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      out.push({ dataUrl: canvas.toDataURL("image/jpeg", 0.7), timeSec: Math.round(t * 10) / 10 });
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
