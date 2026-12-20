import { describe, expect, it } from "vitest";
import { detectDocumentKind, sanitizeFilename } from "@/lib/files";

describe("detectDocumentKind", () => {
  it("recognises PDF and DOCX by magic bytes", () => {
    expect(detectDocumentKind(new TextEncoder().encode("%PDF-1.7 ..."))).toBe(
      "pdf",
    );
    expect(
      detectDocumentKind(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14])),
    ).toBe("docx");
  });
  it("rejects everything else, whatever the extension", () => {
    expect(
      detectDocumentKind(new TextEncoder().encode("<?php echo 1;")),
    ).toBeNull();
    expect(detectDocumentKind(new Uint8Array([]))).toBeNull();
    expect(detectDocumentKind(new Uint8Array([0x4d, 0x5a]))).toBeNull(); // EXE
  });
});

describe("sanitizeFilename", () => {
  it("strips paths, accents and unsafe characters", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFilename("C:\\Users\\me\\Mon CV été.pdf")).toBe(
      "Mon_CV_ete.pdf",
    );
    expect(sanitizeFilename("...")).toBe("file");
    expect(
      sanitizeFilename("a".repeat(200) + ".pdf").length,
    ).toBeLessThanOrEqual(80);
  });
});

import { detectVerificationKind } from "@/lib/files";

describe("detectVerificationKind", () => {
  it("recognises PDF, JPEG and PNG", () => {
    expect(detectVerificationKind(new TextEncoder().encode("%PDF-1.4"))).toBe(
      "pdf",
    );
    expect(
      detectVerificationKind(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])),
    ).toBe("jpeg");
    expect(
      detectVerificationKind(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe("png");
  });
  it("rejects scripts and archives", () => {
    expect(
      detectVerificationKind(new TextEncoder().encode("<script>")),
    ).toBeNull();
    expect(
      detectVerificationKind(new Uint8Array([0x50, 0x4b, 0x03, 0x04])),
    ).toBeNull();
  });
});
