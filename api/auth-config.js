import {publishableKey} from '../lib/auth.js';
export function makeConfigHandler(env=process.env) {
  return function GET() {
    const key=publishableKey(env);
    if(!/^pk_(test|live)_[A-Za-z0-9=]+$/.test(key)||!env.CLERK_SECRET_KEY) return Response.json({error:'Sign-in is not configured yet. Please try again soon.'},{status:503,headers:{'Cache-Control':'no-store'}});
    // Only the browser-safe publishable key is exposed. Never serialize environment variables.
    return Response.json({publishableKey:key},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  };
}
export const GET=makeConfigHandler();
