let clerkPromise;
function loadScript(src,key) {
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=src;script.async=true;script.crossOrigin='anonymous';
    if(key)script.dataset.clerkPublishableKey=key;
    const timeout=setTimeout(()=>{script.remove();reject(Error('Sign-in took too long to load. Please refresh.'));},20000);
    script.onload=()=>{clearTimeout(timeout);resolve();};script.onerror=()=>{clearTimeout(timeout);reject(Error('Sign-in could not load. Please refresh or check your connection.'));};document.head.append(script);
  });
}
export function loadClerk() {
  return clerkPromise ||= (async()=>{
    const response=await fetch('/api/auth-config',{cache:'no-store'}),config=await response.json();
    if(!response.ok)throw Error(config.error||'Sign-in is unavailable.');
    const key=config.publishableKey;
    if(!/^pk_(test|live)_[A-Za-z0-9=]+$/.test(key))throw Error('Sign-in configuration is invalid.');
    const domain=atob(key.split('_')[2]).replace(/\$$/,'');
    if(!/^[a-z0-9.-]+$/i.test(domain)||!domain.includes('.'))throw Error('Sign-in configuration is invalid.');
    await loadScript(`https://${domain}/npm/@clerk/ui@1/dist/ui.browser.js`);
    await loadScript(`https://${domain}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`,key);
    const destination=location.pathname==='/pilot.html'?'/pilot.html':'/demo.html';
    await window.Clerk.load({ui:{ClerkUI:window.__internal_ClerkUICtor},signInFallbackRedirectUrl:destination,signUpFallbackRedirectUrl:destination,appearance:{variables:{colorPrimary:'#353e2d',colorBackground:'#fffdf7',colorText:'#353e2d',borderRadius:'14px',fontFamily:'Arial, Helvetica, sans-serif'}}});
    return window.Clerk;
  })();
}
