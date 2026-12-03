begin;
insert into public.pilot_workspaces(id,clerk_org_id,name,approved_user_ids,created_by) values
 ('00000000-0000-4000-a000-000000000001','org_rls_a','Fictional A',array['user_rls_a','user_rls_member'],'user_rls_a'),
 ('00000000-0000-4000-a000-000000000002','org_rls_b','Fictional B',array['user_rls_b'],'user_rls_b');
insert into public.pilot_conversations(workspace_id,user_id,title) values ('00000000-0000-4000-a000-000000000001','user_rls_member','Other person private chat');
insert into public.pilot_memory(id,workspace_id,content,source_note,proposed_by) values ('00000000-0000-4000-a000-000000000003','00000000-0000-4000-a000-000000000001','Fictional proposed fact','Test fixture','user_rls_member');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"user_rls_a","role":"authenticated","o":{"id":"org_rls_a","rol":"admin"}}',true);
do $$ begin
 if (select count(*) from public.pilot_workspaces)<>1 then raise exception 'Tenant isolation failed'; end if;
 if (select count(*) from public.pilot_conversations)<>0 then raise exception 'Private conversation leaked to admin'; end if;
 begin
  insert into public.pilot_conversations(workspace_id,user_id,title) values ('00000000-0000-4000-a000-000000000002','user_rls_a','Forbidden');
  raise exception 'Cross-tenant write allowed';
 exception when insufficient_privilege then null; end;
 begin
  update public.pilot_workspaces set approved_user_ids=array['user_rls_a','b','c','d'];
  raise exception 'Seat limit not enforced';
 exception when check_violation then null; end;
 begin
  delete from public.pilot_workspaces;
  raise exception 'Destructive access allowed';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"user_rls_member","role":"authenticated","o":{"id":"org_rls_a","rol":"member"}}',true);
do $$ declare affected integer; begin
 if (select count(*) from public.pilot_conversations)<>1 then raise exception 'Owner cannot read own conversation'; end if;
 update public.pilot_memory set status='approved',reviewed_by='user_rls_member',reviewed_at=now();
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Member self-approved memory'; end if;
 update public.pilot_workspaces set approved_user_ids=array['user_rls_member'];
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Member changed seats'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"user_rls_outsider","role":"authenticated","o":{"id":"org_rls_a","rol":"member"}}',true);
do $$ begin
 if (select count(*) from public.pilot_workspaces)<>0 or (select count(*) from public.pilot_memory)<>0 then raise exception 'Unapproved seat has access'; end if;
end $$;
set local role anon;
do $$ begin
 begin perform count(*) from public.pilot_workspaces; raise exception 'Anonymous table access allowed'; exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'passed: two tenants, private chats, seat limit, review roles, anonymous denial; all test data rolled back' as result;
