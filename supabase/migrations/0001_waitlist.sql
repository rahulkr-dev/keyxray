-- Email sign-ups for the daily-plan waitlist (Phase 0).
-- Run in the Supabase SQL editor, or with `supabase db push`.

create table public.waitlist (
	id uuid primary key default gen_random_uuid(),
	email text not null unique
		check (email = lower(email) and char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
	-- Which prompt they signed up from: 'xray', 'read' or 'waitlist-page'.
	source text not null check (char_length(source) <= 40),
	created_at timestamptz not null default now()
);

-- The app uses the publishable (anon) key, so row-level security is the only thing
-- protecting the list. Anyone may add a row; nobody may read, change or delete rows
-- through the API. View the list in the Supabase dashboard, which bypasses RLS.
alter table public.waitlist enable row level security;

create policy "Anyone can join the waitlist"
	on public.waitlist
	for insert
	to anon
	with check (true);

revoke all on public.waitlist from anon, authenticated;
grant insert (email, source) on public.waitlist to anon;
