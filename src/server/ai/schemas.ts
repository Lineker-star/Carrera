import { z } from "zod";

const score = z.number().int().min(0).max(100);

export const cvAnalysisSchema = z.object({
  language: z.enum(["en", "fr"]),
  headline: z.string().max(140).nullable(),
  summary: z.string().max(1200).nullable(),
  skills: z.array(z.string().min(1).max(60)).max(40),
  experiences: z
    .array(
      z.object({
        title: z.string().min(1).max(140),
        company: z.string().max(140).nullable(),
        start: z.string().max(10).nullable(),
        end: z.string().max(10).nullable(),
        description: z.string().max(1500).nullable(),
      }),
    )
    .max(15),
  education: z
    .array(
      z.object({
        school: z.string().max(160),
        degree: z.string().max(160).nullable(),
        start: z.string().max(10).nullable(),
        end: z.string().max(10).nullable(),
      }),
    )
    .max(10),
  scores: z.object({
    clarity: score,
    impact: score,
    ats: score,
    skills: score,
  }),
  feedback: z
    .array(
      z.object({
        section: z.string().max(60),
        suggestion: z.string().min(3).max(400),
      }),
    )
    .max(8),
});
export type CvAnalysis = z.infer<typeof cvAnalysisSchema>;

export const interviewQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        text: z.string().min(5).max(300),
        kind: z.enum(["behavioural", "technical"]),
      }),
    )
    .min(3)
    .max(10),
});

export const answerFeedbackSchema = z.object({
  scores: z.object({
    structure: z.number().int().min(0).max(10),
    clarity: z.number().int().min(0).max(10),
    content: z.number().int().min(0).max(10),
  }),
  strengths: z.array(z.string().max(300)).min(1).max(4),
  improvements: z.array(z.string().max(300)).min(1).max(4),
  example: z.string().max(500),
});
export type AnswerFeedback = z.infer<typeof answerFeedbackSchema>;

export const interviewSummarySchema = z.object({
  overall: score,
  strengths: z.array(z.string().max(300)).max(5),
  improvements: z.array(z.string().max(300)).max(5),
  nextSteps: z.array(z.string().max(300)).max(5),
});
export type InterviewSummary = z.infer<typeof interviewSummarySchema>;
