-- ===========================================================================
-- Brandon's Nook: blog database
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It creates posts, videos, comments and reactions, and row-level security rules so:
--   • anyone can read published posts, comments and reaction counts
--   • anyone can comment on or react to a published post
--   • only admins (you) can write, edit, delete posts or moderate comments
--   • the same goes for the videos on the homepage TV
-- Run it once on a new project. If you ran an older version of this file before,
-- run only the part from "TOPICS, REPOSTS AND PICTURES" down. Everything from there
-- on is safe to run again.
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

-- ===========================================================================
-- PHONE NOTIFICATIONS
-- Safe to run again. Tells the "notify" function (supabase/functions/notify)
-- about new comments and reactions, and it tells your phone.
-- Until that function is set up, none of this does anything.
-- ===========================================================================
create extension if not exists pg_net with schema extensions;

-- One row. The function fills in url and vapid by itself the first time it runs.
create table if not exists public.notify_settings (
  id          int primary key default 1 check (id = 1),
  url         text,
  secret      text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  vapid       jsonb,                                                      -- private: signs the notifications
  kofi_token  text check (char_length(kofi_token) <= 200)
);
insert into public.notify_settings (id) values (1) on conflict (id) do nothing;
alter table public.notify_settings enable row level security;
drop policy if exists "admins manage notification settings" on public.notify_settings;
create policy "admins manage notification settings" on public.notify_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- The phones and browsers where you turned notifications on, and what each one wants.
create table if not exists public.push_devices (
  endpoint    text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 2000),
  p256dh      text not null,
  auth        text not null,
  site        text not null check (site ~ '^https?://'),                  -- where a tap on the notification goes
  comments    boolean not null default true,
  reactions   boolean not null default true,
  tips        boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table public.push_devices enable row level security;
drop policy if exists "admins manage their devices" on public.push_devices;
create policy "admins manage their devices" on public.push_devices
  for all using (public.is_admin()) with check (public.is_admin());

revoke all on public.notify_settings, public.push_devices from anon, authenticated;
grant select (id, kofi_token), update (kofi_token) on public.notify_settings to authenticated;
grant select, insert, update, delete on public.push_devices to authenticated;
grant usage on schema public to service_role;
grant select, update on public.notify_settings to service_role;
grant select, delete on public.push_devices to service_role;

-- Hands a message to the function, after the comment or reaction is safely saved.
-- A problem here never stops a visitor from commenting.
create or replace function public.notify_owner(message jsonb) returns void
  language plpgsql security definer set search_path = ''
as $$
declare s public.notify_settings;
begin
  select * into s from public.notify_settings where id = 1;
  if s.url is null then return; end if;
  perform net.http_post(url := s.url, body := message, timeout_milliseconds := 30000,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', s.secret));
exception when others then
  raise warning 'Notification not sent: %', sqlerrm;
end $$;

-- Your own comments and reactions stay quiet. So does a flood: after 5 comments in a
-- minute, a second reaction on the same post within 10 minutes, or 10 reactions across the
-- blog in that time, the rest are only saved. The lock makes simultaneous ones count each other.
create or replace function public.notify_comment() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('notify_owner'));
  if public.is_admin() or (select count(*) from public.comments where created_at > now() - interval '1 minute') > 5 then return null; end if;
  perform public.notify_owner(jsonb_build_object('kind', 'comment', 'name', new.name, 'body', new.body, 'title', p.title, 'slug', p.slug))
    from public.posts p where p.id = new.post_id;
  return null;
end $$;
create or replace function public.notify_reaction() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('notify_owner'));
  if public.is_admin() or exists (
    select 1 from public.reactions where created_at > now() - interval '10 minutes'
    having count(*) > 10 or count(*) filter (where post_id = new.post_id) > 1) then return null; end if;
  perform public.notify_owner(jsonb_build_object('kind', 'reaction', 'emoji', new.emoji, 'title', p.title, 'slug', p.slug))
    from public.posts p where p.id = new.post_id;
  return null;
end $$;
drop trigger if exists notify_comment on public.comments;
create trigger notify_comment after insert on public.comments for each row execute function public.notify_comment();
drop trigger if exists notify_reaction on public.reactions;
create trigger notify_reaction after insert on public.reactions for each row execute function public.notify_reaction();

-- The "Send a test" button: takes the same route as a real comment.
create or replace function public.notify_test() returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Only the owner can send a test.'; end if;
  perform public.notify_owner('{"kind": "test"}');
end $$;

revoke execute on function public.notify_owner(jsonb), public.notify_comment(), public.notify_reaction(), public.notify_test() from public, anon, authenticated;
grant execute on function public.notify_test() to authenticated;

-- ===========================================================================
-- VISITOR COUNTS
-- Safe to run again. One total per page per day, and nothing about who visited.
-- Only you can read them, at the writing desk.
-- ===========================================================================
create table if not exists public.visits (
  day    date not null default current_date,
  page   text not null,                         -- site, home, blog, room, post:<id> or video:<YouTube id>
  total  int  not null default 0,
  primary key (day, page)
);
alter table public.visits enable row level security;
drop policy if exists "admins read visitor counts" on public.visits;
create policy "admins read visitor counts" on public.visits
  for select using (public.is_admin());
revoke all on public.visits from anon, authenticated;
grant select on public.visits to authenticated;

-- The only way to add to a count. Names that aren't a real page, a published post or a
-- published video are ignored, so nobody can fill the table with junk. So are your own visits.
create or replace function public.count_visit(pages text[]) returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  if cardinality(pages) > 4 or public.is_admin() then return; end if;
  insert into public.visits as v (page, total)
    select distinct p, 1 from unnest(pages) p
    where p in ('site', 'home', 'blog', 'room')
      or exists (select 1 from public.posts x where x.published and p = 'post:' || x.id)
      or exists (select 1 from public.videos x where x.published and p = 'video:' || x.youtube)
    order by p                                  -- same order every time, so two visitors can't block each other
  on conflict (day, page) do update set total = v.total + 1;
end $$;

-- Totals for the last so many days, or for all time with 0. The policy above still applies.
create or replace function public.visit_totals(days int) returns table (page text, total bigint)
  language sql stable set search_path = ''
as $$
  select v.page, sum(v.total) from public.visits v
  where days = 0 or v.day > current_date - days
  group by v.page order by 2 desc, 1
$$;
revoke execute on function public.count_visit(text[]), public.visit_totals(int) from public, anon, authenticated;
grant execute on function public.count_visit(text[]) to anon, authenticated;
grant execute on function public.visit_totals(int) to authenticated;
