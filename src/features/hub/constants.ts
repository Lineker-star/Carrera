export const STAGES = ["idea", "mvp", "launched", "growing"] as const;
export const LOOKING_FOR = [
  "cofounder",
  "funding",
  "mentor",
  "customers",
] as const;
export const COMMITMENTS = ["full_time", "part_time", "weekends"] as const;
export const FUNDING_KINDS = [
  "grant",
  "competition",
  "investor",
  "loan",
  "accelerator",
] as const;
export const RESOURCE_KINDS = ["guide", "template", "tool"] as const;

/** Splits "a, b, c" into a trimmed, de-duplicated list. */
export function splitList(value: string, max = 10): string[] {
  return [
    ...new Set(
      value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ].slice(0, max);
}
