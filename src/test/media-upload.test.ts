import { describe, expect, it } from "vitest";
import { isAudioUpload, mediaUploadError } from "@/lib/media-upload";

describe("media uploads", () => {
  it("accepts MP3 files, including uppercase extensions, as audio-only", () => {
    expect(mediaUploadError({ name: "review.MP3", size: 1000 })).toBeNull();
    expect(isAudioUpload("review.MP3")).toBe(true);
    expect(isAudioUpload("review.mp4")).toBe(false);
  });
  it("keeps all existing video formats accepted", () => {
    for (const extension of ["mp4", "mov", "avi"]) {
      expect(mediaUploadError({ name: `review.${extension}`, size: 1000 })).toBeNull();
    }
  });
  it("accepts exactly 500 MB and rejects larger MP3 uploads", () => {
    expect(mediaUploadError({ name: "review.mp3", size: 500 * 1024 * 1024 })).toBeNull();
    expect(mediaUploadError({ name: "review.mp3", size: 500 * 1024 * 1024 + 1 })).toBe("MP3 files must be 500 MB or smaller.");
  });
  it("rejects unsupported formats", () => {
    expect(mediaUploadError({ name: "review.txt", size: 1000 })).toBe("Please choose an MP4, MOV, AVI or MP3 file.");
  });
});