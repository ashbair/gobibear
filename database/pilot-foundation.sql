-- Three-seat Clerk Organization pilot. JWT signatures/issuer are verified by Supabase's Clerk integration.
-- Clerk subject IDs are text, not auth.users UUIDs. No service-role access is used by the app.
create schema if not exists pilot_private;
revoke all on schema pilot_private from public, anon;
grant usage on schema pilot_private to authenticated;
create function pilot_private.subject() returns text language sql stable security invoker set search_path='' as $$ select nullif(auth.jwt()->>'sub','') $$;
create function pilot_private.organization() returns text language sql stable security invoker set search_path='' as $$ select coalesce(nullif(auth.jwt()->'o'->>'id',''),nullif(auth.jwt()->>'org_id','')) $$;
create function pilot_private.is_admin() returns boolean language sql stable security invoker set search_path='' as $$ select coalesce(auth.jwt()->'o'->>'rol',auth.jwt()->>'org_role','') in ('admin','org:admin') $$;
revoke all on function pilot_private.subject(),pilot_private.organization(),pilot_private.is_admin() from public, anon;
grant execute on function pilot_private.subject(),pilot_private.organization(),pilot_private.is_admin() to authenticated;

create table public.pilot_workspaces (
 id uuid primary key default gen_random_uuid(), clerk_org_id text not null unique,
 name text not null check(char_length(name) between 1 and 100),
 approved_user_ids text[] not null check(cardinality(approved_user_ids) between 1 and 3),
 created_by text not null, created_at timestamptz not null default now()
);
alter table public.pilot_workspaces enable row level security;
create policy workspace_read on public.pilot_workspaces for select to authenticated using (clerk_org_id=(select pilot_private.organization()) and (select pilot_private.subject())=any(approved_user_ids));
create policy workspace_create on public.pilot_workspaces for insert to authenticated with check (clerk_org_id=(select pilot_private.organization()) and (select pilot_private.is_admin()) and created_by=(select pilot_private.subject()) and approved_user_ids=array[(select pilot_private.subject())]);
create policy workspace_update on public.pilot_workspaces for update to authenticated using (clerk_org_id=(select pilot_private.organization()) and (select pilot_private.is_admin()) and (select pilot_private.subject())=any(approved_user_ids)) with check (clerk_org_id=(select pilot_private.organization()) and (select pilot_private.is_admin()) and (select pilot_private.subject())=any(approved_user_ids));
grant select,insert on public.pilot_workspaces to authenticated;
grant update (name,approved_user_ids) on public.pilot_workspaces to authenticated;

create function pilot_private.has_workspace(wid uuid) returns boolean language sql stable security invoker set search_path='' as $$ select exists(select 1 from public.pilot_workspaces where id=wid) $$;
revoke all on function pilot_private.has_workspace(uuid) from public, anon;
grant execute on function pilot_private.has_workspace(uuid) to authenticated;

create table public.pilot_sources (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.pilot_workspaces(id),
 source_key text not null check(source_key in ('sample_sales','sample_products','tableau','pimberly')),
 name text not null check(char_length(name) between 1 and 120),
 status text not null check(status in ('fictional','not_connected')),
 description text not null check(char_length(description)<=2000),
 reporting_period text, refreshed_at timestamptz, created_at timestamptz not null default now(),
 unique(workspace_id,source_key),
 check((source_key in ('sample_sales','sample_products') and status='fictional') or (source_key in ('tableau','pimberly') and status='not_connected'))
);
alter table public.pilot_sources enable row level security;
create policy source_read on public.pilot_sources for select to authenticated using ((select pilot_private.has_workspace(workspace_id)));
create policy source_create on public.pilot_sources for insert to authenticated with check ((select pilot_private.has_workspace(workspace_id)) and (select pilot_private.is_admin()));
grant select,insert on public.pilot_sources to authenticated;

create table public.pilot_conversations (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.pilot_workspaces(id),
 user_id text not null, title text not null check(char_length(title) between 1 and 100),
 messages jsonb not null default '[]'::jsonb check(jsonb_typeof(messages)='array' and jsonb_array_length(messages)<=16 and octet_length(messages::text)<=60000),
 revision integer not null default 0 check(revision>=0), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index pilot_conversations_owner_idx on public.pilot_conversations(workspace_id,user_id,updated_at desc);
alter table public.pilot_conversations enable row level security;
create policy conversation_read on public.pilot_conversations for select to authenticated using (user_id=(select pilot_private.subject()) and (select pilot_private.has_workspace(workspace_id)));
create policy conversation_create on public.pilot_conversations for insert to authenticated with check (user_id=(select pilot_private.subject()) and (select pilot_private.has_workspace(workspace_id)));
create policy conversation_update on public.pilot_conversations for update to authenticated using (user_id=(select pilot_private.subject()) and (select pilot_private.has_workspace(workspace_id))) with check (user_id=(select pilot_private.subject()) and (select pilot_private.has_workspace(workspace_id)));
grant select,insert on public.pilot_conversations to authenticated;
grant update (title,messages,revision,updated_at) on public.pilot_conversations to authenticated;

create table public.pilot_memory (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.pilot_workspaces(id),
 content text not null check(char_length(content) between 1 and 1500),
 source_note text not null check(char_length(source_note) between 1 and 500),
 status text not null default 'proposed' check(status in ('proposed','approved','retired')),
 proposed_by text not null, reviewed_by text, reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 check((status='proposed' and reviewed_by is null and reviewed_at is null) or (status in ('approved','retired') and reviewed_by is not null and reviewed_at is not null))
);
create index pilot_memory_workspace_idx on public.pilot_memory(workspace_id,status);
alter table public.pilot_memory enable row level security;
create policy memory_read on public.pilot_memory for select to authenticated using ((select pilot_private.has_workspace(workspace_id)));
create policy memory_propose on public.pilot_memory for insert to authenticated with check ((select pilot_private.has_workspace(workspace_id)) and proposed_by=(select pilot_private.subject()) and status='proposed' and reviewed_by is null and reviewed_at is null);
create policy memory_review on public.pilot_memory for update to authenticated using ((select pilot_private.has_workspace(workspace_id)) and (select pilot_private.is_admin())) with check ((select pilot_private.has_workspace(workspace_id)) and (select pilot_private.is_admin()) and reviewed_by=(select pilot_private.subject()) and reviewed_at is not null and status in ('approved','retired'));
grant select,insert on public.pilot_memory to authenticated;
grant update(status,reviewed_by,reviewed_at) on public.pilot_memory to authenticated;

create table public.pilot_briefings (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.pilot_workspaces(id),
 saved_by text not null, title text not null check(char_length(title) between 1 and 120),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=40000),
 created_at timestamptz not null default now()
);
create index pilot_briefings_workspace_idx on public.pilot_briefings(workspace_id,created_at desc);
alter table public.pilot_briefings enable row level security;
create policy briefing_read on public.pilot_briefings for select to authenticated using ((select pilot_private.has_workspace(workspace_id)));
create policy briefing_save on public.pilot_briefings for insert to authenticated with check ((select pilot_private.has_workspace(workspace_id)) and saved_by=(select pilot_private.subject()));
grant select,insert on public.pilot_briefings to authenticated;

-- Explicit grants only; no anonymous table access, no deletion or browser admin privileges.
revoke all on public.pilot_workspaces,public.pilot_sources,public.pilot_conversations,public.pilot_memory,public.pilot_briefings from anon;
