// @vitest-environment node
import { describe, expect, it } from "vitest";
import { renderCertificatePdf } from "@/server/pdf/certificate";

describe("certificate PDF", () => {
  it("renders one valid PDF, accents included", async () => {
    const pdf = await renderCertificatePdf({
      locale: "fr",
      type: "course_certificate",
      title: "Comptabilité générale",
      holder: "Hélène Ngo Bassong",
      issuer: "Carreraa",
      issued: "31 décembre 2026",
      expires: null,
      code: "CRR-ABCD-EFGH",
      verifyUrl: "https://carreraa.site/fr/verify/CRR-ABCD-EFGH",
      qr: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(2000);
  });
});
