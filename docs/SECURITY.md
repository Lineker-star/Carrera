# Security

Baseline policies. Expanded in Phase 9. Aim: OWASP ASVS L2.

## Rules

- RLS is the source of truth for authorization; server code adds checks, never replaces them.
- Service-role key only in `src/server/admin/**`, Edge Functions and webhooks. Never in browser code.
- Secrets only in Vercel/Supabase/GitHub environments; `.env*` is git-ignored (except `.env.example`). Env is validated by `src/lib/env.ts`.
- Server-only modules import `server-only`.
- Jobs may never charge applicants.

## Reporting a vulnerability

Email the owner (Mega J Technologies) privately; do not open a public issue.

## Breach procedure (draft)

1. Contain (rotate keys, disable affected function). 2. Assess scope via `audit_logs`. 3. Notify affected users and the authority as required by Cameroon's personal-data law / GDPR-NDPR principles. 4. Post-mortem in this folder.
