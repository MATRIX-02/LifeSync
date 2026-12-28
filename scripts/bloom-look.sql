-- Remembers how the app looks (design, colours, text size) with the account, so a new
-- phone or a new install doesn't ask again. Run once in the Supabase SQL editor, after
-- bloom-progress.sql. Safe to re-run; nothing that exists is changed.
alter table public.bloom_progress add column if not exists look jsonb;  -- {design, theme, accent, text}

-- Let the app see the new column straight away.
notify pgrst, 'reload schema';
