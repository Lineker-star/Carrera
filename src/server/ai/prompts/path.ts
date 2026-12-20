export const PATH_PROMPT_VERSION = "path-v1";

export function pathNarrativePrompt(input: {
  language: "en" | "fr";
  target: string;
  have: string[];
  missing: string[];
  courses: { title: string; weeks: number }[];
}) {
  return {
    system: [
      "You are a career coach. Write a short motivating plan (max 120 words) for the learning path below.",
      `Write in ${input.language === "fr" ? "French" : "English"}.`,
      "Mention only the skills and courses listed; never add other courses or providers.",
    ].join("\n"),
    prompt: `Target: ${input.target}\nSkills the person has: ${input.have.join(", ") || "none yet"}\nSkills to build: ${input.missing.join(", ") || "none"}\nCourses (in order): ${input.courses.map((c) => `${c.title} (${c.weeks} weeks)`).join("; ") || "none available yet"}`,
  };
}
