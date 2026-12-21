// Removes everything created by scripts/seed-demo.mjs.
//
// Usage:  pnpm unseed:demo --yes     -> node --env-file=.env.local scripts/unseed-demo.mjs --yes
//         node --env-file=.env.production.local scripts/unseed-demo.mjs --yes
//
// Order: gig quotes (RESTRICT FKs) -> demo products/embedding queue -> demo auth users (cascades profiles,
// enrollments, applications, posts, events, questions, startups, mentor data, notifications, ...) ->
// orgs/courses/groups/hub resources/conversations by slug prefix `demo-` or deterministic id.
import {
  uid,
  DEMO_DOMAIN,
  CONVERSATION_KEYS,
  requireEnvAndConsent,
  listDemoUsers,
} from "./lib/demo-common.mjs";
import { COURSES } from "./lib/demo-courses.mjs";
import { TWINS } from "./lib/demo-courses-twins.mjs";

const admin = requireEnvAndConsent("unseed-demo");
const removed = {};
const must = (label, { error, count }) => {
  if (error) throw new Error(`${label}: ${error.message}`);
  removed[label] = (removed[label] ?? 0) + (count ?? 0);
};

const users = await listDemoUsers(admin);
const userIds = users.map((u) => u.id);
const courseIds = [...COURSES, ...TWINS].map((c) => uid(`course:${c.key}`));
const jobIdsRes = await admin
  .from("organizations")
  .select("id")
  .like("slug", "demo-%");
if (jobIdsRes.error) throw jobIdsRes.error;
const orgIds = jobIdsRes.data.map((o) => o.id);

// gig quotes reference listings/users with ON DELETE RESTRICT
if (userIds.length) {
  must(
    "gig_quotes",
    await admin
      .from("gig_quotes")
      .delete({ count: "exact" })
      .in("client_id", userIds),
  );
  must(
    "gig_quotes",
    await admin
      .from("gig_quotes")
      .delete({ count: "exact" })
      .in("worker_id", userIds),
  );
}

// jobs/courses of demo orgs/instructors that feed side tables without FKs
const jobs = orgIds.length
  ? ((await admin.from("jobs").select("id").in("org_id", orgIds)).data ?? [])
  : [];
const entityIds = [...courseIds, ...jobs.map((j) => j.id)];
must(
  "embedding_queue",
  await admin
    .from("embedding_queue")
    .delete({ count: "exact" })
    .in("entity_id", entityIds.length ? entityIds : [uid("none")]),
);
must(
  "products",
  await admin
    .from("products")
    .delete({ count: "exact" })
    .in(
      "code",
      courseIds.map((c) => `course:${c}`),
    ),
);

// conversations (created_by is SET NULL, so they survive user deletion)
must(
  "conversations",
  await admin
    .from("conversations")
    .delete({ count: "exact" })
    .in("id", CONVERSATION_KEYS.map(uid)),
);

// auth users: cascades to profiles and every user-owned row
for (const u of users) {
  const { error } = await admin.auth.admin.deleteUser(u.id);
  if (error) throw new Error(`deleteUser ${u.email}: ${error.message}`);
  removed["auth.users"] = (removed["auth.users"] ?? 0) + 1;
}

// rows that survive user deletion
must(
  "courses",
  await admin.from("courses").delete({ count: "exact" }).in("id", courseIds),
);
must(
  "courses (slug)",
  await admin.from("courses").delete({ count: "exact" }).like("slug", "demo-%"),
);
must(
  "organizations",
  await admin
    .from("organizations")
    .delete({ count: "exact" })
    .like("slug", "demo-%"),
);
must(
  "groups",
  await admin.from("groups").delete({ count: "exact" }).like("slug", "demo-%"),
);
must(
  "hub_resources",
  await admin
    .from("hub_resources")
    .delete({ count: "exact" })
    .like("slug", "demo-%"),
);
must(
  "startups",
  await admin
    .from("startups")
    .delete({ count: "exact" })
    .like("slug", "demo-%"),
);

console.log(`Demo data removed (${DEMO_DOMAIN} users and demo- rows):`);
for (const [t, n] of Object.entries(removed))
  console.log(`  ${t.padEnd(20)} ${n}`);
