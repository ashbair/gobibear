import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {GET as authConfig} from '../api/auth-config.js';
import {GET as pilot} from '../api/pilot.js';
import {POST} from '../api/chat.js';
import {GET as connections} from '../api/connections.js';
import {POST as teams} from '../api/teams.js';
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/api/auth-config'){const r=authConfig();res.writeHead(r.status,Object.fromEntries(r.headers));return res.end(await r.text());}if(['/api/chat','/api/pilot','/api/connections','/api/teams'].includes(path)){const chunks=[];for await(const chunk of req)chunks.push(chunk);const r=await ({'/api/chat':POST,'/api/pilot':pilot,'/api/connections':connections,'/api/teams':teams}[path])(new Request('http://127.0.0.1:8093'+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}));res.writeHead(r.status,Object.fromEntries(r.headers));return res.end(Buffer.from(await r.arrayBuffer()));}if(!['/','/index.html','/demo.html','/demo.js','/demo.css','/auth.js','/pilot.html','/pilot.js','/pilot.css','/connections.js','/connections-guide.html','/favicon.svg'].includes(path)){res.writeHead(404);return res.end('Not found');}const file=path==='/'?'index.html':path.slice(1);res.setHeader('Content-Type',types[file.split('.').at(-1)]||'text/plain');res.end(await readFile(new URL('../dist/'+file,import.meta.url)));}catch{res.writeHead(500);res.end('Error');}}).listen(8093,'127.0.0.1',()=>console.log('http://127.0.0.1:8093'));
