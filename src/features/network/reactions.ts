export const REACTIONS = [
  "like",
  "celebrate",
  "insightful",
  "support",
] as const;
export type Reaction = (typeof REACTIONS)[number];
