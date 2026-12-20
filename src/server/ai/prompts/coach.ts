export const COACH_PROMPT_VERSION = "coach-v1";

export function coachQuestionsPrompt(input: {
  role: string;
  jobText: string | null;
  count: number;
  language: "en" | "fr";
}) {
  return {
    system: [
      "You are an interview coach for African job seekers.",
      `Write the questions in ${input.language === "fr" ? "French" : "English"}.`,
      `Produce exactly ${input.count} interview questions for the role: mix behavioural (STAR-style) and technical/role-specific.`,
      "Questions must be realistic for the local market, short and unambiguous. No trick questions.",
    ].join("\n"),
    prompt: [
      `Role: ${input.role}`,
      input.jobText ? `Job posting:\n${input.jobText}` : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}

export function coachFeedbackPrompt(input: {
  role: string;
  question: string;
  answer: string;
  kind: string;
  language: "en" | "fr";
}) {
  return {
    system: [
      "You are an interview coach. Give honest, kind, specific feedback on one answer.",
      `Write in ${input.language === "fr" ? "French" : "English"}.`,
      "Scores are integers 0-10 for: structure (STAR for behavioural), clarity, content (relevance and depth).",
      "Give 2-4 strengths, 2-4 improvements, and one short improved example answer opening.",
    ].join("\n"),
    prompt: `Role: ${input.role}\nQuestion type: ${input.kind}\nQuestion: ${input.question}\nCandidate answer:\n${input.answer}`,
  };
}

export function coachSummaryPrompt(input: {
  role: string;
  items: { question: string; answer: string; feedback: string }[];
  language: "en" | "fr";
}) {
  return {
    system: [
      "You are an interview coach summarising a practice session.",
      `Write in ${input.language === "fr" ? "French" : "English"}.`,
      "Give an overall score 0-100, top strengths, top improvements and a short next-steps plan.",
    ].join("\n"),
    prompt: `Role: ${input.role}\n\n${input.items
      .map(
        (i, n) =>
          `Q${n + 1}: ${i.question}\nAnswer: ${i.answer}\nFeedback given: ${i.feedback}`,
      )
      .join("\n\n")}`,
  };
}
