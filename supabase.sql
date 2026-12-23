-- TAY_ROWDY Anonymous: in Supabase SQL Editor ausführen.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;

drop policy if exists "Public can read messages" on public.messages;
create policy "Public can read messages"
on public.messages for select
to anon, authenticated
using (true);

drop policy if exists "Anyone can send messages" on public.messages;
create policy "Anyone can send messages"
on public.messages for insert
to anon, authenticated
with check (char_length(trim(message)) between 1 and 500);

drop policy if exists "Admins can delete messages" on public.messages;
create policy "Admins can delete messages"
on public.messages for delete
to authenticated
using (auth.uid() is not null);

grant select, insert on public.messages to anon, authenticated;
grant delete on public.messages to authenticated;