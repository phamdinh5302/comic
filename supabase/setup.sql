begin;
create table if not exists public.comic_admins (
 user_id uuid primary key references auth.users on delete cascade
);
create table if not exists public.comic_edits (
 book text primary key check(book ~ '^[a-z0-9-]{1,100}$'),
 content jsonb not null check(jsonb_typeof(content)='object')
);
create table if not exists public.comic_positions (
 user_id uuid references auth.users on delete cascade default auth.uid(),
 book text not null, position jsonb not null, changed bigint not null,
 primary key(user_id,book)
);
create table if not exists public.comic_votes (
 user_id uuid references auth.users on delete cascade default auth.uid(),
 book text not null, liked boolean default false, stars integer check(stars between 1 and 5),
 primary key(user_id,book)
);
create table if not exists public.comic_comments (
 id bigint generated always as identity primary key, book text not null,
 user_id uuid not null references auth.users on delete cascade default auth.uid(),
 nickname text not null check(length(nickname) between 1 and 80),
 body text not null check(length(trim(body)) between 1 and 1000),
 created timestamptz default now() not null
);
create index if not exists comic_comments_book on public.comic_comments(book,created desc);
create table if not exists public.comic_views (
 book text primary key check(book ~ '^[a-z0-9-]{1,100}$'), hits bigint not null default 0
);
alter table public.comic_admins enable row level security;
alter table public.comic_edits enable row level security;
alter table public.comic_positions enable row level security;
alter table public.comic_votes enable row level security;
alter table public.comic_comments enable row level security;
alter table public.comic_views enable row level security;
revoke all on public.comic_admins,public.comic_edits,public.comic_positions,public.comic_votes,public.comic_comments,public.comic_views from public,anon,authenticated;
grant select on public.comic_admins to authenticated;
grant select on public.comic_edits,public.comic_comments to anon,authenticated;
grant insert,update,delete on public.comic_edits to authenticated;
grant select,insert,update on public.comic_positions,public.comic_votes to authenticated;
grant insert(book,nickname,body),delete on public.comic_comments to authenticated;
drop policy if exists self on public.comic_admins;
create policy self on public.comic_admins for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists browse on public.comic_edits;
create policy browse on public.comic_edits for select using(true);
drop policy if exists manage on public.comic_edits;
create policy manage on public.comic_edits to authenticated using(exists(select 1 from public.comic_admins where user_id=(select auth.uid()))) with check(exists(select 1 from public.comic_admins where user_id=(select auth.uid())));
drop policy if exists own on public.comic_positions;
create policy own on public.comic_positions to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists own on public.comic_votes;
create policy own on public.comic_votes to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists browse on public.comic_comments;
create policy browse on public.comic_comments for select using(true);
drop policy if exists post on public.comic_comments;
create policy post on public.comic_comments for insert to authenticated with check(user_id=(select auth.uid()));
drop policy if exists moderate on public.comic_comments;
create policy moderate on public.comic_comments for delete to authenticated using(user_id=(select auth.uid()) or exists(select 1 from public.comic_admins where user_id=(select auth.uid())));
create or replace function public.comic_hit(target text) returns void language sql security definer set search_path='' as $$
 insert into public.comic_views(book,hits) values(target,1)
 on conflict(book) do update set hits=public.comic_views.hits+1;
$$;
create or replace function public.comic_totals() returns table(book text,views bigint,likes bigint,rating numeric,votes bigint)
language sql stable security definer set search_path='' as $$
 select coalesce(v.book,r.book),coalesce(v.hits,0),coalesce(r.likes,0),r.rating,coalesce(r.votes,0)
 from public.comic_views v full join (
 select t.book,count(*) filter(where t.liked) likes,round(avg(t.stars),1) rating,count(t.stars) votes
 from public.comic_votes t group by t.book) r on r.book=v.book;
$$;
revoke all on function public.comic_hit(text),public.comic_totals() from public;
grant execute on function public.comic_hit(text),public.comic_totals() to anon,authenticated;

-- Initial administrators must sign in with the verified Google identity
-- registered by the project owner in the private invite list.
create schema if not exists comic_private;
revoke all on schema comic_private from public, anon, authenticated;
create table if not exists comic_private.admin_invites (
 email text primary key check (email=lower(trim(email)))
);
alter table comic_private.admin_invites enable row level security;
revoke all on comic_private.admin_invites from public, anon, authenticated;
create or replace function public.comic_claim_admin()
returns boolean language plpgsql security definer set search_path='' as $$
declare
  current_user_id uuid := auth.uid();
  allowed_email text;
begin
  if current_user_id is null then return false; end if;
  delete from comic_private.admin_invites a
  where a.email=(
    select lower(u.email)
    from auth.users u join auth.identities i on i.user_id=u.id
    where u.id=current_user_id and u.email_confirmed_at is not null
      and i.provider='google'
      and lower(i.identity_data->>'email')=lower(u.email)
      and i.identity_data->>'email_verified'='true'
    limit 1
  ) returning email into allowed_email;
  if allowed_email is not null then
    insert into public.comic_admins(user_id) values(current_user_id) on conflict do nothing;
  end if;
  return exists(select from public.comic_admins where user_id=current_user_id);
end $$;
revoke all on function public.comic_claim_admin() from public,anon;
grant execute on function public.comic_claim_admin() to authenticated;

-- A delayed update from another device must not overwrite a newer bookmark.
create or replace function comic_private.keep_latest()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.changed > new.changed then return null; end if;
  return new;
end $$;
drop trigger if exists keep_latest on public.comic_positions;
create trigger keep_latest before update on public.comic_positions
for each row execute function comic_private.keep_latest();
create index if not exists comic_comments_user on public.comic_comments(user_id);
create index if not exists comic_votes_book on public.comic_votes(book);
commit;
