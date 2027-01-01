import type { getJobForEdit } from "@/server/queries/jobs";
import type { JobFormInitial } from "./job-form";
import type { ScreeningQuestion } from "./schemas";

export const EMPTY_JOB: JobFormInitial = {
  id: null,
  title: "",
  description: "",
  responsibilities: "",
  requirements: "",
  type: "full_time",
  workplace: "onsite",
  region: "",
  city: "",
  salary_min_minor: "",
  salary_max_minor: "",
  salary_period: "month",
  salary_visible: true,
  experience_level: "",
  education_level: "",
  openings: "1",
  apply_method: "platform",
  apply_url: "",
  screening_questions: [],
  expires_days: "30",
  skills: [],
};

type StoredJob = NonNullable<Awaited<ReturnType<typeof getJobForEdit>>>;

/** A stored job as form values. */
export function toJobForm({ job, skills }: StoredJob): JobFormInitial {
  return {
    id: job.id,
    title: job.title,
    description: job.description,
    responsibilities: job.responsibilities,
    requirements: job.requirements,
    type: job.type,
    workplace: job.workplace,
    region: job.region ?? "",
    city: job.city ?? "",
    salary_min_minor: job.salary_min_minor?.toString() ?? "",
    salary_max_minor: job.salary_max_minor?.toString() ?? "",
    salary_period: job.salary_period,
    salary_visible: job.salary_visible,
    experience_level: job.experience_level ?? "",
    education_level: job.education_level ?? "",
    openings: String(job.openings),
    apply_method: job.apply_method as JobFormInitial["apply_method"],
    apply_url: job.apply_url ?? "",
    screening_questions:
      job.screening_questions as unknown as ScreeningQuestion[],
    expires_days: "30",
    skills: skills
      .filter((s) => s.skills)
      .map((s) => ({
        skill: s.skills as unknown as JobFormInitial["skills"][number]["skill"],
        required: s.required,
        minLevel: s.min_level,
      })),
  };
}

/** A new, unsaved job with the content of an existing one. */
export function toJobCopy(source: StoredJob): JobFormInitial {
  return { ...toJobForm(source), id: null };
}

/**
 * A refused job is edited and sent again, never copied: a copy would lose the moderator's notes.
 */
export function canDuplicate(status: string): boolean {
  return status !== "rejected";
}
