document.addEventListener("DOMContentLoaded",()=>{
 const $=s=>document.querySelector(s),views={home:$("#home-view"),library:$("#library-view"),playlist:$("#playlist-view")};
 let playlists=[],session=null;
 let activeId=null,pendingSong=null;
 const musicIcon='<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>',playIcon='<svg aria-hidden="true"><use href="images/icons.svg#i-play"></use></svg>',clockIcon='<svg aria-hidden="true"><use href="images/icons.svg#i-clock"></use></svg>',plusIcon='<svg aria-hidden="true"><use href="images/icons.svg#i-plus"></use></svg>';
 const persist=async()=>{if(!session||!window.clearSupabase)return;const rows=playlists.map(item=>({id:item.id,user_id:session.user.id,name:item.name,description:item.description||"",cover:item.cover||null,songs:item.songs||[],is_public:!!item.is_public,updated_at:new Date().toISOString()}));if(rows.length){const {error}=await clearSupabase.from("clear_user_playlists").upsert(rows,{onConflict:"id"});if(error)console.warn("Could not sync Clear playlists",error);}};
 const safeCover=value=>/^blob:/i.test(String(value||""))?null:value;
 const esc=value=>String(value||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function show(name){Object.entries(views).forEach(([key,view])=>view?.classList.toggle("active-view",key===name));window.scrollTo({top:0,behavior:"smooth"});}
 document.querySelectorAll('[data-view="library"]').forEach(button=>button.addEventListener("click",()=>show("library")));
 $("#new-playlist-button")?.addEventListener("click",()=>openModal());
 $("#new-playlist-shortcut")?.addEventListener("click",()=>openModal());
 $("#edit-playlist-button")?.addEventListener("click",()=>{const item=playlists.find(x=>x.id===activeId);if(item)openModal(item);});
 $("#playlist-public-toggle")?.addEventListener("click",async()=>{
  const item=playlists.find(x=>x.id===activeId),button=$("#playlist-public-toggle");if(!item||!session||!button||button.disabled)return;
  const next=!item.is_public;button.disabled=true;button.textContent=next?"Making public…":"Making private…";
  const {data,error}=await clearSupabase.from("clear_user_playlists").update({is_public:next,updated_at:new Date().toISOString()}).eq("id",item.id).eq("user_id",session.user.id).select("id,is_public").single();
  button.disabled=false;
  if(error){button.textContent=item.is_public?"Public playlist · searchable":"Make playlist public";alert("Could not change playlist visibility: "+error.message);return;}
  item.is_public=!!data.is_public;openPlaylist(item.id);
 });
 const modal=$("#playlist-modal"),form=$("#playlist-form");
 if(modal&&form){
  const desc=$("#playlist-desc");
  const artLabel=document.createElement("label");artLabel.htmlFor="playlist-artwork";artLabel.textContent="Playlist artwork";
  const artInput=document.createElement("input");artInput.type="file";artInput.id="playlist-artwork";artInput.accept="image/png,image/jpeg,image/webp";
  const artPreview=document.createElement("div");artPreview.className="playlist-art-preview";artPreview.innerHTML='<span>No artwork selected</span>';
  desc?.insertAdjacentElement("afterend",artLabel);artLabel.insertAdjacentElement("afterend",artInput);artInput.insertAdjacentElement("afterend",artPreview);
  artInput.addEventListener("change",()=>{const file=artInput.files?.[0];artPreview.innerHTML=file?'<img src="'+URL.createObjectURL(file)+'" alt="Artwork preview">':'<span>No artwork selected</span>';});
 }
 function openModal(item){if(!session){window.open("auth.html?next="+encodeURIComponent("index.html"),"_blank","noopener");return;}$("#modal-title").textContent=item?"Edit playlist":"Create a playlist";$("#playlist-name").value=item?.name||"";$("#playlist-desc").value=item?.description||"";$("#playlist-modal").dataset.editing=item?.id||"";const input=$("#playlist-artwork");if(input)input.value="";const preview=$(".playlist-art-preview");if(preview)preview.innerHTML=item?.cover?'<img src="'+esc(item.cover)+'" alt="Current playlist artwork"><small>Choose a new image to replace it.</small>':'<span>No artwork selected</span>';$("#playlist-modal").showModal();}
 async function imageData(file){
  if(!file)return null;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Choose a JPG, PNG or WebP image.");
  if(file.size>12*1024*1024)throw new Error("Artwork must be 12 MB or smaller.");
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();
   const scale=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
   return canvas.toDataURL("image/webp",.82);
  }finally{URL.revokeObjectURL(url);}
 }
 form?.addEventListener("submit",async event=>{
  event.preventDefault();const name=$("#playlist-name").value.trim();if(!name)return;
  const submit=$("#save-playlist"),editing=modal.dataset.editing,old=playlists.find(x=>x.id===editing);submit.disabled=true;
  try{
   let cover=old?.cover||null;const file=$("#playlist-artwork")?.files?.[0];if(file)cover=await imageData(file);
   if(editing)playlists=playlists.map(item=>item.id===editing?{...item,name,description:$("#playlist-desc").value.trim(),cover}:item);
   else{const item={id:crypto.randomUUID(),name,description:$("#playlist-desc").value.trim(),cover,songs:[],is_public:false};if(pendingSong){item.songs.push({...pendingSong});pendingSong=null;}playlists.unshift(item);activeId=item.id;}
   persist();modal.close();render();if(activeId)openPlaylist(activeId);
  }catch(error){alert(error.message||"Unable to save playlist artwork.");}
  finally{submit.disabled=false;}
 });
 function render(){
  const side=$("#sidebar-playlists"),grid=$("#library-grid");
  if(side)side.innerHTML=playlists.map(item=>'<button class="nav-link playlist-nav" data-pid="'+esc(item.id)+'">'+(item.cover?'<img class="sidebar-playlist-art" src="'+esc(item.cover)+'" alt="">':musicIcon)+esc(item.name)+'</button>').join("")||'<div class="sidebar-empty">Your playlists will appear here.</div>';
  if(grid)grid.innerHTML=playlists.map(item=>'<button class="playlist-tile" data-pid="'+esc(item.id)+'"><span class="tile-cover">'+(item.cover?'<img src="'+esc(item.cover)+'" alt="">':musicIcon)+'</span><strong>'+esc(item.name)+'</strong><small>Playlist · '+(item.songs||[]).length+' songs</small></button>').join("")||'<div class="catalogue-empty">Your collection starts here.</div>';
  document.querySelectorAll("[data-pid]").forEach(button=>button.addEventListener("click",()=>openPlaylist(button.dataset.pid)));
 }
 $("#copy-playlist-share")?.addEventListener("click",async()=>{const value=$("#playlist-share-url")?.value;if(!value||value.startsWith("Make "))return;try{await navigator.clipboard.writeText(value);$("#copy-playlist-share").textContent="Copied";}catch(_){$("#playlist-share-url")?.select();document.execCommand("copy");}});
 $("#copy-playlist-embed")?.addEventListener("click",async()=>{const value=$("#playlist-embed-code")?.value;if(!value||value.startsWith("Make "))return;try{await navigator.clipboard.writeText(value);$("#copy-playlist-embed").textContent="Copied";}catch(_){$("#playlist-embed-code")?.select();document.execCommand("copy");}});
 function buildPlaylistEmbed(item){
  const url=new URL("public-playlist.html",location.href);url.searchParams.set("id",item.id);url.searchParams.set("embed","1");
  const transparent=$("#playlist-embed-transparent")?.checked;
  url.searchParams.set("bg",transparent?"transparent":($("#playlist-embed-bg")?.value||"#101010"));
  url.searchParams.set("text",$("#playlist-embed-text")?.value||"#eeeeee");
  url.searchParams.set("font",$("#playlist-embed-font")?.value||"DM Sans");
  return '<iframe src="'+url.href+'" title="Clear playlist: '+item.name.replace(/["<>]/g,"")+'" loading="lazy" allow="autoplay" style="width:100%;height:420px;border:0;border-radius:16px;"></iframe>';
 }
 ["#playlist-embed-bg","#playlist-embed-transparent","#playlist-embed-text","#playlist-embed-font"].forEach(selector=>$(selector)?.addEventListener("input",()=>{const item=playlists.find(x=>x.id===activeId),area=$("#playlist-embed-code");if(item?.is_public&&area)area.value=buildPlaylistEmbed(item);}));

 function openPlaylist(id){
  const item=playlists.find(x=>x.id===id);if(!item)return;activeId=id;
  $("#playlist-title").textContent=item.name;$("#playlist-description").textContent=item.description||"Your own collection.";$("#playlist-meta").textContent=(item.songs||[]).length+" songs";const publicToggle=$("#playlist-public-toggle");if(publicToggle){publicToggle.textContent=item.is_public?"Public playlist · searchable":"Make playlist public";publicToggle.setAttribute("aria-pressed",String(!!item.is_public));}
  const shareTools=$("#playlist-share-tools");
  if(shareTools){
   const shareUrl=new URL("public-playlist.html",location.href);shareUrl.searchParams.set("id",item.id);
   const urlInput=$("#playlist-share-url"),embedInput=$("#playlist-embed-code");
   const bgInput=$("#playlist-embed-bg"),transparentInput=$("#playlist-embed-transparent"),textInput=$("#playlist-embed-text"),fontInput=$("#playlist-embed-font");
   if(bgInput)bgInput.value="#101010";if(transparentInput)transparentInput.checked=false;if(textInput)textInput.value="#eeeeee";if(fontInput)fontInput.value="DM Sans";
   if(urlInput)urlInput.value=item.is_public?shareUrl.href:"Make this playlist public to share it.";
   if(embedInput)embedInput.value=item.is_public?buildPlaylistEmbed(item):"Make this playlist public to embed it."
   shareTools.hidden=!item.is_public;
  }
  const cover=$("#playlist-cover");cover.innerHTML=item.cover?'<img src="'+esc(item.cover)+'" alt="Playlist artwork">':musicIcon;
  const rows=(item.songs||[]).map((song,index)=>'<div class="song-row"><span class="song-number">'+(index+1)+'</span><button class="song-play" data-play="'+index+'" aria-label="Play '+esc(song.title)+'">'+playIcon+'</button><div class="song-cover">'+(safeCover(song.cover)?'<img src="'+esc(safeCover(song.cover))+'" alt="">':musicIcon)+'</div><div class="song-title"><strong>'+esc(song.title)+'</strong><span>'+esc(song.artist)+'</span></div><span class="song-album">'+esc(song.releaseLabel||"Demo")+'</span><span></span></div>').join("");
  $("#playlist-view .track-list").innerHTML='<div class="track-list-head"><span>#</span><span>Song</span><span>Artist</span><span>Release</span><span>'+clockIcon+'</span></div>'+(rows||'<div class="track-empty">Add songs to this playlist from the catalogue or an artist page.</div>');
  document.querySelectorAll("[data-play]").forEach(button=>button.addEventListener("click",async()=>{const track={...item.songs[Number(button.dataset.play)]};if(track.audioPath&&window.clearSupabase){const {data,error}=await clearSupabase.storage.from("clear-user-audio").createSignedUrl(track.audioPath,3600);if(error){alert("Could not open this imported audio.");return;}track.audioUrl=data.signedUrl;}if(track.youtubeUrl){window.open(track.youtubeUrl,"_blank","noopener,noreferrer");return;}window.clearPlayer?.play(track);}));
  (item.songs||[]).forEach(async(song,index)=>{if(!song.packagePath||!window.clearDemAudio?.inspect)return;const assets=await window.clearDemAudio.inspect(song).catch(()=>null);if(!assets?.cover)return;song.cover=assets.cover;const target=document.querySelectorAll("#playlist-view .song-row .song-cover")[index];if(target)target.innerHTML='<img src="'+esc(assets.cover)+'" alt="">';});
  show("playlist");
 }
 const picker=document.createElement("dialog");picker.className="modal playlist-picker";picker.innerHTML='<form method="dialog"><button class="modal-close" aria-label="Close"><svg><use href="images/icons.svg#i-close"></use></svg></button><h2>Add to playlist</h2><div class="playlist-picker-list"></div><button type="button" class="outline-button" id="picker-create">Create a new playlist</button></form>';document.body.append(picker);
 function choose(track){
  if(!session){location.href="auth.html?next="+encodeURIComponent("index.html");return;}if(!track)return;pendingSong={...track,lyrics:Array.isArray(track.lyrics)?track.lyrics:[]};
  const list=picker.querySelector(".playlist-picker-list");
  list.innerHTML=playlists.map(item=>'<button type="button" class="playlist-picker-item" data-pick="'+esc(item.id)+'">'+(item.cover?'<img src="'+esc(item.cover)+'" alt="">':musicIcon)+'<span>'+esc(item.name)+'</span></button>').join("")||'<p class="track-empty">You have not created a playlist yet.</p>';
  list.querySelectorAll("[data-pick]").forEach(button=>button.addEventListener("click",()=>{addToPlaylist(button.dataset.pick);picker.close();}));
  $("#picker-create").onclick=()=>{picker.close();openModal();};
  picker.showModal();
 }
 function addToPlaylist(id){
  if(!session){location.href="auth.html?next="+encodeURIComponent("index.html");return;}const item=playlists.find(x=>x.id===id);if(!item||!pendingSong)return;
  item.songs=item.songs||[];
  if(!item.songs.some(song=>song.id===pendingSong.id&&song.title===pendingSong.title))item.songs.push({...pendingSong,cover:safeCover(pendingSong.cover)});
  persist();render();if(activeId===id)openPlaylist(id);pendingSong=null;
 }
 window.clearPlaylists={choose,addToPlaylist,list:()=>playlists};
 window.addEventListener("clear:add-song",event=>choose(event.detail));
 const topbar=$(".topbar");if(topbar&&!$("#mobile-create-playlist")){const b=document.createElement("button");b.id="mobile-create-playlist";b.className="outline-button mobile-create-playlist";b.type="button";b.setAttribute("aria-label","Create playlist");b.innerHTML=plusIcon;b.addEventListener("click",()=>openModal());topbar.append(b);}
 async function renderAccount(activeSession){
  const revision=++accountRevision;
  session=activeSession||null;
  if(!session){
   playlists=[];render();
   const login=$("#login-link");if(login)login.hidden=false;
   const accountButton=$("#account-button");if(accountButton)accountButton.hidden=true;
   const sideAccount=$("#sidebar-account");if(sideAccount){sideAccount.textContent="Log in";sideAccount.href="auth.html";}
   const welcomeCopy=$(".welcome-block p");if(welcomeCopy)welcomeCopy.textContent="A place for the songs and artists you come back to.";
   return;
  }
  const user=session.user;
  const [profileResult,clearProfileResult]=await Promise.all([
   clearSupabase.from("profiles").select("display_name,username").eq("id",user.id).maybeSingle(),
   clearSupabase.from("clear_user_profiles").select("display_name,avatar_url").eq("user_id",user.id).maybeSingle()
  ]);
  if(revision!==accountRevision)return;
  const profile=profileResult.data,clearProfile=clearProfileResult.data;
  const label=clearProfile?.display_name||profile?.display_name||profile?.username||user.email?.split("@")[0]||"Account";
  const login=$("#login-link");if(login)login.hidden=true;
  const accountButton=$("#account-button");if(accountButton){accountButton.hidden=false;accountButton.innerHTML=clearProfile?.avatar_url?'<img src="'+esc(clearProfile.avatar_url)+'" alt="">':esc(label[0].toUpperCase());}
  const accountLabel=$("#account-label");if(accountLabel)accountLabel.textContent=label;
  const sideAccount=$("#sidebar-account");if(sideAccount){sideAccount.textContent=label;sideAccount.href="account-settings.html";}
  const welcomeCopy=$(".welcome-block p");if(welcomeCopy)welcomeCopy.textContent="Welcome back, "+label+". Your music is right where you left it.";
  const {data:rows,error}=await clearSupabase.from("clear_user_playlists").select("id,name,description,cover,songs,is_public,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false});
  if(revision!==accountRevision)return;
  if(error)console.warn("Could not load Clear playlists",error);
  playlists=(rows||[]).map(row=>({...row,songs:Array.isArray(row.songs)?row.songs:[],is_public:!!row.is_public}));
  render();
 }
 let accountRevision=0;
 if(window.clearSupabase){
  window.clearAppAuthSubscription?.unsubscribe?.();
  clearSupabase.auth.getSession().then(({data,error})=>{
   if(error)console.warn("Clear session restore:",error);
   renderAccount(data?.session||null);
  }).catch(error=>console.warn("Clear session restore:",error));
  const {data:{subscription}}=clearSupabase.auth.onAuthStateChange((_event,nextSession)=>{
   // Supabase auth callbacks must stay synchronous. Defer UI/database work until
   // after the callback returns; never call getSession() from inside this lock.
   Promise.resolve().then(()=>renderAccount(nextSession||null));
  });
  window.clearAppAuthSubscription=subscription;
 }
});