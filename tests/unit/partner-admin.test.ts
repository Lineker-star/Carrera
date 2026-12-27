import { describe, expect, it, vi } from "vitest";
import {
  partnerCourseSchema,
  partnerJobSchema,
} from "@/features/partners/admin-schemas";
import { acadexxaSlug, attributeUrl, isPartnerUrl } from "@/lib/partners";

vi.mock("server-only", () => ({}));
vi.mock("@/server/admin/client", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/server/admin/loose", () => ({ createLooseAdminClient: () => ({}) }));

describe("partner links", () => {
  it("accepts only https links on the partner's own domain", () => {
    expect(isPartnerUrl("onevillage", "https://www.onevillage.site/p/1")).toBe(
      true,
    );
    expect(isPartnerUrl("onevillage", "http://www.onevillage.site/p/1")).toBe(
      false,
    );
    expect(
      isPartnerUrl("onevillage", "https://onevillage.site.evil.com/"),
    ).toBe(false);
    expect(
      isPartnerUrl("onevillage", "https://user:pw@www.onevillage.site/"),
    ).toBe(false);
    expect(isPartnerUrl("acadexxa", "https://www.onevillage.site/")).toBe(
      false,
    );
    expect(isPartnerUrl("acadexxa", "javascript:alert(1)")).toBe(false);
  });

  it("extracts an ACADEXXA slug from a URL or a bare slug", () => {
    expect(acadexxaSlug("excel-1-beginner")).toBe("excel-1-beginner");
    expect(
      acadexxaSlug("https://app.acadexxa.online/courses/excel-1-beginner/"),
    ).toBe("excel-1-beginner");
    expect(acadexxaSlug("https://app.acadexxa.online/other/excel")).toBeNull();
    expect(
      acadexxaSlug("https://evil.example/courses/excel-1-beginner"),
    ).toBeNull();
  });

  it("adds attribution and neutralises foreign links", () => {
    const u = new URL(
      attributeUrl("onevillage", "https://www.onevillage.site/p/1", "x"),
    );
    expect(u.searchParams.get("utm_source")).toBe("carrera");
    expect(attributeUrl("onevillage", "https://evil.example/", "x")).toBe("#");
  });
});

describe("admin partner schemas", () => {
  const job = {
    title: "Driver",
    employer: "Acme",
    city: "Douala",
    jobType: "full_time",
    url: "https://www.onevillage.site/p/abc",
  };
  it("accepts a valid job and drops empty optionals", () => {
    const r = partnerJobSchema.safeParse({ ...job, summary: "", closesOn: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.summary).toBeUndefined();
      expect(r.data.closesOn).toBeUndefined();
    }
  });
  it("rejects links outside One Village and unknown contract types", () => {
    expect(
      partnerJobSchema.safeParse({ ...job, url: "https://example.com/job" })
        .success,
    ).toBe(false);
    expect(
      partnerJobSchema.safeParse({ ...job, jobType: "pirate" }).success,
    ).toBe(false);
  });
  it("turns a course URL into a slug", () => {
    const r = partnerCourseSchema.safeParse({
      course: "https://app.acadexxa.online/courses/python-2-intermediate",
      title: "Python",
    });
    expect(r.success && r.data.course).toBe("python-2-intermediate");
    expect(
      partnerCourseSchema.safeParse({
        course: "https://x.io/a",
        title: "Python",
      }).success,
    ).toBe(false);
  });
});

describe("One Village sync parsing", () => {
  it("reads provider ids from the sitemap and ignores other origins", async () => {
    const { parseProviderSitemap } =
      await import("@/server/partners/onevillage");
    const id = "90cfcdc6-6399-42af-ad28-d708094a81d8";
    const xml = `<urlset><url><loc>https://www.onevillage.site/</loc></url>
      <url><loc>https://www.onevillage.site/p/${id}</loc></url>
      <url><loc>https://evil.example/p/${id}</loc></url></urlset>`;
    expect(parseProviderSitemap(xml)).toEqual([id]);
  });
  it("keeps verified providers only and extracts the city", async () => {
    const { parseProviderPage } = await import("@/server/partners/onevillage");
    const page = (d: string) =>
      `<meta property="og:title" content="Video Editor — Video Editor à Bertoua"><meta property="og:description" content="${d}">`;
    expect(
      parseProviderPage(page("Prestataire vérifié — Je monte des vidéos")),
    ).toEqual({
      title: "Video Editor — Video Editor à Bertoua",
      city: "Bertoua",
      summary: "Je monte des vidéos",
    });
    expect(parseProviderPage(page("Profil non vérifié"))).toBeNull();
  });
});
