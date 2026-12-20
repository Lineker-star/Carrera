export const LETTER_PROMPT_VERSION = "letter-v1";

export function letterPrompt(input: {
  language: "en" | "fr";
  jobTitle: string;
  company: string;
  jobText: string;
  candidate: {
    headline: string | null;
    city: string | null;
    skills: string[];
    experiences: string[];
  };
}) {
  return {
    system: [
      "You write cover letters for African job seekers.",
      `Write in ${input.language === "fr" ? "French" : "English"}. 180-260 words, three short paragraphs, warm and professional.`,
      "Use ONLY facts from the candidate profile provided. Never invent experience, degrees or employers.",
      "Mention 2-3 skills that genuinely match the job. End with a polite call to action. No placeholders like [Name].",
      "Do not include contact details or a signature block; the platform adds them.",
    ].join("\n"),
    prompt: [
      `Job: ${input.jobTitle} at ${input.company}`,
      `Job description:\n${input.jobText.slice(0, 3000)}`,
      `Candidate headline: ${input.candidate.headline ?? "n/a"}`,
      `Location: ${input.candidate.city ?? "n/a"}`,
      `Skills: ${input.candidate.skills.join(", ") || "n/a"}`,
      `Experience: ${input.candidate.experiences.join("; ") || "n/a"}`,
    ].join("\n"),
  };
}
