import {authenticateSession} from '../lib/auth.js';
import {createDatabase} from '../lib/pilot-db.js';
import {createConnectionStore,connectionSummary,connectionError,providerNames} from '../lib/connections.js';
import {validateConnection,readProvider} from '../lib/providers.js';
import {teamsPackage} from '../lib/teams-package.js';
export const maxDuration=60;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function makeConnectionsHandler({env=process.env,authenticate=authenticateSession,database=createDatabase,storeFactory=createConnectionStore,read=readProvider}={}){
 return async request=>{
  try{
   if(!['GET','POST'].includes(request.method))return json({error:'Use GET or POST.'},405);
   const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'Open Connections on this site.'},403);
   const identity=await authenticate(request,env);if(identity.status)return json({error:identity.error},identity.status);
   if(!identity.orgId||identity.orgRole!=='org:admin')return json({error:'Only a company admin can manage connections.'},403);
   const db=database(request,env);
   const [workspace]=await db('pilot_workspaces',{query:{clerk_org_id:`eq.${identity.orgId}`,select:'id',limit:1}});
   if(!workspace)return json({error:'Set up your workspace and approve your pilot seat first.'},403);
   const store=storeFactory(env),saved=await store.load(identity.orgId);
   const action=new URL(request.url).searchParams.get('action')||'state';
   const endpoint=`https://gobibear.xyz/api/teams?org=${encodeURIComponent(identity.orgId)}`;
   if(request.method==='GET'){
    if(action==='state')return json({connections:connectionSummary(saved),teamsEndpoint:endpoint});
    if(action==='package'){
     if(!saved.teams)throw connectionError('Save the Teams settings first.');
     const bytes=teamsPackage(saved.teams.config);
     return new Response(bytes,{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="gobibear-teams.zip"','Cache-Control':'no-store'}});
    }
    return json({error:'Unknown action.'},404);
   }
   if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'Send JSON.'},415);
   const raw=await request.text();if(raw.length>7000)return json({error:'Connection details are too large.'},413);
   let body;try{body=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}
   const p=body.provider;if(!providerNames.includes(p))throw connectionError('Unknown connection.');
   if(action==='save'){
    const config=validateConnection(p,body.config||{},saved[p]?.config,env);
    const value={config,aiEnabled:p!=='teams'&&body.aiEnabled===true,testedAt:null,updatedAt:new Date().toISOString()};
    await store.save(identity.orgId,p,value);saved[p]=value;
   }else if(action==='disconnect'){
    await store.save(identity.orgId,p,null);delete saved[p];
   }else if(action==='test'){
    if(!saved[p])throw connectionError('Save this connection first.');
    // Restrict URLs again on every read; operator allowlists can be revoked.
    const config=validateConnection(p,saved[p].config,saved[p].config,env);
    const result=await read(p,config);
    saved[p].testedAt=new Date().toISOString();await store.save(identity.orgId,p,saved[p]);
    return json({connections:connectionSummary(saved),message:p==='teams'?'Microsoft accepted the credentials. Complete bot registration and install the app, then send a real message to verify delivery.':`Read access verified. ${result.coverage}`,recordCount:result.recordCount??null});
   }else throw connectionError('Unknown action.',404);
   return json({connections:connectionSummary(saved),message:action==='disconnect'?'Connection removed from Gobi Bear. Revoke the key at the provider if it is no longer needed.':'Saved. Test access before using the connection.'});
  }catch(error){console.error('connections_failed',{name:error.name,status:error.status||500});return json({error:error.status?error.message:'The connection could not be completed. No credentials were returned. Please try again.'},error.status||500);}
 };
}
export const GET=makeConnectionsHandler();export const POST=GET;
