import {createCipheriv,createDecipheriv,hkdfSync,randomBytes} from 'node:crypto';
import {createClerkClient} from '@clerk/backend';
import {publishableKey} from './auth.js';
export const providerNames=['teams','tableau','pimberly'];
export const connectionError=(message,status=400)=>Object.assign(Error(message),{status});
export const guid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
function key(env){
 const material=env.CONNECTIONS_ENCRYPTION_KEY||env.CLERK_SECRET_KEY;
 if(!material)throw connectionError('Connection storage is not configured.',503);
 // Dedicated key preferred. Fallback is domain-separated from the existing server-only Clerk secret.
 return Buffer.from(hkdfSync('sha256',material,'gobibear-connections-v1','credential-encryption',32));
}
export function seal(value,orgId,provider,env=process.env){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(env),iv);
 cipher.setAAD(Buffer.from(`${orgId}:${provider}:v1`));
 const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);
 return ['v1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),data.toString('base64url')].join('.');
}
export function unseal(value,orgId,provider,env=process.env){
 try{const [version,iv,tag,data]=value.split('.');if(version!=='v1')throw Error();
  const decipher=createDecipheriv('aes-256-gcm',key(env),Buffer.from(iv,'base64url'));
  decipher.setAAD(Buffer.from(`${orgId}:${provider}:v1`));decipher.setAuthTag(Buffer.from(tag,'base64url'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data,'base64url')),decipher.final()]).toString('utf8'));
 }catch{throw connectionError('Saved credentials could not be opened. Ask an admin to replace this connection.',503);}
}
export function createConnectionStore(env=process.env){
 const client=createClerkClient({secretKey:env.CLERK_SECRET_KEY,publishableKey:publishableKey(env)});
 return {
  async load(orgId){const org=await client.organizations.getOrganization({organizationId:orgId});const saved=org.privateMetadata?.gobiConnections||{};
   return Object.fromEntries(providerNames.filter(p=>typeof saved[p]==='string').map(p=>{try{return [p,unseal(saved[p],orgId,p,env)];}catch{return [p,{config:{},credentialError:true,aiEnabled:false,testedAt:null}];}}));},
  async save(orgId,provider,value){
   if(!providerNames.includes(provider))throw connectionError('Unknown connection.');
   const encrypted=value?seal(value,orgId,provider,env):null;
   const current=await client.organizations.getOrganization({organizationId:orgId});
   const next={...current.privateMetadata,gobiConnections:{...current.privateMetadata?.gobiConnections,[provider]:encrypted}};
   if(Buffer.byteLength(JSON.stringify(next))>7000)throw connectionError('The connection settings are too large. Shorten optional fields or ask the operator to move credential storage to a dedicated vault.');
   // Partial deep merge preserves unrelated providers and all other organization metadata.
   await client.organizations.updateOrganizationMetadata(orgId,{privateMetadata:{gobiConnections:{[provider]:encrypted}}});
  }
 };
}
export function connectionSummary(saved={}){
 return providerNames.map(provider=>{const c=saved[provider];return {provider,saved:Boolean(c),status:c?(c.testedAt?'API access verified':'Saved · not tested'):'Not configured',testedAt:c?.testedAt||null,aiEnabled:c?.aiEnabled===true,
  config:c?Object.fromEntries(Object.entries(c.config).filter(([k])=>!['apiKey','tokenSecret','clientSecret'].includes(k))):{},
  ...(provider==='teams'?{status:c?(c.testedAt?'Microsoft credentials verified · install required':'Saved · Microsoft setup required'):'Not configured'}:{}),...(c?.credentialError?{status:'Credentials need replacement'}:{})};});
}
