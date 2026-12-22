import "server-only";
import { createAdminClient } from "../admin/client";
import { issueCredential } from "../credentials/issue";

/**
 * Runs once when an enrollment reaches 100%: issues the signed certificate (idempotent per user+course)
 * and adds the course's skills to the learner's Passport with source=course.
 * Called only after the database confirmed completion (never from client-supplied state).
 */
export async function finalizeCourseCompletion(
  userId: string,
  courseId: string,
) {
  const admin = createAdminClient();
  const { data: course } = await admin
    .from("courses")
    .select(
      "id, title, certificate_enabled, instructor_name, owner_org_id, organizations(name)",
    )
    .eq("id", courseId)
    .single();
  if (!course) return { code: null as string | null };

  const { data: skills } = await admin
    .from("course_skills")
    .select("skill_id, level_gained")
    .eq("course_id", courseId);
  for (const s of skills ?? []) {
    const { data: existing } = await admin
      .from("user_skills")
      .select("level, source")
      .eq("user_id", userId)
      .eq("skill_id", s.skill_id)
      .maybeSingle();
    if (!existing) {
      await admin.from("user_skills").insert({
        user_id: userId,
        skill_id: s.skill_id,
        level: s.level_gained,
        source: "course",
        evidence_ref: courseId,
      });
    } else if (
      existing.source === "self" ||
      existing.source === "endorsement"
    ) {
      await admin
        .from("user_skills")
        .update({
          source: "course",
          evidence_ref: courseId,
          level: Math.max(existing.level, s.level_gained),
        })
        .eq("user_id", userId)
        .eq("skill_id", s.skill_id);
    }
  }

  if (!course.certificate_enabled) return { code: null };
  const issuer =
    (course.organizations as { name: string } | null)?.name ??
    course.instructor_name ??
    "Carreraa";
  const res = await issueCredential({
    userId,
    type: "course_certificate",
    title: {
      en: `Certificate: ${course.title}`,
      fr: `Certificat : ${course.title}`,
    },
    issuerName: issuer,
    issuerOrgId: course.owner_org_id,
    sourceRef: courseId,
  });
  return { code: res.ok ? res.data.code : null };
}
