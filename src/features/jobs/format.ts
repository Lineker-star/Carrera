export function formatSalary(
  j: {
    salary_min_minor: number | null;
    salary_max_minor: number | null;
    currency: string;
    salary_visible: boolean;
  },
  fmt: (n: number, currency: string) => string,
): string | null {
  if (!j.salary_visible) return null;
  const { salary_min_minor: lo, salary_max_minor: hi } = j;
  if (lo == null && hi == null) return null;
  if (lo != null && hi != null && lo !== hi)
    return `${fmt(lo, j.currency)} – ${fmt(hi, j.currency)}`;
  return fmt((hi ?? lo) as number, j.currency);
}
