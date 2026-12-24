"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { REACTIONS } from "@/features/network/reactions";
import { fail, ok, type ActionResult } from "@/lib/result";
import { authedContext, mapDbError } from "../auth/action-context";

const id = z.uuid();
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

/** Runs a network RPC as the signed-in user; the database enforces access, limits and blocks. */
async function call<T = null>(
  rpc: string,
  args: Record<string, unknown>,
  paths: string[] = ["/network"],
): Promise<ActionResult<T>> {
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc(rpc as never, args as never);
  if (error) return mapDbError(error);
  for (const p of paths) revalidatePath(p, "page");
  return ok((data ?? null) as T);
}

function invalid(): ActionResult<never> {
  return fail("invalid_input", "Invalid input");
}

export async function requestConnection(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = id.safeParse(input);
  if (!p.success) return invalid();
  return call<string>("request_connection", { p_user: p.data }, [
    "/network/people",
  ]);
}

export async function respondConnection(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z.object({ userId: id, accept: z.boolean() }).safeParse(input);
  if (!p.success) return invalid();
  return call(
    "respond_connection",
    {
      p_user: p.data.userId,
      p_accept: p.data.accept,
    },
    ["/network/people"],
  );
}

export async function removeConnection(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = id.safeParse(input);
  if (!p.success) return invalid();
  return call("remove_connection", { p_user: p.data }, ["/network/people"]);
}

export async function setFollow(input: unknown): Promise<ActionResult<null>> {
  const p = z.object({ userId: id, follow: z.boolean() }).safeParse(input);
  if (!p.success) return invalid();
  return call(
    "set_follow",
    { p_user: p.data.userId, p_follow: p.data.follow },
    ["/network/people", "/network"],
  );
}

export async function createPost(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z
    .object({ body: text(1, 3000), groupId: id.nullable().optional() })
    .safeParse(input);
  if (!p.success) return invalid();
  return call<string>("create_post", {
    p_body: p.data.body,
    p_group: p.data.groupId ?? null,
  });
}

export async function deletePost(input: unknown): Promise<ActionResult<null>> {
  const p = id.safeParse(input);
  if (!p.success) return invalid();
  return call("delete_post", { p_post: p.data });
}

export async function toggleLike(
  input: unknown,
): Promise<ActionResult<boolean>> {
  const p = id.safeParse(input);
  if (!p.success) return invalid();
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("toggle_like", {
    p_post: p.data,
  });
  if (error) return mapDbError(error);
  return ok(data === true);
}

export async function addComment(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z.object({ postId: id, body: text(1, 1500) }).safeParse(input);
  if (!p.success) return invalid();
  return call<string>(
    "add_comment",
    { p_post: p.data.postId, p_body: p.data.body },
    [`/network/posts/${p.data.postId}`],
  );
}

export async function deleteComment(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z.object({ commentId: id, postId: id }).safeParse(input);
  if (!p.success) return invalid();
  return call("delete_comment", { p_comment: p.data.commentId }, [
    `/network/posts/${p.data.postId}`,
  ]);
}

export async function createGroup(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z
    .object({ name: text(3, 80), description: z.string().trim().max(1000) })
    .safeParse(input);
  if (!p.success) return invalid();
  return call<string>(
    "create_group",
    {
      p_name: p.data.name,
      p_description: p.data.description,
    },
    ["/network/groups"],
  );
}

export async function setGroupMembership(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z.object({ groupId: id, join: z.boolean() }).safeParse(input);
  if (!p.success) return invalid();
  return call(
    "set_group_membership",
    {
      p_group: p.data.groupId,
      p_join: p.data.join,
    },
    ["/network/groups"],
  );
}

const eventSchema = z
  .object({
    title: text(3, 140),
    description: z.string().trim().max(4000),
    mode: z.enum(["online", "offline"]),
    location: z.string().trim().max(200).optional(),
    url: z.string().trim().max(500).optional(),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }).optional(),
    capacity: z.number().int().min(1).max(100000).optional(),
    groupId: id.nullable().optional(),
  })
  .refine(
    (v) =>
      v.mode === "offline" ? !!v.location : /^https:\/\//.test(v.url ?? ""),
    {
      message: "location_or_url",
    },
  );

export async function createEvent(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = eventSchema.safeParse(input);
  if (!p.success) return invalid();
  const v = p.data;
  return call<string>(
    "create_event",
    {
      p_title: v.title,
      p_description: v.description,
      p_mode: v.mode,
      p_location: v.location ?? null,
      p_url: v.url ?? null,
      p_starts: v.startsAt,
      p_ends: v.endsAt ?? null,
      p_capacity: v.capacity ?? null,
      p_group: v.groupId ?? null,
    },
    ["/network/events"],
  );
}

export async function cancelEvent(input: unknown): Promise<ActionResult<null>> {
  const p = id.safeParse(input);
  if (!p.success) return invalid();
  return call("cancel_event", { p_event: p.data }, ["/network/events"]);
}

export async function rsvpEvent(input: unknown): Promise<ActionResult<null>> {
  const p = z
    .object({ eventId: id, status: z.enum(["going", "interested", "none"]) })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "rsvp_event",
    {
      p_event: p.data.eventId,
      p_status: p.data.status,
    },
    ["/network/events"],
  );
}

export async function askQuestion(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z
    .object({ title: text(8, 160), body: z.string().trim().max(4000) })
    .safeParse(input);
  if (!p.success) return invalid();
  return call<string>(
    "ask_question",
    {
      p_title: p.data.title,
      p_body: p.data.body,
    },
    ["/network/questions"],
  );
}

export async function answerQuestion(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z.object({ questionId: id, body: text(1, 4000) }).safeParse(input);
  if (!p.success) return invalid();
  return call<string>(
    "answer_question",
    {
      p_question: p.data.questionId,
      p_body: p.data.body,
    },
    [`/network/questions/${p.data.questionId}`],
  );
}

export async function acceptAnswer(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z.object({ answerId: id, questionId: id }).safeParse(input);
  if (!p.success) return invalid();
  return call("accept_answer", { p_answer: p.data.answerId }, [
    `/network/questions/${p.data.questionId}`,
    "/network/questions",
  ]);
}

export async function deleteQnaContent(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({ kind: z.enum(["question", "answer"]), id, questionId: id })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "delete_question_content",
    { p_kind: p.data.kind, p_id: p.data.id },
    [`/network/questions/${p.data.questionId}`, "/network/questions"],
  );
}

export async function saveMentorProfile(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({
      headline: text(3, 140),
      bio: z.string().trim().max(2000),
      expertise: z.array(text(1, 40)).max(10),
      languages: z.array(z.enum(["fr", "en"])).min(1),
      active: z.boolean(),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "save_mentor_profile",
    {
      p_headline: p.data.headline,
      p_bio: p.data.bio,
      p_expertise: p.data.expertise,
      p_languages: p.data.languages,
      p_active: p.data.active,
    },
    ["/network/mentors"],
  );
}

export async function requestSession(
  input: unknown,
): Promise<ActionResult<string>> {
  const p = z
    .object({
      mentorId: id,
      startsAt: z.iso.datetime({ offset: true }),
      minutes: z.union([
        z.literal(15),
        z.literal(30),
        z.literal(45),
        z.literal(60),
      ]),
      topic: text(3, 500),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call<string>(
    "request_session",
    {
      p_mentor: p.data.mentorId,
      p_starts: p.data.startsAt,
      p_minutes: p.data.minutes,
      p_topic: p.data.topic,
    },
    ["/network/mentors"],
  );
}

export async function updateSession(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({
      sessionId: id,
      action: z.enum(["confirm", "decline", "cancel", "complete"]),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "update_session",
    {
      p_session: p.data.sessionId,
      p_action: p.data.action,
    },
    ["/network/mentors"],
  );
}

export async function reportContent(
  input: unknown,
): Promise<ActionResult<null>> {
  const p = z
    .object({
      type: z.enum(["post", "comment", "question", "answer", "startup"]),
      id,
      reason: z.enum([
        "scam",
        "discrimination",
        "spam",
        "inappropriate",
        "other",
      ]),
      details: z.string().trim().max(1000).optional(),
    })
    .safeParse(input);
  if (!p.success) return invalid();
  return call(
    "report_content",
    {
      p_type: p.data.type,
      p_id: p.data.id,
      p_reason: p.data.reason,
      p_details: p.data.details ?? null,
    },
    [],
  );
}

export async function reactToPost(
  input: unknown,
): Promise<ActionResult<string | null>> {
  const p = z
    .object({ postId: id, reaction: z.enum(REACTIONS) })
    .safeParse(input);
  if (!p.success) return invalid();
  const ctx = await authedContext();
  if (!ctx.ok) return ctx.error;
  const { data, error } = await ctx.supabase.rpc("react_post", {
    p_post: p.data.postId,
    p_reaction: p.data.reaction,
  });
  if (error) return mapDbError(error);
  return ok(typeof data === "string" ? data : null);
}
