import "server-only";
import { mentionedHandles } from "@/lib/mentions";
import type { PostPhoto } from "@/lib/post-media";
import { createClient } from "../supabase/server";

export type Person = {
  id: string;
  name: string | null;
  handle: string | null;
  headline: string | null;
};

export type FeedPost = {
  id: string;
  body: string;
  created_at: string;
  author_id: string;
  author: Person;
  group_id: string | null;
  group_name: string | null;
  group_slug: string | null;
  likes: number;
  comments: number;
  liked: boolean;
  edited_at?: string | null;
  photos?: PostPhoto[];
  /** Handles mentioned in the texts that open a public profile. */
  handles?: string[];
  reactions?: Record<string, number>;
  mine?: string | null;
};

/** `removed`: only a shell is returned, because replies below it are still visible. */
export type PostComment = {
  id: string;
  parent_id?: string | null;
  created_at: string;
  body?: string;
  author_id?: string;
  author?: Person;
  removed?: boolean;
};

export type PostDetail = Omit<FeedPost, "comments"> & {
  comment_list: PostComment[];
};

export type PersonResult = Person & {
  relation: "none" | "connected" | "sent" | "received";
  following: boolean;
};

export type MyNetwork = {
  connections: Person[];
  incoming: Person[];
  outgoing: Person[];
  following: Person[];
};

export type NetworkGroup = {
  id: string;
  slug: string;
  name: string;
  description: string;
  members: number;
  joined: boolean;
  owned?: boolean;
};

export type NetworkEvent = {
  id: string;
  title: string;
  description: string;
  mode: "online" | "offline";
  location: string | null;
  url: string | null;
  starts_at: string;
  ends_at: string | null;
  capacity: number | null;
  host_id: string;
  host: Person;
  group_name: string | null;
  going: number;
  edited_at?: string | null;
  my_status: "going" | "interested" | null;
};

export type QuestionRow = {
  id: string;
  title: string;
  created_at: string;
  author: Person;
  answers: number;
  solved: boolean;
};

export type QuestionDetail = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  author_id: string;
  author: Person;
  accepted_answer_id: string | null;
  answer_list: {
    id: string;
    body: string;
    created_at: string;
    author_id: string;
    author: Person;
    accepted: boolean;
  }[];
};

export type Mentor = {
  id: string;
  name: string | null;
  headline: string;
  bio: string;
  expertise: string[];
  languages: string[];
};

export type MentorProfile = {
  user_id: string;
  headline: string;
  bio: string;
  expertise: string[];
  languages: string[];
  active: boolean;
};

export type MentorSession = {
  id: string;
  starts_at: string;
  minutes: number;
  topic: string;
  status: "requested" | "confirmed" | "declined" | "cancelled" | "completed";
  mentor_id: string;
  mentee_id: string;
  i_am_mentor: boolean;
  other: Person;
};

async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) return null;
  return (data ?? null) as T | null;
}

async function withReactions<T extends { id: string }>(
  posts: T[],
): Promise<
  (T & { reactions?: Record<string, number>; mine?: string | null })[]
> {
  if (posts.length === 0) return posts;
  const rows = await rpc<
    { post_id: string; counts: Record<string, number>; mine: string | null }[]
  >("post_reactions", { p_posts: posts.map((p) => p.id) });
  const by = new Map((rows ?? []).map((r) => [r.post_id, r]));
  return posts.map((p) => ({
    ...p,
    reactions: by.get(p.id)?.counts ?? {},
    mine: by.get(p.id)?.mine ?? null,
  }));
}

/** Adds the mentioned handles that may become links. One query for the whole page. */
async function withHandles<T extends { body: string }>(
  posts: T[],
  extra: string[] = [],
): Promise<(T & { handles: string[] })[]> {
  const all = [
    ...new Set(
      [...posts.map((p) => p.body), ...extra].flatMap(mentionedHandles),
    ),
  ];
  const handles = all.length
    ? ((await rpc<string[]>("linkable_handles", { p_handles: all })) ?? [])
    : [];
  return posts.map((p) => ({ ...p, handles }));
}

export async function getFeed(
  scope: "all" | "following" | "group",
  groupId?: string,
): Promise<FeedPost[]> {
  const posts =
    (await rpc<FeedPost[]>("get_feed", {
      p_scope: scope,
      p_group: groupId ?? null,
      p_before: null,
    })) ?? [];
  return withHandles(await withReactions(posts));
}

export async function getPost(id: string) {
  const post = await rpc<PostDetail>("get_post", { p_post: id });
  if (!post) return post;
  const texts = post.comment_list.map((c) => c.body ?? "");
  return (await withHandles(await withReactions([post]), texts))[0] ?? post;
}

export async function searchPeople(q: string): Promise<PersonResult[]> {
  return (await rpc<PersonResult[]>("search_people", { p_q: q || null })) ?? [];
}

export type Suggestion = Person & { mutual: number; shared_skills: number };

export async function getPeopleYouMayKnow(limit = 8): Promise<Suggestion[]> {
  return (
    (await rpc<Suggestion[]>("people_you_may_know", { p_limit: limit })) ?? []
  );
}

export async function getMyNetwork(): Promise<MyNetwork> {
  return (
    (await rpc<MyNetwork>("my_network")) ?? {
      connections: [],
      incoming: [],
      outgoing: [],
      following: [],
    }
  );
}

export async function listGroups(): Promise<NetworkGroup[]> {
  return (await rpc<NetworkGroup[]>("list_groups")) ?? [];
}

export async function listEvents(past = false): Promise<NetworkEvent[]> {
  return (await rpc<NetworkEvent[]>("list_events", { p_past: past })) ?? [];
}

export async function listQuestions(q = ""): Promise<QuestionRow[]> {
  return (await rpc<QuestionRow[]>("list_questions", { p_q: q || null })) ?? [];
}

export const getQuestion = (id: string) =>
  rpc<QuestionDetail>("get_question", { p_id: id });

export async function listMentors(q = ""): Promise<Mentor[]> {
  return (await rpc<Mentor[]>("list_mentors", { p_q: q || null })) ?? [];
}

export const getMyMentorProfile = () => rpc<MentorProfile>("my_mentor_profile");

export async function getMySessions(): Promise<MentorSession[]> {
  return (await rpc<MentorSession[]>("my_sessions")) ?? [];
}
