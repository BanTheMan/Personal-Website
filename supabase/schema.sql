-- ===========================================================================
-- Brandon's Nook: blog database
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It creates posts, videos, comments and reactions, and row-level security rules so:
--   • anyone can read published posts, comments and reaction counts
--   • anyone can comment on or react to a published post
--   • only admins (you) can write, edit, delete posts or moderate comments
--   • the same goes for the videos on the homepage TV
-- Run it once on a new project. If you ran an older version of this file before,
-- run only the last part, from "TOPICS, REPOSTS AND PICTURES" down.
-- ===========================================================================

-- Who counts as an admin. You add yourself after signing up (see README).
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.admins enable row level security;
create policy "an admin can see their own row" on public.admins
  for select using (auth.uid() = user_id);

-- True when the signed-in user is in admins. "security definer" lets the
-- policies below call it without being able to read the admins table.
create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- ---------------------------------------------------------------- posts
create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  title       text not null check (char_length(title) between 1 and 140),
  note_color  text not null default 'yellow' check (note_color in ('yellow','pink','blue','green','orange')),
  body_md     text not null default '' check (char_length(body_md) <= 100000),
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.posts enable row level security;
create policy "read published posts (admins read drafts too)" on public.posts
  for select using (published or public.is_admin());
create policy "admins write posts" on public.posts
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- comments
create table public.comments (
  id          bigint generated always as identity primary key,
  post_id     uuid not null references public.posts on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  body        text not null check (char_length(btrim(body)) between 1 and 2000),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);
alter table public.comments enable row level security;
create policy "read visible comments on published posts" on public.comments
  for select using (
    public.is_admin()
    or (not hidden and exists (select 1 from public.posts p where p.id = post_id and p.published))
  );
create policy "anyone comments on a published post" on public.comments
  for insert with check (
    not hidden and exists (select 1 from public.posts p where p.id = post_id and p.published)
  );
create policy "admins hide comments" on public.comments
  for update using (public.is_admin()) with check (public.is_admin());
create policy "admins delete comments" on public.comments
  for delete using (public.is_admin());

-- A simple brake on comment floods: at most 20 new comments per post per minute.
create or replace function public.comment_brake() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.comments
      where post_id = new.post_id and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Too many comments right now. Try again in a minute.';
  end if;
  return new;
end $$;
create trigger comment_brake before insert on public.comments
  for each row execute function public.comment_brake();

-- ---------------------------------------------------------------- reactions
create table public.reactions (
  post_id     uuid not null references public.posts on delete cascade,
  emoji       text not null check (emoji in ('👍','❤️','🤯','💡','🐜')),
  client_id   text not null check (char_length(client_id) between 8 and 64),
  created_at  timestamptz not null default now(),
  primary key (post_id, emoji, client_id)      -- one of each emoji per browser
);
alter table public.reactions enable row level security;
create policy "read reactions" on public.reactions for select using (true);
create policy "anyone reacts to a published post" on public.reactions
  for insert with check (exists (select 1 from public.posts p where p.id = post_id and p.published));
create policy "admins clear reactions" on public.reactions
  for delete using (public.is_admin());

-- ===========================================================================
-- TOPICS, REPOSTS AND PICTURES (then VIDEOS and ACCESS)
-- Safe to run again on a project that already has the tables above.
-- ===========================================================================
alter table public.posts
  add column if not exists topics       text[] not null default '{}' check (cardinality(topics) <= 8),
  add column if not exists reposts      jsonb  not null default '[]' check (jsonb_typeof(reposts) = 'array'),  -- [{"site": "Medium", "url": "https://…"}]
  add column if not exists published_at timestamptz;                      -- when it first went live
update public.posts set published_at = created_at where published and published_at is null;

-- Pictures in posts: anyone can see them, only admins can add or remove them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('post-images', 'post-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
  on conflict (id) do nothing;
drop policy if exists "admins add post images" on storage.objects;
create policy "admins add post images" on storage.objects
  for insert with check (bucket_id = 'post-images' and public.is_admin());
drop policy if exists "admins delete post images" on storage.objects;
create policy "admins delete post images" on storage.objects
  for delete using (bucket_id = 'post-images' and public.is_admin());

-- ---------------------------------------------------------------- videos
-- The homepage TV. The video itself stays on YouTube; this keeps its id.
create table if not exists public.videos (
  id           uuid primary key default gen_random_uuid(),
  youtube      text not null unique check (youtube ~ '^[A-Za-z0-9_-]{11}$'),
  channel      text not null check (char_length(btrim(channel)) between 1 and 24),
  title        text not null check (char_length(title) between 1 and 140),
  about        text not null default '' check (char_length(about) <= 600),
  post_id      uuid references public.posts on delete set null,          -- the write-up, if there is one
  published    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  published_at timestamptz
);
alter table public.videos enable row level security;
drop policy if exists "read published videos (admins read drafts too)" on public.videos;
create policy "read published videos (admins read drafts too)" on public.videos
  for select using (published or public.is_admin());
drop policy if exists "admins write videos" on public.videos;
create policy "admins write videos" on public.videos
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- access
-- Supabase no longer opens new tables to websites by itself, so say which
-- actions the site may attempt. The policies above still decide who succeeds.
grant usage on schema public to anon, authenticated;
grant select on public.posts, public.videos, public.comments, public.reactions to anon, authenticated;
grant insert on public.comments, public.reactions to anon, authenticated;
grant insert, update, delete on public.posts, public.videos to authenticated;
grant update, delete on public.comments to authenticated;
grant delete on public.reactions to authenticated;
grant select on public.admins to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
