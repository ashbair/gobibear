// Import-only compatibility fix for pinned jwks-rsa 4.1.0 on Vercel's CommonJS loader.
// Retains current jose 6 and native JWT validation. Upstream issue:
// https://github.com/auth0/node-jwks-rsa/issues/533
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const pkgFile=require.resolve('jwks-rsa/package.json');
if(JSON.parse(fs.readFileSync(pkgFile,'utf8')).version!=='4.1.0')throw Error('Review JWKS compatibility patch for the new package version.');
const entries=[{"file": "src/utils.js", "before": "c535773fd798202296e846e7c057f96f631148686194ff2990f0729fa4c1b7af", "after": "a350b93478a9ee83e37b048f9af9b26abb4c2198006aa62e686bc6f00db80165"}, {"file": "src/integrations/passport.js", "before": "03557fac70296dda6d19872b1702d2b8f1d4c50d22d3fbcf1fb65f9afa7ddcbb", "after": "2d85a9cf4e7a0ddf567baf593451674ed2f4b3774c480bd36335b895d3bfa1ea"}];
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
for(const entry of entries){
 const file=path.join(path.dirname(pkgFile),entry.file),source=fs.readFileSync(file,'utf8');
 if(hash(source)===entry.after)continue;
 if(hash(source)!==entry.before)throw Error('Unexpected JWKS source. Refusing compatibility patch.');
 let result=source.replace("const jose = require('jose');",'// gobibear: dynamic JOSE loading; cryptographic checks unchanged');
 if(entry.file==='src/utils.js')result=result.replace('async function retrieveSigningKeys(jwks) {',"async function retrieveSigningKeys(jwks) {\n  const jose = await import('jose');");
 else result=result.replace('return function secretProvider(req, rawJwtToken, cb) {','return async function secretProvider(req, rawJwtToken, cb) {').replace('    try {',"    try {\n      const jose = await import('jose');");
 if(hash(result)!==entry.after)throw Error('JWKS compatibility patch verification failed.');
 fs.writeFileSync(file,result);
}
console.log('Checked pinned JWKS dynamic-import compatibility fix.');
