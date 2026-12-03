-- Independent of project default grants, narrow the authenticated role explicitly.
revoke all on public.pilot_workspaces,public.pilot_sources,public.pilot_conversations,public.pilot_memory,public.pilot_briefings from authenticated;
grant select,insert on public.pilot_workspaces,public.pilot_sources,public.pilot_conversations,public.pilot_memory,public.pilot_briefings to authenticated;
grant update(name,approved_user_ids) on public.pilot_workspaces to authenticated;
grant update(title,messages,revision,updated_at) on public.pilot_conversations to authenticated;
grant update(status,reviewed_by,reviewed_at) on public.pilot_memory to authenticated;
