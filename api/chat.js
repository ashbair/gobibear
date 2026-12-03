import {createHmac, timingSafeEqual, randomUUID} from 'node:crypto';
import {authenticateSession} from '../lib/auth.js';
import {instructions,validateMessages} from '../lib/demo.js';
export const maxDuration=60;
const buckets=new Map();
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
export function cookieCount(cookie,key,day) {
  const value=cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith('gobi_demo='))?.slice(10);
  if (!value) return 0;
  const [date,count,sig]=value.split('.');
  if (date!==day || !/^\d+$/.test(count??'') || !/^[a-f0-9]{64}$/.test(sig??'')) return 0;
  const expected=createHmac('sha256',key).update(`${date}.${count}`).digest('hex');
  return timingSafeEqual(Buffer.from(sig),Buffer.from(expected))?Number(count):0;
}
export function makeHandler({env=process.env,fetcher=fetch,now=Date.now,authenticate=authenticateSession,prompt=instructions}={}) {
  return async function POST(request) {
    if (request.method!=='POST') return json({error:'Use POST.'},405,{'Allow':'POST'});
    const origin=request.headers.get('origin');
    if (origin && origin!==new URL(request.url).origin) return json({error:'Please open the demo on this site.'},403);
    if (!request.headers.get('content-type')?.includes('application/json')) return json({error:'Send JSON.'},415);
    const identity=await authenticate(request,env);
    if(identity.status) return json({error:identity.error},identity.status);
    if (env.DEMO_ENABLED==='false') return json({error:'The demo is taking a break. Please try again later.'},503);
    if (!env.OPENAI_API_KEY) return json({error:'The demo is not configured yet. Please try again soon.'},503);
    let messages;
    try {
      const raw=await request.text();
      if (raw.length>30000) return json({error:'Message is too large.'},413);
      messages=validateMessages(JSON.parse(raw).messages);
    } catch(error) {return json({error:error instanceof SyntaxError?'Please send a valid message.':error.message},400);}
    const time=now(),day=new Date(time).toISOString().slice(0,10);
    const key=env.DEMO_COOKIE_SECRET||env.OPENAI_API_KEY;
    const count=cookieCount(request.headers.get('cookie'),key,day);
    if(count>=12) return json({error:'You have reached today’s demo limit. Please come back tomorrow.'},429);
    // Best-effort instance-local throttling; not a distributed spend cap.
    const ip=request.headers.get('x-vercel-forwarded-for')?.split(',')[0]||'local';
    const id=createHmac('sha256',key).update(`${identity.userId}:${ip}`).digest('hex');
    if(buckets.size>5000) for(const [k,v] of buckets) if(v.until<time) buckets.delete(k);
    const b=buckets.get(id);
    if(b && b.until>time && b.count>=6) return json({error:'Please wait a minute before sending more questions.'},429,{'Retry-After':'60'});
    buckets.set(id,b&&b.until>time?{...b,count:b.count+1}:{count:1,until:time+60000});
    const next=`${day}.${count+1}`;
    const sig=createHmac('sha256',key).update(next).digest('hex');
    const headers={'Set-Cookie':`gobi_demo=${next}.${sig}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=86400`};
    try {
      const response=await fetcher('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${env.OPENAI_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL||'gpt-5.4-mini',instructions:prompt,input:messages,max_output_tokens:900,reasoning:{effort:'low'},store:false}),signal:AbortSignal.timeout(45000)});
      if(!response.ok) {console.error('demo_provider_error',{status:response.status,requestId:response.headers.get('x-request-id')});return json({error:response.status===429?'The AI service is busy or has reached its usage limit. Please try again later.':'The AI service could not respond. Please try again shortly.'},503,headers);}
      const result=await response.json();
      const answer=result.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(x=>x.type==='output_text'||x.type==='refusal').map(x=>x.text||x.refusal||'').join('\n').trim();
      if(!answer) return json({error:'No answer was returned. Please try a shorter question.'},502,headers);
      return json({answer,id:randomUUID(),remaining:11-count},200,headers);
    } catch(error) {console.error('demo_request_failed',{name:error.name});return json({error:'The response took too long or the connection failed. Please try again.'},503,headers);}
  };
}
export const POST=makeHandler();
