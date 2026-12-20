-- 0029: read receipts stream through conversation_members updates (RLS-filtered by Realtime).
alter publication supabase_realtime add table public.conversation_members;
