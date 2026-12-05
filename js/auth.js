document.addEventListener("DOMContentLoaded",()=>{
 const $=s=>document.querySelector(s),form=$("#auth-form"),message=$("#auth-message"),submit=$("#auth-submit");
 form.addEventListener("submit",async event=>{
  event.preventDefault();message.textContent="";submit.disabled=true;submit.textContent="Signing in…";
  const nemo=$("#auth-email").value.trim().toLowerCase(),password=$("#auth-password").value;
  try{
   if(!window.clearSupabase)throw new Error("The account service is not available right now.");
   if(!/^[a-z0-9._-]+@nemo$/.test(nemo))throw new Error("Enter your assigned Nemo address, for example name@nemo.");
   const username=nemo.slice(0,-5),candidates=[username+"@yumeworldyami.net",nemo];
   let lastError=null,success=false;
   for(const email of candidates){
    const {error}=await clearSupabase.auth.signInWithPassword({email,password});
    if(!error){success=true;break;}
    lastError=error;
   }
   if(!success)throw lastError||new Error("Unable to sign in with those details.");
   location.href="index.html";
  }catch(error){message.textContent="We couldn't sign you in. Check your Nemo address and password, then try again.";console.warn("Clear sign-in:",error?.message);submit.disabled=false;submit.innerHTML='Log in <span>↗</span>';}
 });
 if(window.clearSupabase)clearSupabase.auth.getSession().then(({data})=>{if(data.session)location.replace("index.html");});
});
