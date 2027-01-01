/** One applicant as returned by the `export_job_applicants` RPC. */
export type ExportedApplicant = {
  full_name: string | null;
  status: string;
  applied_at: string;
  city: string | null;
  headline: string | null;
  phone: string | null;
  match_score: number | null;
  rating: number | null;
  next_interview: string | null;
  has_cv: boolean;
  handle: string | null;
  cover_letter: string | null;
  answers: { id: string; question: string; answer: string }[];
};

/**
 * One CSV cell. Applicants write part of this file, so text that a spreadsheet would run as a formula
 * gets a leading apostrophe.
 */
export function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return String(v);
  const safe = /^\s*[=+\-@]/.test(v) || /^[\t\r]/.test(v) ? `'${v}` : v;
  return /[",;\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** "+237677000111" -> "(+237) 677000111": spreadsheets then keep it as text, without an apostrophe. */
export function csvPhone(phone: string | null): string | null {
  const m = phone?.match(/^\+237(\d{9})$/);
  return m ? `(+237) ${m[1]}` : phone;
}

/** 2026-12-31 09:05 in Cameroon time, which spreadsheets read as a date in both languages. */
export function csvDate(iso: string | null, withTime = false): string | null {
  if (!iso) return null;
  const s = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Douala",
    dateStyle: "short",
    ...(withTime ? { timeStyle: "short" as const } : {}),
  }).format(new Date(iso));
  return s;
}

/** Column titles, plus the words used in cells. */
export type CsvLabels = Record<
  | "name"
  | "status"
  | "applied"
  | "city"
  | "headline"
  | "phone"
  | "match"
  | "rating"
  | "interview"
  | "cv"
  | "yes"
  | "no"
  | "profile"
  | "cover",
  string
>;

/**
 * The file for Excel and Google Sheets: UTF-8 with a byte order mark so accents survive, and ";" between
 * cells in French, where "," is the decimal sign. Each screening question gets its own column.
 */
export function applicantsCsv(
  rows: ExportedApplicant[],
  o: {
    labels: CsvLabels;
    status: (s: string) => string;
    profileUrl: (handle: string) => string;
    locale: string;
  },
): string {
  const l = o.labels;
  // the same question keeps its id when its wording is corrected: the latest wording names the column
  const questions = new Map<string, string>();
  for (const r of rows)
    for (const a of r.answers) questions.set(a.id, a.question);
  const table: (string | number | null | undefined)[][] = [
    [
      l.name,
      l.status,
      l.applied,
      l.city,
      l.headline,
      l.phone,
      l.match,
      l.rating,
      l.interview,
      l.cv,
      l.profile,
      ...questions.values(),
      l.cover,
    ],
    ...rows.map((r) => [
      r.full_name,
      o.status(r.status),
      csvDate(r.applied_at),
      r.city,
      r.headline,
      csvPhone(r.phone),
      r.match_score,
      r.rating,
      csvDate(r.next_interview, true),
      r.has_cv ? l.yes : l.no,
      r.handle ? o.profileUrl(r.handle) : null,
      ...[...questions.keys()].map(
        (id) => r.answers.find((a) => a.id === id)?.answer,
      ),
      r.cover_letter,
    ]),
  ];
  const sep = o.locale === "fr" ? ";" : ",";
  return (
    "\uFEFF" +
    table.map((row) => row.map(csvCell).join(sep)).join("\r\n") +
    "\r\n"
  );
}

/** ASCII file name from a job title. */
export function csvFileName(title: string, word: string, day: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return `${[word, slug, day].filter(Boolean).join("-")}.csv`;
}
