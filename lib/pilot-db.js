// Public project configuration; user JWT + database RLS authorize every operation.
export const PROJECT_URL='https://itwegywrhdjrpibshynp.supabase.co';
const PUBLISHABLE_KEY='sb_publishable_s1k6tUXxkQgnrmg94EoKqg_oXTvpEJa';
export function createDatabase(request,env=process.env,fetcher=fetch){
 const authorization=request.headers.get('authorization');
 return async function db(table,{method='GET',query={},body}={}){
  if(!/^pilot_[a-z_]+$/.test(table))throw Error('Invalid table.');
  const url=new URL(`${env.SUPABASE_URL||PROJECT_URL}/rest/v1/${table}`);
  for(const [key,value] of Object.entries(query))url.searchParams.set(key,value);
  const r=await fetcher(url,{method,headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY||PUBLISHABLE_KEY,Authorization:authorization,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});
  if(!r.ok){console.error('pilot_database_error',{status:r.status,table});throw Object.assign(Error(r.status===401?'Database sign-in is not ready. Check the Clerk–Supabase integration.':r.status===403?'You do not have access to this workspace action.':r.status===409?'This record already exists. Reload your workspace.':'The workspace could not be saved. Please try again.'),{status:r.status===401?503:r.status===403?403:r.status===409?409:503});}
  return r.status===204?[]:await r.json();
 };
}
