import {Chat} from 'chat';
import {createTeamsAdapter} from '@chat-adapter/teams';
import {createMemoryState} from '@chat-adapter/state-memory';
import {createConnectionStore} from '../lib/connections.js';
import {gatherContext,groundedPrompt} from '../lib/providers.js';
import {makeHandler as makeChat} from './chat.js';
export const maxDuration=120;
const quiet={debug(){},info(){},warn(){},error(){},child(){return this;}};
const state=createMemoryState();
export function allowedTeamsActivity(activity,config){
 return activity?.type==='message'&&activity.channelId==='msteams'&&activity.conversation?.conversationType==='personal'&&activity.channelData?.tenant?.id?.toLowerCase()===config.tenantId&&config.allowedUsers.includes(activity.from?.aadObjectId?.toLowerCase());
}
export function makeTeamsHandler({env=process.env,storeFactory=createConnectionStore,adapterFactory=createTeamsAdapter,chatFactory=makeChat,context=gatherContext}={}){
 return async request=>{
  const reply=(error,status)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='POST')return reply('Use POST.',405);
  if(!/^Bearer [A-Za-z0-9_.-]+$/.test(request.headers.get('authorization')||''))return reply('Microsoft authentication is required.',401);
  const org=new URL(request.url).searchParams.get('org');if(!/^org_[A-Za-z0-9]{1,80}$/.test(org||''))return reply('Unknown bot.',404);
  if(!request.headers.get('content-type')?.includes('application/json'))return reply('Send JSON.',415);
  try{
   const raw=await request.text();if(raw.length>64000)return reply('Activity too large.',413);
   let activity;try{activity=JSON.parse(raw);}catch{return reply('Invalid activity.',400);}
   // Constrain the SDK's outbound service URL before it parses or looks up a sender.
   let service;try{service=new URL(activity.serviceUrl);}catch{return reply('Invalid Microsoft service URL.',400);}
   if(service.protocol!=='https:'||service.username||service.password||service.port||!(/^(?:smba\.trafficmanager\.net|[a-z0-9.-]+\.botframework\.com|[a-z0-9.-]+\.teams\.microsoft\.com)$/i.test(service.hostname)))return reply('Invalid Microsoft service URL.',400);
   const saved=await storeFactory(env).load(org),c=saved.teams;
   if(!c?.testedAt||!c.config.enabled)return reply('This bot is not enabled.',404);
   const adapter=adapterFactory({appId:c.config.appId,appPassword:c.config.clientSecret,appTenantId:c.config.tenantId,appType:'SingleTenant',logger:quiet});
   // No custom verifier: Microsoft's SDK verifies the JWT signature, issuer and bot audience.
   const bot=new Chat({userName:'Gobi Bear',adapters:{teams:adapter},state,logger:quiet});
   bot.onDirectMessage(async(thread,message)=>{
    if(!allowedTeamsActivity(message.raw,c.config))return;
    const text=message.text?.trim();if(!text||text.length>2000){await thread.post('Please send a text question of up to 2,000 characters.');return;}
    const sources=await context(saved,{env});
    if(!sources.length){await thread.post('Your admin needs to test and enable a product or analytics source in https://gobibear.xyz/pilot.html before I can answer company questions.');return;}
    const identity={userId:`${org}:${message.raw.from.aadObjectId}`,sessionId:'teams-verified'};
    const synthetic=new Request('https://gobibear.xyz/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'user',content:text}]})});
    const response=await chatFactory({env,authenticate:async()=>identity,prompt:groundedPrompt(sources)+'\nThis is a standalone Teams question. You have no access to private web conversations or reviewed web workspace memory.'})(synthetic);
    const result=await response.json();
    await thread.post(response.ok?{raw:result.answer,aiGenerated:true}:result.error||'The assistant could not respond. Try again later.');
   });
   // Messages in channels/groups intentionally have no handlers and never trigger source/AI reads.
   await bot.initialize();
   const tasks=[];
   const response=await bot.webhooks.teams(new Request(request.url,{method:'POST',headers:request.headers,body:raw}),{waitUntil:task=>tasks.push(task)});
   await Promise.allSettled(tasks);return response;
  }catch(error){console.error('teams_request_failed',{name:error.name});return reply('The bot could not process this activity.',503);}
 };
}
export const POST=makeTeamsHandler();
