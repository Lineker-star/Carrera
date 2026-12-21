import { describe, expect, it } from "vitest";
import { partnerUrl } from "@/lib/partners";
import { parseSitemap, parseSlug } from "@/server/partners/acadexxa";
import { externalCertSchema } from "@/features/partners/schemas";

describe("partnerUrl", () => {
  it("adds attribution and stays on the partner host", () => {
    const u = new URL(partnerUrl("acadexxa", "/courses/x", "course"));
    expect(u.origin).toBe("https://app.acadexxa.online");
    expect(u.searchParams.get("utm_source")).toBe("carrera");
    expect(u.searchParams.get("utm_campaign")).toBe("course");
  });
  it("points One Village links at its site", () => {
    expect(partnerUrl("onevillage")).toMatch(
      /^https:\/\/www\.onevillage\.site\//,
    );
  });
});

describe("ACADEXXA sync parsing", () => {
  it("extracts only course slugs from the partner origin", () => {
    const xml = `<urlset>
      <url><loc>https://app.acadexxa.online/courses/python-programming-1-foundations</loc></url>
      <url><loc>https://app.acadexxa.online/categories/tech</loc></url>
      <url><loc>https://evil.example/courses/phish-1-x</loc></url>
      <url><loc>https://app.acadexxa.online/courses/python-programming-1-foundations</loc></url>
    </urlset>`;
    expect(parseSitemap(xml)).toEqual(["python-programming-1-foundations"]);
  });
  it("derives level and domain from slugs", () => {
    const p = parseSlug("quantum-technology-5-mastery-capstone");
    expect(p.level).toBe("master");
    expect(p.domain).toBe("Quantum Technology");
    expect(parseSlug("python-programming-1-foundations").level).toBe(
      "beginner",
    );
  });
});

describe("external certificate schema", () => {
  it("normalises the code and rejects junk", () => {
    const ok = externalCertSchema.safeParse({
      provider: "acadexxa",
      code: " acadexxa-ab12-cd34 ",
      title: "Python",
      issued_on: "",
    });
    expect(ok.success && ok.data.code).toBe("ACADEXXA-AB12-CD34");
    expect(
      externalCertSchema.safeParse({
        provider: "acadexxa",
        code: "x y",
        title: "T!",
      }).success,
    ).toBe(false);
  });
});
