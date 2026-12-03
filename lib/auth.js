import {createClerkClient} from '@clerk/backend';
export function publishableKey(env=process.env) {
  return env.CLERK_PUBLISHABLE_KEY||env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY||env.NEXT_CLERK_PUBLISHABLE_KEY||'';
}
export function allowedOrigins(env=process.env) {
  const origins=['https://gobibear.xyz','https://www.gobibear.xyz','https://gobibear.vercel.app'];
  if(env.NODE_ENV!=='production') origins.push('http://127.0.0.1:8093','http://localhost:8093');
  // Explicit operator configuration, never trust request-supplied host/origin as an allowlist.
  if(env.CLERK_AUTHORIZED_PARTIES) origins.push(...env.CLERK_AUTHORIZED_PARTIES.split(',').map(x=>x.trim()).filter(Boolean));
  return origins;
}
export async function authenticateSession(request,env=process.env,clientFactory=createClerkClient) {
  const pk=publishableKey(env);
  if(!pk||!env.CLERK_SECRET_KEY) return {status:503,error:'Sign-in is not configured yet. Please try again soon.'};
  if(!/^Bearer \S+$/.test(request.headers.get('authorization')||'')) return {status:401,error:'Please sign in to use the demo.'};
  try {
    const client=clientFactory({publishableKey:pk,secretKey:env.CLERK_SECRET_KEY});
    const state=await client.authenticateRequest(request,{authorizedParties:allowedOrigins(env),acceptsToken:'session_token'});
    if(!state.isAuthenticated) return {status:401,error:'Your session has expired. Please sign in again.'};
    const auth=state.toAuth();
    if(!auth?.userId||!auth.sessionId) return {status:401,error:'Please sign in to use the demo.'};
    return {userId:auth.userId,sessionId:auth.sessionId,orgId:auth.orgId||null,orgRole:auth.orgRole||null};
  } catch {
    console.error('demo_auth_verification_failed');
    return {status:401,error:'Your session could not be verified. Please sign in again.'};
  }
}
