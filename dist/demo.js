import {loadClerk} from './auth.js';
const form=document.querySelector('#composer'),input=document.querySelector('#question'),send=document.querySelector('#send'),reset=document.querySelector('#reset'),log=document.querySelector('#messages'),status=document.querySelector('#status'),welcome=document.querySelector('#welcome');
let history=[],busy=false,clerk=null,activeSession=null,controller=null;
function message(role,text){const el=document.createElement('article');el.className=`message ${role}`;const who=document.createElement('span');who.className='who';who.textContent=role==='user'?'You':'Gobi Bear';el.append(who,document.createTextNode(text));log.append(el);el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});return el;}
function setBusy(value){busy=value;send.disabled=value;reset.disabled=value;input.disabled=value;document.querySelectorAll('.prompts button').forEach(b=>b.disabled=value);form.setAttribute('aria-busy',String(value));}
async function submit(text){if(busy||!clerk?.session||!text.trim())return;if(history.length>=16){status.textContent='Start a new conversation to keep exploring.';return;}const content=text.trim();if(content.length>2000)return;welcome.hidden=true;const bubble=message('user',content);input.value='';status.textContent='Gobi Bear is thinking…';setBusy(true);try{controller=new AbortController();const token=await clerk.session.getToken();if(!token)throw Error('Please sign in again.');const sessionAtSend=activeSession;const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({messages:[...history,{role:'user',content}]}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(55000)])});const result=await response.json();if(activeSession!==sessionAtSend)return;if(!response.ok)throw Error(result.error||'Something went wrong. Please try again.');if(typeof result.answer!=='string')throw Error('The reply could not be read. Please try again.');history.push({role:'user',content},{role:'assistant',content:result.answer});message('assistant',result.answer);status.textContent=result.remaining===0?'Today’s demo limit reached. Come back tomorrow.':'';}catch(error){bubble.remove();if(error.name==='AbortError')return;input.value=content;status.textContent=error.name==='TimeoutError'?'The reply took too long. Please try again.':error.message;}finally{controller=null;setBusy(false);if(clerk?.session)input.focus();}}
form.addEventListener('submit',event=>{event.preventDefault();submit(input.value);});input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();submit(input.value);}});document.querySelectorAll('.prompts button').forEach(button=>button.addEventListener('click',()=>submit(button.textContent)));reset.addEventListener('click',()=>{history=[];log.replaceChildren();status.textContent='';input.value='';welcome.hidden=false;input.focus();});

const panel=document.querySelector('#auth-panel'),chat=document.querySelector('#chat-app'),authStatus=document.querySelector('#auth-status'),signIn=document.querySelector('#sign-in'),userButton=document.querySelector('#user-button');
reset.hidden=true;
function clearChat(){controller?.abort();history=[];log.replaceChildren();input.value='';status.textContent='';welcome.hidden=false;}
try {
  clerk=await loadClerk();
  let mounted=null;
  const update=()=>{
    const session=clerk.session?.id||null;
    if(session!==activeSession){clearChat();activeSession=session;}
    const signedIn=Boolean(session);panel.hidden=signedIn;chat.hidden=!signedIn;reset.hidden=!signedIn;
    if(mounted===signedIn)return;
    if(signedIn){if(mounted===false)clerk.unmountSignIn(signIn);clerk.mountUserButton(userButton,{afterSignOutUrl:'/demo.html'});authStatus.textContent='';}
    else{if(mounted===true)clerk.unmountUserButton(userButton);authStatus.textContent='Sign in to try Gobi Bear.';clerk.mountSignIn(signIn,{routing:'hash',fallbackRedirectUrl:'/demo.html',signUpFallbackRedirectUrl:'/demo.html'});}
    mounted=signedIn;
  };
  clerk.addListener(update);update();
} catch(error) {authStatus.textContent=error.message||'Sign-in is unavailable. Please refresh.';}
