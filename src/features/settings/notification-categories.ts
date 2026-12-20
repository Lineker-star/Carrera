export const CATEGORIES = [
  "applications",
  "interviews",
  "alerts",
  "jobs",
  "payments",
  "messages",
  "account",
] as const;
export type NotificationCategory = (typeof CATEGORIES)[number];
