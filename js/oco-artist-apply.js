document.addEventListener("DOMContentLoaded",async()=>{
 const $=s=>document.querySelector(s),form=$("#oco-artist-application"),message=$("#oco-application-message"),submit=$("#oco-application-submit"),passwordWrap=$("#oco-password-wrap");
 let {data:{session}}=await clearSupabase.auth.getSession();
 if(session){$("#oco-contact-email").value=session.user.email||"";passwordWrap.hidden=true;$("#oco-account-hint").textContent="You’re signed in. Submit your artist application below.";}
 const saved=sessionStorage.getItem("ocoApplicationDraft");
 if(saved){try{const draft=JSON.parse(saved);$("#oco-artist-name").value=draft.name||"";$("#oco-profile-type").value=draft.profileType||"soloist";$("#oco-contact-email").value=session?.user?.email||draft.email||"";$("#oco-bio").value=draft.bio||"";$("#oco-website").value=draft.website||"";$("#oco-socials").value=draft.social||"";}catch{}sessionStorage.removeItem("ocoApplicationDraft");}
 if(session){const {data:existing,error:lookupError}=await clearSupabase.from("oco_artist_applications").select("id,status,artist_name").eq("user_id",session.user.id).order("submitted_at",{ascending:false}).limit(1).maybeSingle();if(!lookupError&&existing?.status==="pending"){form.hidden=true;message.textContent="Your application for "+existing.artist_name+" is already being reviewed.";return;}}
 form.addEventListener("submit",async event=>{
  event.preventDefault();message.textContent="";submit.disabled=true;submit.textContent="Submitting…";
  const name=$("#oco-artist-name").value.trim(),email=$("#oco-contact-email").value.trim(),baseSlug=name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""),slug=baseSlug||("artist-"+crypto.randomUUID().slice(0,8));
  if(!slug){message.textContent="Please enter a valid artist name.";submit.disabled=false;submit.textContent="Submit application";return;}
  if(!session){
   const password=$("#oco-account-password").value;
   if(password.length<8){message.textContent="Choose a password with at least 8 characters.";submit.disabled=false;submit.textContent="Create account & apply";return;}
   sessionStorage.setItem("ocoApplicationDraft",JSON.stringify({name,profileType:$("#oco-profile-type").value,email,bio:$("#oco-bio").value.trim(),website:$("#oco-website").value.trim(),social:$("#oco-socials").value.trim()}));
   const {data,error}=await clearSupabase.auth.signUp({email,password,options:{data:{display_name:name}}});
   if(error){message.textContent=error.message.toLowerCase().includes("already registered")?"An account already exists for this email. Please log in to continue.":"We couldn’t create your account. Please check the email address and try again.";submit.disabled=false;submit.textContent="Create account & apply";return;}
   session=data.session;
   if(!session){form.hidden=true;message.textContent="Your account was created. Check your email to confirm it, then log in to finish submitting your OCO application.";const login=document.createElement("a");login.href="auth.html?next=oco-artist-apply.html";login.className="auth-submit";login.textContent="Confirm email, then log in";message.append(login);return;}
  }
  const website=$("#oco-website").value.trim(),social=$("#oco-socials").value.trim(),socialLinks=social?{primary:social}:{};
  const {error}=await clearSupabase.from("oco_artist_applications").insert({user_id:session.user.id,artist_name:name,artist_slug:slug,profile_type:$("#oco-profile-type").value,contact_email:email,bio:$("#oco-bio").value.trim(),website_url:website||null,social_links:socialLinks});
  if(error){message.textContent=error.code==="23505"?"An application for this artist or account is already pending.":"We couldn’t submit the application. Please check the details and try again.";submit.disabled=false;submit.textContent="Submit application";return;}
  form.hidden=true;$("#oco-account-hint").hidden=true;$("#oco-application-footnote").textContent="Your application has been submitted. OCO will review it before creating your artist profile.";message.textContent="Application submitted successfully.";
 });
 if(!session)submit.textContent="Create account & apply";
});