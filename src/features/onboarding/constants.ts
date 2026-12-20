export const ONBOARDING_TOTAL = 6;
export const ONBOARDING_STEPS = [
  "language",
  "personas",
  "location",
  "skills",
  "goals",
  "cv",
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_PERSONAS = [
  "learner",
  "job_seeker",
  "worker",
  "mentor",
  "entrepreneur",
] as const;

export const GOALS = [
  "find_job",
  "get_clients",
  "learn_skills",
  "get_certified",
  "start_business",
  "find_mentor",
] as const;

export const MAX_ONBOARDING_SKILLS = 20;
