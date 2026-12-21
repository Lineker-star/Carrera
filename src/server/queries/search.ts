import "server-only";
import { searchCourses } from "@/server/queries/academy";
import { searchJobs } from "@/server/queries/jobs";
import {
  listMentors,
  listQuestions,
  searchPeople,
} from "@/server/queries/network";

const LIMIT = 5;

/** Cross-module search: every source applies its own RLS and visibility rules. */
export async function globalSearch(q: string) {
  const query = q.trim().slice(0, 80);
  if (query.length < 2) return null;
  const [jobs, courses, people, questions, mentors] = await Promise.all([
    searchJobs({ q: query, page: 1 })
      .then((r) => r.rows.slice(0, LIMIT))
      .catch(() => []),
    searchCourses({ q: query, page: 1 })
      .then((r) => r.courses.slice(0, LIMIT))
      .catch(() => []),
    searchPeople(query).then((r) => r.slice(0, LIMIT)),
    listQuestions(query).then((r) => r.slice(0, LIMIT)),
    listMentors(query).then((r) => r.slice(0, LIMIT)),
  ]);
  return { query, jobs, courses, people, questions, mentors };
}
