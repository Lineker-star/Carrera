import { describe, expect, it } from "vitest";
import { isUploadPath, UPLOADS } from "@/lib/uploads";

const enc = (s: string) => new TextEncoder().encode(s);
const id = "11111111-1111-4111-8111-111111111111";

describe("isUploadPath", () => {
  it("accepts only files directly inside the expected folder", () => {
    expect(isUploadPath(`u1/${id}-CV.pdf`, "u1")).toBe(true);
    expect(isUploadPath(`u1/tmp/${id}-CV.pdf`, "u1/tmp")).toBe(true);
    expect(isUploadPath(`u1/tmp/${id}-CV.pdf`, "u1")).toBe(false);
    expect(isUploadPath(`u2/${id}-CV.pdf`, "u1")).toBe(false);
    expect(isUploadPath(`u1/../u2/${id}-CV.pdf`, "u1")).toBe(false);
    expect(isUploadPath(`u1/${id}-../x.pdf`, "u1")).toBe(false);
    expect(isUploadPath("u1/CV.pdf", "u1")).toBe(false);
  });
});

describe("UPLOADS", () => {
  const mp4 = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69]);
  const webp = enc("RIFF1234WEBPVP8 ");
  it("recognises types by content", () => {
    expect(UPLOADS.cv.detect(enc("%PDF-1.7"))).toBe("application/pdf");
    expect(UPLOADS.lesson.detect(mp4)).toBe("video/mp4");
    expect(UPLOADS.submission.detect(new Uint8Array([0xff, 0xd8, 0xff]))).toBe(
      "image/jpeg",
    );
  });
  it("refuses types a form does not accept", () => {
    for (const spec of Object.values(UPLOADS)) {
      expect(spec.detect(enc("<html><script>"))).toBeNull();
      expect(spec.detect(new Uint8Array())).toBeNull();
    }
    expect(UPLOADS.cv.detect(mp4)).toBeNull();
    expect(UPLOADS.verification.detect(webp)).toBeNull();
    expect(UPLOADS.submission.detect(webp)).toBeNull();
  });
});
