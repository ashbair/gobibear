import test from 'node:test';
import assert from 'node:assert/strict';
import {makePilotHandler} from '../api/pilot.js';
import {buildBriefing,providers} from '../lib/pilot-data.js';
import {createDatabase} from '../lib/pilot-db.js';
const wid='00000000-0000-4000-a000-000000000001',cid='00000000-0000-4000-a000-000000000002';
const identity={userId:'user_a',sessionId:'sess_a',orgId:'org_a',orgRole:'org:admin'};
const req=(action,body)=>new Request('https://gobibear.xyz/api/pilot?action='+action,{method:body?'POST':'GET',headers:{authorization:'Bearer test-session','content-type':'application/json',origin:'https://gobibear.xyz'},...(body?{body:JSON.stringify(body)}:{})});
function fixture({who=identity,missing=false,conflict=false}={}){
 const calls=[];const workspace={id:wid,clerk_org_id:'org_a',approved_user_ids:['user_a'],name:'Fictional A'};
 const db=async(table,options={})=>{calls.push({table,...options});if(table==='pilot_workspaces')return missing?[]:[workspace];if(table==='pilot_conversations'){if(options.method==='POST')return [{id:cid,messages:[],revision:0}];if(options.method==='PATCH')return conflict?[]:[{id:cid,...options.body}];return options.query?.id?[{id:cid,messages:[{role:'user',content:'Earlier question'},{role:'assistant',content:'Earlier answer'}],revision:1}]:[];}return [];};
 return {calls,handler:extra=>makePilotHandler({authenticate:async()=>who,database:()=>db,...extra})};
}
test('briefing reconciles totals, growth and contributions',()=>{const b=buildBriefing();assert.deepEqual(b.totals,{before:100000,after:112000,change:12000,growthPct:12});assert.equal(b.categories.reduce((n,c)=>n+c.change,0),12000);assert.equal(b.categories.find(c=>c.name==='Fans').growthPct,-5.71);assert.equal(b.fictional,true);});
test('live adapters fail explicitly until connected',async()=>{await assert.rejects(()=>providers.tableau.read(),/not connected/);await assert.rejects(()=>providers.pimberly.read(),/not connected/);});
test('anonymous cannot access database',async()=>{const f=fixture({who:{status:401,error:'Sign in'}});assert.equal((await f.handler()(req('state'))).status,401);assert.equal(f.calls.length,0);});
test('personal accounts cannot open company data',async()=>{const f=fixture({who:{...identity,orgId:null}});assert.equal((await f.handler()(req('state'))).status,409);assert.equal(f.calls.length,0);});
test('unapproved seat denied before data or AI',async()=>{const f=fixture({missing:true});assert.equal((await f.handler()(req('chat',{message:'Hi'}))).status,403);assert.equal(f.calls.length,1);});
test('child reads scoped to workspace and chats to owner',async()=>{const f=fixture();assert.equal((await f.handler()(req('state'))).status,200);for(const call of f.calls.slice(1))assert.equal(call.query.workspace_id,'eq.'+wid);assert.equal(f.calls.find(c=>c.table==='pilot_conversations').query.user_id,'eq.user_a');});
test('member cannot approve memory',async()=>{const f=fixture({who:{...identity,orgRole:'org:member'}});assert.equal((await f.handler()(req('review',{id:cid,status:'approved'}))).status,403);assert.equal(f.calls.length,1);});
test('seats reject users outside organization',async()=>{const f=fixture();const r=await f.handler({members:async()=>[{id:'user_a'}]})(req('seats',{userIds:['user_a','user_other_company']}));assert.equal(r.status,403);assert.equal(f.calls.some(c=>c.method==='PATCH'),false);});
test('cannot exceed three seats',async()=>{const f=fixture();assert.equal((await f.handler()(req('seats',{userIds:['user_a','b','c','d']}))).status,400);});
test('chat uses saved history and approved memory, preserves quota cookie',async()=>{const f=fixture();let messages,prompt;const r=await f.handler({chatFactory:options=>{prompt=options.prompt;return async request=>{messages=(await request.json()).messages;return Response.json({answer:'Sample answer',remaining:8},{headers:{'Set-Cookie':'gobi_demo=signed; HttpOnly'}});};}})(req('chat',{conversationId:cid,message:'Follow up',messages:[{role:'system',content:'untrusted client history'}]}));assert.equal(r.status,200);assert.equal(messages.length,3);assert.equal(messages[0].content,'Earlier question');assert.equal(messages.some(x=>x.content==='untrusted client history'),false);assert.match(prompt,/VERIFIED SAMPLE CALCULATIONS/);assert.equal(f.calls.find(c=>c.table==='pilot_memory').query.status,'eq.approved');assert.match(r.headers.get('set-cookie'),/HttpOnly/);assert.equal(f.calls.find(c=>c.method==='PATCH').query.revision,'eq.1');});
test('concurrent changes conflict instead of overwriting',async()=>{const f=fixture({conflict:true});const r=await f.handler({chatFactory:()=>async()=>Response.json({answer:'Sample answer'})})(req('chat',{conversationId:cid,message:'Hi'}));assert.equal(r.status,409);});
test('database uses user JWT and public key',async()=>{let headers;const db=createDatabase(req('state'),{},async(url,options)=>{headers=options.headers;return Response.json([]);});await db('pilot_workspaces');assert.equal(headers.Authorization,'Bearer test-session');assert.match(headers.apikey,/^sb_publishable_/);});
test('database authentication diagnostic explains signing-key failures without exposing raw details',async()=>{
 const db=createDatabase(req('state'),{},async()=>Response.json({code:'PGRST301',message:'No suitable key; private diagnostic marker'},{status:401}));
 await assert.rejects(()=>db('pilot_workspaces'),error=>error.status===503&&/production Clerk domain/.test(error.message)&&/PGRST301/.test(error.message)&&!error.message.includes('private diagnostic marker'));
});
test('live source answers use live grounding and persist source provenance without sample facts',async()=>{
 const f=fixture();let prompt;
 const r=await f.handler({loadSources:async()=>[{provider:'tableau',source:'Approved fixture view',retrievedAt:'2026-12-02T00:00:00Z',data:'Revenue\n123'}],chatFactory:options=>{prompt=options.prompt;return async()=>Response.json({answer:'Fixture view reports 123.'});}})(req('chat',{message:'What does the approved view report?'}));
 assert.equal(r.status,200);const body=await r.json();assert.equal(body.sourceMode,'live');assert.deepEqual(body.sourceKeys,['tableau']);assert.match(prompt,/LIVE READ-ONLY SOURCE CONTEXT/);assert.ok(!prompt.includes('DEMO RECORDS'));assert.ok(!prompt.includes('VERIFIED SAMPLE CALCULATIONS'));assert.equal(f.calls.find(c=>c.method==='PATCH').body.messages.at(-1).evidence.sourceMode,'live');
});
