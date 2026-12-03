-- Preserve the Supabase automatic-RLS event trigger; do not expose its function to API roles.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
