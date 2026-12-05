document.addEventListener("DOMContentLoaded",()=>{
 const $=s=>document.querySelector(s),form=$("#auth-form"),message=$("#auth-message"),submit=$("#auth-submit");
 form.addEventListener("submit",async event=>{
  event.preventDefault();message.textContent="";submit.disabled=true;submit.textContent="Signing in…";
  const nemoAddress=$("#auth-email").value.trim().toLowerCase(),password=$("#auth-password").value;
  try{
   if(!/^[a-z0-9][a-z0-9._-]{0,62}@nemo$/.test(nemoAddress))throw new Error("Enter your assigned Nemo address.");
   const {data,error}=await clearSupabase.functions.invoke("clear-nemo-login",{body:{nemoAddress,password}});
   if(error)throw error;
   if(!data?.session?.access_token||!data?.session?.refresh_token)throw new Error("Sign-in could not be completed.");
   const {error:sessionError}=await clearSupabase.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
   if(sessionError)throw sessionError;
   location.href="index.html";
  }catch(error){
   message.textContent=error?.message?.includes("Too many sign-in attempts")?error.message:"We couldn't sign you in. Check your Nemo address and password, then try again.";
   console.warn("Clear sign-in:",error?.message||"request failed");
   submit.disabled=false;submit.innerHTML='Log in <svg><use href="images/icons.svg#i-arrow"></use></svg>';
  }
 });
 if(window.clearSupabase)clearSupabase.auth.getSession().then(({data})=>{if(data.session)location.replace("index.html");});
});
