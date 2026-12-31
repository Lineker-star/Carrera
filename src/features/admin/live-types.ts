/** Content types the moderation console lists and can take down. */
export const LIVE_TYPES = [
  "job",
  "course",
  "post",
  "question",
  "event",
  "gig",
  "startup",
] as const;
export type LiveType = (typeof LIVE_TYPES)[number];
