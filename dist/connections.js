const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
const definitions={
 tableau:{name:'Tableau',intro:'Read one approved published view. The token account’s data permissions are shared with pilot users when AI use is enabled. Use a dedicated account limited to the intended data.',fields:[
  ['serverUrl','Tableau server origin','url','https://10ax.online.tableau.com'],['siteContentUrl','Site content URL','text','The site name from /site/your-site; blank for Default'],['apiVersion','REST API version','text','For example, 3.29; match your server'],['viewId','Approved view ID','text','View UUID from your Tableau administrator'],['tokenName','Personal access token name','text','Token name'],['tokenSecret','Personal access token secret','password','Enter token secret']
 ]},
 pimberly:{name:'Pimberly',intro:'Use a read-only Channel API key restricted to the product fields and products this pilot may access. Reads currently cover the first 20 released products, not the complete catalog.',fields:[['region','API region','select',''],['apiKey','Channel API key','password','Enter the restricted Channel key']]},
 teams:{name:'Microsoft Teams',intro:'Private one-to-one bot chat for up to three explicitly allowed Microsoft users. This is a separate Teams allowlist, not a Clerk sign-in. Teams answers use enabled sources; private web conversations and reviewed web memory are not shared with Teams.',fields:[
  ['tenantId','Microsoft tenant ID','text','Directory (tenant) UUID'],['appId','Bot application ID','text','Application (client) UUID'],['clientSecret','Bot client secret','password','Secret value, not the secret ID'],['allowedUsers','Allowed Microsoft users','textarea','One Microsoft Entra user object UUID per line, up to three'],['privacyUrl','Approved privacy policy URL','url','Required only to download the install package'],['termsUrl','Approved terms URL','url','Required only to download the install package']
 ]}
};
let auth,loaded=false;
async function call(action,body){
 const token=await auth.getToken();if(!token)throw Error('Please sign in again.');
 const r=await fetch('/api/connections?action='+action,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(55000)});
 if(action==='package'&&r.ok)return r.blob();
 const result=await r.json();if(!r.ok)throw Error(result.error||'The connection could not be completed.');return result;
}
function checkbox(form,name,text,checked){const label=node('label',undefined,'check-label'),input=node('input');input.type='checkbox';input.name=name;input.checked=checked;label.append(input,node('span',text));form.append(label);return input;}
function card(c,endpoint){
 const p=c.provider,d=definitions[p],el=node('details',undefined,'connection-card');el.dataset.provider=p;
 const heading=node('summary',undefined,'connection-heading');heading.append(node('h3',d.name),node('span',c.status,'badge'));el.append(heading,node('p',d.intro,'muted'));
 if(c.testedAt)el.append(node('p','Last successful API test: '+new Date(c.testedAt).toLocaleString(),'small'));
 const form=node('form',undefined,'connection-form');
 for(const [name,labelText,type,placeholder] of d.fields){
  const label=node('label',labelText),input=node(type==='textarea'?'textarea':type==='select'?'select':'input');input.name=name;
  if(type==='select'){for(const [value,text] of [['eu','EU production'],['us','US production'],['sandbox','Sandbox']]){const option=node('option',text);option.value=value;input.append(option);}}
  else{if(type!=='textarea')input.type=type;input.placeholder=placeholder;input.maxLength=type==='password'?512:600;if(type==='textarea')input.rows=3;}
  if(type==='password'){input.autocomplete='new-password';if(c.saved)input.placeholder='Saved securely · leave blank to keep';}
  else input.value=name==='allowedUsers'?(c.config[name]||[]).join('\n'):c.config[name]||(name==='apiVersion'?'3.29':name==='region'?'eu':'');
  if(!['siteContentUrl','privacyUrl','termsUrl'].includes(name)&&!(type==='password'&&c.saved))input.required=true;
  label.append(input);form.append(label);
 }
 if(p!=='teams'){
  checkbox(form,'readOnlyConfirmed',p==='pimberly'?'This is a restricted read-only Channel key, not a Feed or administrator key.':'The token account has only the approved data access intended for this pilot.',c.config.readOnlyConfirmed===true).required=true;
  checkbox(form,'aiEnabled','Allow this source’s retrieved data to be sent to OpenAI for answers to approved web pilot users and allowed Teams users. Only enable company-approved data.',c.aiEnabled);
 }else{
  checkbox(form,'enabled','Enable replies to the Microsoft users listed above. They may receive data from the sources enabled for AI in this workspace.',c.config.enabled===true);
  form.append(node('p','Azure Bot messaging endpoint','small'),node('code',endpoint),node('p','Register a Single Tenant Azure Bot, enable its Microsoft Teams channel, and use this messaging endpoint. Save and test the credentials, then download the package and have the Teams admin install it. The credential test does not verify installation or a real reply.','small'));
 }
 const actions=node('div',undefined,'connection-actions'),save=node('button','Save settings','primary'),test=node('button','Test saved access','quiet'),remove=node('button','Disconnect','quiet');test.type=remove.type='button';test.disabled=!c.saved;remove.disabled=!c.saved;actions.append(save,test,remove);
 let download;if(p==='teams'){download=node('button','Download Teams package','quiet');download.type='button';download.disabled=!c.saved;actions.append(download);}
 const result=node('p',undefined,'connection-result');result.setAttribute('role','status');form.append(actions,result);el.append(form);
 let busy=false;
 const run=async(action,body)=>{if(busy)return;busy=true;for(const b of actions.querySelectorAll('button'))b.disabled=true;result.textContent=action==='test'?'Testing saved credentials…':'Saving…';
  try{const r=await call(action,body);if(!auth.isCurrent())return;const replacement=card(r.connections.find(x=>x.provider===p),endpoint);replacement.open=true;replacement.querySelector('.connection-result').textContent=r.message;el.replaceWith(replacement);}
  catch(error){result.textContent=error.message;for(const b of actions.querySelectorAll('button'))b.disabled=false;test.disabled=!c.saved;remove.disabled=!c.saved;if(download)download.disabled=!c.saved;}
  finally{busy=false;}
 };
 form.oninput=()=>{test.disabled=true;if(download)download.disabled=true;};
 form.onsubmit=e=>{e.preventDefault();const f=new FormData(form),config=Object.fromEntries(d.fields.map(([k])=>[k,f.get(k)||'']));if(p==='teams'){config.allowedUsers=config.allowedUsers.split(/[\n,]/).map(x=>x.trim()).filter(Boolean);config.enabled=f.has('enabled');}else config.readOnlyConfirmed=f.has('readOnlyConfirmed');run('save',{provider:p,config,aiEnabled:f.has('aiEnabled')});};
 test.onclick=()=>run('test',{provider:p});remove.onclick=()=>run('disconnect',{provider:p});
 if(download)download.onclick=async()=>{try{download.disabled=true;const blob=await call('package');if(!auth.isCurrent())return;const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='gobibear-teams.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);result.textContent='Package downloaded. Your Teams admin still needs to install it.';}catch(error){result.textContent=error.message;}finally{download.disabled=false;}};
 return el;
}
export async function configureConnections(options){
 auth=options;if(loaded)return;const status=document.querySelector('#connections-status');status.textContent='Loading connection settings…';
 try{const r=await call('state');if(!auth.isCurrent())return;const list=document.querySelector('#connections-list');list.replaceChildren(...r.connections.map(c=>card(c,r.teamsEndpoint)));loaded=true;status.textContent='';}
 catch(error){status.textContent=error.message;}
}
