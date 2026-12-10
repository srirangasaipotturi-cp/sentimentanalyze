export const MAX_MEDIA_MB = 500;

export function isAudioUpload(name: string): boolean {
  return /\.mp3$/i.test(name);
}

export function mediaUploadError(file: { name: string; size: number }): string | null {
  if (!/\.(mp4|mov|avi|mp3)$/i.test(file.name)) return "Please choose an MP4, MOV, AVI or MP3 file.";
  if (file.size > MAX_MEDIA_MB * 1024 * 1024) {
    return `${isAudioUpload(file.name) ? "MP3 files" : "Videos"} must be ${MAX_MEDIA_MB} MB or smaller.`;
  }
  return null;
}