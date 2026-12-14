document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.clearSupabase,preview=document.getElementById("clear-avatar-preview"),nameInput=document.getElementById("clear-display-name"),fileInput=document.getElementById("clear-avatar-file"),save=document.getElementById("save-clear-profile"),status=document.getElementById("clear-settings-status");
 if(!db)return;
 const say=(message,error=false)=>{status.textContent=message;status.classList.toggle("is-error",error);};
 const {data:{session}}=await db.auth.getSession();
 if(!session){say("Please log in to edit your Clear profile.");save.disabled=true;return;}
 const user=session.user;let avatarUrl=null;
 const {data:profile,error}=await db.from("clear_user_profiles").select("display_name,avatar_url").eq("user_id",user.id).maybeSingle();
 if(error){say("Could not load your Clear profile.",true);console.error(error);return;}
 avatarUrl=profile?.avatar_url||null;
 nameInput.value=profile?.display_name||user.user_metadata?.display_name||user.user_metadata?.username||"";
 function showAvatar(url){preview.innerHTML=url?'<img src="'+String(url).replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'" alt="Clear profile picture">':(nameInput.value.trim()[0]||"C").toUpperCase();}
 showAvatar(avatarUrl);
 nameInput.addEventListener("input",()=>{if(!avatarUrl&&!fileInput.files?.length)showAvatar(null);});
 fileInput.addEventListener("change",()=>{const file=fileInput.files?.[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){fileInput.value="";say("Choose a JPG, PNG or WebP image up to 5 MB.",true);return;}showAvatar(URL.createObjectURL(file));say("Picture ready to save.");});
 save.addEventListener("click",async()=>{
  const displayName=nameInput.value.trim();if(!displayName){say("Enter a display name first.",true);nameInput.focus();return;}
  save.disabled=true;say("Saving…");
  try{
   const file=fileInput.files?.[0];
   if(file){const path=user.id+"/"+crypto.randomUUID()+"."+({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[file.type]);const {error:uploadError}=await db.storage.from("clear-profile-images").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});if(uploadError)throw uploadError;avatarUrl=db.storage.from("clear-profile-images").getPublicUrl(path).data.publicUrl;}
   const {error:saveError}=await db.from("clear_user_profiles").upsert({user_id:user.id,display_name:displayName,avatar_url:avatarUrl,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(saveError)throw saveError;
   showAvatar(avatarUrl);say("Your Clear profile has been saved.");window.dispatchEvent(new CustomEvent("clear:profile-updated",{detail:{displayName,avatarUrl}}));
  }catch(error){console.error(error);say(error.message||"Could not save your Clear profile.",true);}
  finally{save.disabled=false;}
 });
});