import "server-only";
import type { UIMessage } from "ai";
import { aiConfigured } from "../ai/provider";
import type {
  AnswerFeedback,
  CvAnalysis,
  InterviewSummary,
} from "../ai/schemas";
import { createClient } from "../supabase/server";

export async function getAiStatus() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_ai_quota");
  const q = (data as unknown as { used: number; limit: number } | null) ?? {
    used: 0,
    limit: 30,
  };
  return { configured: await aiConfigured(), used: q.used, limit: q.limit };
}

export async function listConversations(limit = 15) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_conversations")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function getConversation(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_conversations")
    .select("id, title, messages")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    title: data.title,
    messages: (data.messages ?? []) as unknown as UIMessage[],
  };
}

export async function listCvAnalyses() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("cv_analyses")
    .select("id, file_name, language, scores, applied_at, created_at")
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []).map((r) => ({
    ...r,
    scores: r.scores as unknown as CvAnalysis["scores"],
  }));
}

export async function getCvAnalysis(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("cv_analyses")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    fileName: data.file_name,
    language: data.language as "en" | "fr",
    parsed: data.parsed as unknown as Omit<CvAnalysis, "scores" | "feedback">,
    scores: data.scores as unknown as CvAnalysis["scores"],
    feedback: data.feedback as unknown as CvAnalysis["feedback"],
    appliedAt: data.applied_at,
    createdAt: data.created_at,
  };
}

export async function listInterviews() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_interviews")
    .select("id, target_role, language, status, summary, created_at")
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []).map((r) => ({
    ...r,
    summary: r.summary as unknown as InterviewSummary | null,
  }));
}

export async function getInterview(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_interviews")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    role: data.target_role,
    language: data.language as "en" | "fr",
    status: data.status as "in_progress" | "done",
    questions: data.questions as unknown as {
      text: string;
      kind: "behavioural" | "technical";
    }[],
    answers: data.answers as unknown as {
      index: number;
      answer: string;
      feedback: AnswerFeedback;
    }[],
    summary: data.summary as unknown as InterviewSummary | null,
  };
}

export type AiUsageSummary = {
  totals: {
    calls: number;
    input_tokens: number;
    output_tokens: number;
    cost_micro_usd: number;
    errors: number;
    avg_latency_ms: number;
    users: number;
  };
  by_day: {
    day: string;
    calls: number;
    cost_micro_usd: number;
    tokens: number;
  }[];
  by_feature: {
    feature: string;
    calls: number;
    cost_micro_usd: number;
    tokens: number;
  }[];
  by_model: {
    model: string;
    calls: number;
    cost_micro_usd: number;
    tokens: number;
  }[];
  month_cost_micro_usd: number;
};

export async function aiUsageSummary(
  days = 30,
): Promise<AiUsageSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ai_usage_summary", {
    p_days: days,
  });
  if (error) return null;
  return data as unknown as AiUsageSummary;
}
