import { describe, expect, it } from "vitest";
import {
  applicantsCsv,
  csvCell,
  csvDate,
  csvFileName,
  csvPhone,
  type CsvLabels,
  type ExportedApplicant,
} from "@/features/jobs/applicants-csv";
import { canDuplicate, toJobCopy } from "@/features/jobs/job-defaults";
import {
  activeFilters,
  jobSchema,
  jobSearchHref,
  parseJobSearch,
} from "@/features/jobs/schemas";

const back = (href: string) => {
  const sp: Record<string, string | string[]> = {};
  const u = new URL(href, "https://x.test").searchParams;
  for (const k of new Set(u.keys())) {
    const all = u.getAll(k);
    sp[k] = all.length > 1 ? all : all[0]!;
  }
  return parseJobSearch(sp);
};

describe("job search address", () => {
  const sp = parseJobSearch({
    q: "welder",
    types: ["full_time", "internship"],
    city: "Douala",
    salary_min: "100000",
    verified_only: "1",
    sort: "salary",
    page: "3",
  });
  it("round-trips every parameter", () => {
    expect(back(jobSearchHref(sp))).toEqual(sp);
    expect(jobSearchHref(parseJobSearch({}))).toBe("/jobs");
  });
  it("lists one removable chip per filter and goes back to page 1", () => {
    const chips = activeFilters(sp);
    expect(chips.map((c) => `${c.kind}:${c.value}`)).toEqual([
      "types:full_time",
      "types:internship",
      "city:Douala",
      "salary_min:100000",
      "verified_only:1",
    ]);
    expect(back(chips[0]!.without)).toEqual({
      ...sp,
      types: ["internship"],
      page: 1,
    });
    expect(back(chips[2]!.without).city).toBeUndefined();
  });
});

describe("duplicate a job", () => {
  const source = {
    job: {
      id: "62000000-0000-4000-8000-000000000001",
      title: "Welder",
      description: "Text",
      responsibilities: "",
      requirements: "",
      type: "full_time",
      workplace: "onsite",
      region: null,
      city: "Douala",
      salary_min_minor: 100000,
      salary_max_minor: null,
      salary_period: "month",
      salary_visible: false,
      experience_level: null,
      education_level: null,
      openings: 2,
      apply_method: "platform",
      apply_url: null,
      screening_questions: [
        { id: "q1", text: "Licence?", kind: "yesno", required: true },
      ],
      status: "closed",
      expires_at: "2020-01-01T00:00:00Z",
    },
    skills: [
      {
        required: false,
        min_level: 3,
        skills: { id: "s1", slug: "weld", name: { en: "W", fr: "S" } },
      },
      { required: true, min_level: 1, skills: null },
    ],
  } as unknown as Parameters<typeof toJobCopy>[0];
  it("copies content, questions and skills into a new valid job", () => {
    const copy = toJobCopy(source);
    expect(copy.id).toBeNull();
    expect(copy.expires_days).toBe("30");
    expect(copy.skills).toEqual([
      {
        skill: { id: "s1", slug: "weld", name: { en: "W", fr: "S" } },
        required: false,
        minLevel: 3,
      },
    ]);
    const parsed = jobSchema.parse(copy);
    expect(parsed).toMatchObject({
      title: "Welder",
      salary_min_minor: 100000,
      salary_visible: false,
      openings: 2,
    });
    expect(parsed.screening_questions).toHaveLength(1);
  });
  it("is not offered for refused jobs", () => {
    expect(canDuplicate("rejected")).toBe(false);
    expect(canDuplicate("closed")).toBe(true);
  });
});

describe("applicants CSV", () => {
  it("quotes cells and disarms formulas", () => {
    expect(csvCell('a "b"; c')).toBe('"a ""b""; c"');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("  @SUM(A1)")).toBe("'  @SUM(A1)");
    expect(csvCell("-1+2")).toBe("'-1+2");
    expect(csvCell(80)).toBe("80");
    expect(csvCell(null)).toBe("");
  });
  it("writes phones and dates in a form spreadsheets keep", () => {
    expect(csvPhone("+237677000111")).toBe("(+237) 677000111");
    expect(csvPhone("+33600000000")).toBe("+33600000000");
    expect(csvDate("2026-12-31T23:30:00Z")).toBe("2027-01-01");
    expect(csvDate("2026-12-31T08:05:00Z", true)).toBe("2026-12-31 09:05");
  });
  it("gives each question a column and follows the language", () => {
    const labels = Object.fromEntries(
      "name status applied city headline phone match rating interview cv yes no profile cover"
        .split(" ")
        .map((k) => [k, k]),
    ) as CsvLabels;
    const base: ExportedApplicant = {
      full_name: "Élise",
      status: "applied",
      applied_at: "2026-12-30T10:00:00Z",
      city: "Douala",
      headline: null,
      phone: null,
      match_score: 75,
      rating: null,
      next_interview: null,
      has_cv: true,
      handle: "elise",
      cover_letter: "Line 1\nLine 2",
      answers: [{ id: "q1", question: "Licence?", answer: "Yes" }],
    };
    const opt = {
      labels,
      status: (s: string) => s.toUpperCase(),
      profileUrl: (h: string) => `https://x.test/u/${h}`,
    };
    const rows = [
      base,
      {
        ...base,
        handle: null,
        cover_letter: null,
        has_cv: false,
        answers: [{ id: "q2", question: "City?", answer: "Limbe" }],
      },
    ];
    const fr = applicantsCsv(rows, { ...opt, locale: "fr" });
    expect(fr.startsWith("\uFEFFname;status;")).toBe(true);
    expect(fr).toContain(";profile;Licence?;City?;cover\r\n");
    expect(fr).toContain(
      'Élise;APPLIED;2026-12-30;Douala;;;75;;;yes;https://x.test/u/elise;Yes;;"Line 1\nLine 2"\r\n',
    );
    expect(fr).toContain(";;;no;;;Limbe;\r\n");
    expect(applicantsCsv(rows, { ...opt, locale: "en" })).toContain(
      "Élise,APPLIED,",
    );
  });
  it("names the file after the job", () => {
    expect(csvFileName("Chef de projet – Été", "candidats", "2027-01-01")).toBe(
      "candidats-chef-de-projet-ete-2027-01-01.csv",
    );
  });
});
