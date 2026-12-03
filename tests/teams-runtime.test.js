import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
test('Teams loads in CommonJS-only runtime and JWKS still converts and verifies RSA keys',()=>{
 const script=`
 import {createRequire} from 'node:module';
 import {generateKeyPairSync} from 'node:crypto';
 import assert from 'node:assert/strict';
 await import('./api/teams.js');
 const require=createRequire(import.meta.url),jwks=require('jwks-rsa'),jwt=require('jsonwebtoken');
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256',use:'sig'};
 const options={jwksUri:'https://example.invalid/fixture',cache:false,rateLimit:false,fetcher:async()=>({keys:[jwk]})};
 const key=await jwks(options).getSigningKey('fixture');
 const token=jwt.sign({fixture:true},privateKey,{algorithm:'RS256',keyid:'fixture',expiresIn:60,audience:'fixture-app',issuer:'https://api.botframework.com'});
 assert.equal(jwt.verify(token,key.getPublicKey(),{algorithms:['RS256'],audience:'fixture-app',issuer:'https://api.botframework.com'}).fixture,true);
 const wrong=generateKeyPairSync('rsa',{modulusLength:2048}).publicKey;
 assert.throws(()=>jwt.verify(token,wrong,{algorithms:['RS256']}));
 await new Promise((resolve,reject)=>jwks.passportJwtSecret(options)(null,token,(error,pem)=>{if(error)return reject(error);try{assert.equal(jwt.verify(token,pem,{algorithms:['RS256']}).fixture,true);resolve();}catch(e){reject(e);}}));
 console.log('module load, JWKS conversion, valid signature, wrong-key rejection, async passport loading verified');
 `;
 const output=execFileSync(process.execPath,['--no-experimental-require-module','--input-type=module','-e',script],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:15000});
 assert.match(output,/valid signature, wrong-key rejection/);
});
