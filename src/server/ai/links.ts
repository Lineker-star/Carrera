const JOB_LINK =
  /\[([^\]]*)\]\((?:https?:\/\/[^)\s]*)?\/(?:(?:en|fr)\/)?j\/([0-9a-f-]{36})\/?\)|(?:https?:\/\/[^\s)]*)?\/(?:(?:en|fr)\/)?j\/([0-9a-f-]{36})/gi;
const COURSE_LINK =
  /\[([^\]]*)\]\((?:https?:\/\/[^)\s]*)?\/(?:(?:en|fr)\/)?courses\/([a-z0-9-]+)\/?\)/gi;

/**
 * The assistant may only link to jobs and courses that tools returned in this turn.
 * Any other job or course link is replaced by its label (or removed), so the model
 * can never present an invented listing as real.
 */
export function stripUnverifiedLinks(
  text: string,
  allowed: { jobIds: Iterable<string>; courseSlugs: Iterable<string> },
): string {
  const jobs = new Set([...allowed.jobIds].map((s) => s.toLowerCase()));
  const courses = new Set([...allowed.courseSlugs].map((s) => s.toLowerCase()));
  return text
    .replace(
      JOB_LINK,
      (
        m,
        label: string | undefined,
        id1: string | undefined,
        id2: string | undefined,
      ) => {
        const id = (id1 ?? id2 ?? "").toLowerCase();
        return jobs.has(id) ? m : (label ?? "");
      },
    )
    .replace(COURSE_LINK, (m, label: string, slug: string) =>
      courses.has(slug.toLowerCase()) ? m : label,
    );
}
