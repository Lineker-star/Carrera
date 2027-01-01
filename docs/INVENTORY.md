# Feature inventory and gaps — 2026-12-31

Built by comparing `MASTER_SPEC.md` with the code, the database and the live site. Status is what was observed, not what earlier notes say. Update this file as items are finished.

**Built:** all 14 phases of the spec have working screens and database rules: accounts, Skill Passport, courses and studio, jobs and applicant tracking, assistant, payments, notifications, messages, network, gigs, entrepreneur hub, partners and admin (109 pages, 103 tables).
**Not proven:** signed-in screens have not been opened in a browser since the mobile redesign, because there is no test account or staging project.

## 1. Defects found in this scan

| #   | Defect                                                                                                 | Status                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| D1  | GitHub runs the "every 5 minutes" worker about every 6 hours, so emails and pushes arrive hours late   | Fixed: sent right after each action. Alerts created by database jobs still wait for the worker (daily at 06:10 UTC at the latest) |
| D2  | Partner sync only ran between 03:00 and 03:05 UTC: ACADEXXA last synced 23 December, One Village never | Fixed: any run can do it, plus a daily Vercel cron                                                                                |
| D3  | Moderators could only take down jobs, not posts, comments, courses or other content                    | Fixed (migration 0057)                                                                                                            |
| D4  | Users had no way to contact the team: no help page, no support address                                 | Fixed (migration 0058)                                                                                                            |
| D5  | Database tests never ran for changes pushed to `main`, and the CI job could not start                  | Fixed: job repaired, pgTAP passes, types compared by name                                                                         |
| D6  | Feature flags other than `payments_live` can be switched in admin but change nothing                   | Open                                                                                                                              |
| D7  | The `domain_events` table is written to but nothing reads it (74 rows waiting)                         | Open: remove it or add a consumer                                                                                                 |
| D8  | A verified employer can republish a job straight after moderators remove it                            | Open                                                                                                                              |
| D9  | Upload forms failed above 1 MB (CV, organisation documents, assignments, course media)                 | Fixed: direct upload to storage (migration 0062 adds the cleanup)                                                                 |

## 2. Waiting on the owner (code is ready)

| Item                                                                 | Effect while missing                                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| AI provider key in `/admin/ai` (live site reports "unconfigured")    | Assistant, CV analysis, interview coach, cover letters and smart matching do not run |
| Payment provider accounts, then `payments_live`                      | No paid courses, Plus, job packs or gig payments                                     |
| Resend domain verification, VAPID keys, Google sign-in, SMS provider | Limited email delivery, no push, no Google or phone sign-in                          |
| Turnstile, then re-enable captcha                                    | Sign-in has no bot protection                                                        |
| Staging Supabase project and a test account                          | Signed-in end-to-end tests cannot run                                                |
| Lawyer review, backups (Supabase Pro), error and analytics keys      | Launch risks                                                                         |
| Real content: 0 jobs, 0 own courses, 0 organisations today           | The product looks empty to visitors                                                  |

## 3. Missing features, in suggested order

### Next: makes the daily product work

1. ~~Edit posts, events and groups~~ (done, migration 0060); leave and delete an organisation; hand a group to another owner
2. ~~Photos in posts~~ (done, migration 0060); ~~files in messages~~ (done, migration 0061)
3. ~~Replies to comments, and mentions~~ (done, migration 0061)
4. ~~Job filters in a bottom sheet on phones; duplicate a job; export applicants to CSV~~ (done, migration 0063)
5. Change sign-in email, see and end other sessions
6. Course discussion and instructor announcements
7. Working feature flags (D6), republish check after removal (D8)

### Then: growth

8. Referral links with tracking (spec 13.4)
9. Public page for One Village providers, with city search
10. Translate a job or course on demand (spec 17; needs an AI key)
11. About, pricing and employer landing pages
12. Discount codes for courses

### Then: depth

13. Peer-graded assignments (spec 4C)
14. Downloading lessons for offline use; several video qualities (spec 13.1)
15. Uploads above 50 MB (needs Cloudflare R2)
16. Authenticator-app sign-in protection for members and finance (spec 10; staff use an emailed code)
17. Help articles used by the assistant (spec 11.1)
18. Languages: Portuguese and Arabic cover only part of the interface; sw, ha, yo, ig and wo are not started

### Engineering

19. Automated browser tests and Lighthouse in CI (spec 15 and 18); Sentry source maps
20. First-load JavaScript was about 178 KB against a 170 KB budget when last measured
21. Coverage target of 70% is not measured
22. Second scheduler for database alerts (Supabase `pg_net`, or Vercel Pro)
