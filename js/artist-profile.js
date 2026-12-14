document.addEventListener("DOMContentLoaded",async()=>{
 const clearSupabase=window.clearSupabase;if(!clearSupabase)return;
 const $=(s,root=document)=>root.querySelector(s),slug=new URLSearchParams(location.search).get("slug");
 const button=$("#edit-profile"),followButton=$("#artist-follow");if(!slug||!window.clearSupabase)return;
 const {data:{user}}=await clearSupabase.auth.getUser();
 if(followButton){
  const {data:artist}=await clearSupabase.from("artists").select("id").eq("slug",slug).maybeSingle();
  if(!user){followButton.textContent="Log in to follow";followButton.addEventListener("click",()=>window.open("auth.html?next="+encodeURIComponent("artist.html?slug="+slug),"_blank","noopener"));clearSupabase.auth.onAuthStateChange((_,nextUser)=>{if(nextUser&&window.clearNavigate)window.clearNavigate(location.href);});}
  else if(artist?.id){
   const {data:follow}=await clearSupabase.from("clear_artist_follows").select("id").eq("follower_user_id",user.id).eq("artist_id",artist.id).maybeSingle();
   let following=!!follow;followButton.textContent=following?"Following":"Follow";followButton.setAttribute("aria-pressed",String(following));
   followButton.addEventListener("click",async()=>{followButton.disabled=true;const result=following?await clearSupabase.from("clear_artist_follows").delete().eq("follower_user_id",user.id).eq("artist_id",artist.id):await clearSupabase.from("clear_artist_follows").insert({follower_user_id:user.id,artist_id:artist.id});if(!result.error){following=!following;followButton.textContent=following?"Following":"Follow";followButton.setAttribute("aria-pressed",String(following));}else console.warn("Could not update artist follow",result.error);followButton.disabled=false;});
  }
 }
 if(!button||!user)return;
 const [verified,artistLinks,producerLinks,existing,userProfile,matchingArtist,homeArtist]=await Promise.all([
  clearSupabase.from("in_music_verified_artists").select("artist_name").eq("user_id",user.id).eq("verified",true),
  clearSupabase.from("artist_users").select("artist_id").eq("user_id",user.id),
  clearSupabase.from("indesign_producer_submissions").select("id").eq("submitter_id",user.id).limit(1),
  clearSupabase.from("clear_artist_profiles").select("*").eq("artist_slug",slug).maybeSingle(),
  clearSupabase.from("profiles").select("username,profile_type").eq("id",user.id).maybeSingle(),
  clearSupabase.from("artists").select("slug").eq("slug",slug).maybeSingle(),
  clearSupabase.from("artists").select("slug").eq("slug",slug).eq("is_in_home_artist",true).maybeSingle()
 ]);
 const isVerified=(verified.data||[]).some(a=>String(a.artist_name).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")===slug);
 let isAssigned=false;
 if(artistLinks.data?.length){const ids=artistLinks.data.map(x=>x.artist_id);const {data}=await clearSupabase.from("artists").select("slug").in("id",ids);isAssigned=(data||[]).some(a=>a.slug===slug);}
 const profileSlug=String(userProfile.data?.username||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const isOwnProfile=profileSlug===slug&&(userProfile.data?.profile_type==="artist"||userProfile.data?.profile_type==="producer"||(producerLinks.data||[]).length>0);
 const canEdit=isVerified||isAssigned||isOwnProfile||(profileSlug===slug&&(!!matchingArtist.data||!!homeArtist.data));
 if(!canEdit||existing.data?.user_id&&existing.data.user_id!==user.id)return;
 button.hidden=false;
 const dialog=document.createElement("dialog");dialog.className="profile-editor";dialog.innerHTML='<form id="clear-profile-form"><h2>Edit your Clear profile</h2><p>These details belong to Clear and can be different from your InDesign Music profile.</p><label for="clear-profile-name">Display name</label><input id="clear-profile-name" maxlength="80" required><label for="clear-profile-type">Profile type</label><select id="clear-profile-type"><option value="producer">Producer</option><option value="group">Group</option><option value="soloist">Soloist</option></select><label for="clear-profile-avatar">Profile picture</label><div class="profile-upload"><input id="clear-profile-avatar" type="file" accept="image/png,image/jpeg,image/webp"></div><label for="clear-profile-banner">Banner image</label><div class="profile-upload"><input id="clear-profile-banner" type="file" accept="image/png,image/jpeg,image/webp"></div><label for="clear-profile-bio">Bio</label><textarea id="clear-profile-bio" maxlength="600" placeholder="A short introduction…"></textarea><div id="clear-profile-status" class="auth-error" role="status"></div><div class="editor-actions"><button type="button" class="outline-button" id="clear-profile-cancel">Cancel</button><button type="submit" class="modal-submit">Save profile</button></div></form>';
 document.body.append(dialog);
 const form=$("#clear-profile-form",dialog),status=$("#clear-profile-status",dialog),current=existing.data||{};
 $("#clear-profile-name",dialog).value=current.artist_name||$("#artist-name")?.textContent||"";
 $("#clear-profile-type",dialog).value=current.profile_type||($("#artist-type")?.textContent?.toLowerCase()==="group"?"group":"soloist");
 $("#clear-profile-bio",dialog).value=current.bio||$("#artist-bio")?.textContent||"";
 button.addEventListener("click",()=>dialog.showModal());
 $("#clear-profile-cancel",dialog).addEventListener("click",()=>dialog.close());
 async function upload(file,kind){
  if(!file)return current[kind+"_url"]||null;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Please choose a JPG, PNG or WebP image.");
  if(file.size>12*1024*1024)throw new Error("Images must be 12 MB or smaller.");
  const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg",path=user.id+"/"+slug+"-"+kind+"-"+Date.now()+"."+ext;
  const {error}=await clearSupabase.storage.from("clear-artist-artwork").upload(path,file,{upsert:true,contentType:file.type});
  if(error)throw error;
  return clearSupabase.storage.from("clear-artist-artwork").getPublicUrl(path).data.publicUrl;
 }
 form.addEventListener("submit",async event=>{
  event.preventDefault();const submit=form.querySelector('[type="submit"]');submit.disabled=true;submit.textContent="Saving…";status.textContent="";
  try{
   const avatar=await upload($("#clear-profile-avatar",dialog).files[0],"avatar"),banner=await upload($("#clear-profile-banner",dialog).files[0],"banner");
   const payload={user_id:user.id,artist_slug:slug,artist_name:$("#clear-profile-name",dialog).value.trim(),profile_type:$("#clear-profile-type",dialog).value,avatar_url:avatar,banner_url:banner,bio:$("#clear-profile-bio",dialog).value.trim(),updated_at:new Date().toISOString()};
   const {error}=await clearSupabase.from("clear_artist_profiles").upsert(payload,{onConflict:"user_id"});if(error)throw error;location.reload();
  }catch(error){status.textContent=error.message||"Unable to save profile.";submit.disabled=false;submit.textContent="Save profile";}
 });
});
