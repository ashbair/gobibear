import {deflateSync} from 'node:zlib';
import {connectionError} from './connections.js';
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);type.copy(b,4);data.copy(b,8);b.writeUInt32BE(crc32(Buffer.concat([type,data])),data.length+8);return b;}
function icon(size,outline){
 const raw=Buffer.alloc((size*4+1)*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const a=x/size,b=y/size,circle=(cx,cy,r)=>(a-cx)**2+(b-cy)**2<r*r;
  const bear=circle(.5,.53,.29)||circle(.28,.3,.13)||circle(.72,.3,.13),eye=circle(.4,.48,.025)||circle(.6,.48,.025),nose=circle(.5,.61,.05);
  const color=outline?(bear?[255,255,255,255]:[0,0,0,0]):(bear?(eye||nose?[245,242,233,255]:[50,65,43,255]):[245,242,233,255]);
  raw.set(color,y*(size*4+1)+1+x*4);
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
function zip(files){
 const local=[],central=[];let offset=0;
 for(const [name,value] of Object.entries(files)){
  const n=Buffer.from(name),data=Buffer.isBuffer(value)?value:Buffer.from(value),crc=crc32(data);
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
  local.push(h,n,data);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);central.push(c,n);offset+=h.length+n.length+data.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,directory,end]);
}
export function teamsPackage(c){
 for(const field of ['privacyUrl','termsUrl']){try{const u=new URL(c[field]);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch{throw connectionError('Add your approved privacy policy and terms URLs before downloading the Teams package.');}}
 const manifest={$schema:'https://developer.microsoft.com/json-schemas/teams/v1.20/MicrosoftTeams.schema.json',manifestVersion:'1.20',version:'0.1.0',id:c.appId,
  developer:{name:'Gobi Bear',websiteUrl:'https://gobibear.xyz',privacyUrl:c.privacyUrl,termsOfUseUrl:c.termsUrl},name:{short:'Gobi Bear',full:'Gobi Bear private business assistant'},description:{short:'Ask about your approved business and product sources.',full:'A private pilot assistant for approved company product and analytics information. One-to-one chat only; access is restricted by your company admin.'},icons:{outline:'outline.png',color:'color.png'},accentColor:'#32412B',bots:[{botId:c.appId,scopes:['personal'],isNotificationOnly:false,supportsFiles:false}],validDomains:['gobibear.xyz']};
 return zip({'manifest.json':JSON.stringify(manifest,null,2),'color.png':icon(192,false),'outline.png':icon(32,true)});
}
