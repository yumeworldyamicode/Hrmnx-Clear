document.addEventListener("DOMContentLoaded",async()=>{
 const $=s=>document.querySelector(s),form=$("#oco-artist-application"),message=$("#oco-application-message"),submit=$("#oco-application-submit");
 const {data:{session}}=await clearSupabase.auth.getSession();
 if(!session){$("#oco-auth-required").hidden=false;return;}
 form.hidden=false;$("#oco-contact-email").value=session.user.email||"";
 const {data:existing,error:lookupError}=await clearSupabase.from("oco_artist_applications").select("id,status,artist_name").eq("user_id",session.user.id).order("submitted_at",{ascending:false}).limit(1).maybeSingle();
 if(!lookupError&&existing?.status==="pending"){form.hidden=true;message.textContent="Your application for "+existing.artist_name+" is already being reviewed.";return;}
 form.addEventListener("submit",async event=>{
  event.preventDefault();message.textContent="";submit.disabled=true;submit.textContent="Submitting…";
  const name=$("#oco-artist-name").value.trim(),email=$("#oco-contact-email").value.trim(),slug=name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  if(!slug){message.textContent="Please enter a valid artist name.";submit.disabled=false;submit.textContent="Submit application";return;}
  const website=$("#oco-website").value.trim(),social=$("#oco-socials").value.trim();
  const socialLinks=social?{primary:social}:{};
  const {error}=await clearSupabase.from("oco_artist_applications").insert({user_id:session.user.id,artist_name:name,artist_slug:slug,profile_type:$("#oco-profile-type").value,contact_email:email,bio:$("#oco-bio").value.trim(),website_url:website||null,social_links:socialLinks});
  if(error){message.textContent=error.code==="23505"?"An application for this artist or account is already pending.":"We couldn’t submit the application. Please check the details and try again.";submit.disabled=false;submit.textContent="Submit application";return;}
  form.hidden=true;$("#oco-application-footnote").textContent="Your application has been submitted. OCO will review it before creating your artist profile.";
  message.textContent="Application submitted successfully.";
 });
});