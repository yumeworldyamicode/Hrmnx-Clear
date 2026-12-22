document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.clearSupabase,$=s=>document.querySelector(s),form=$("#import-form"),status=$("#import-status");
 if(!db)return;
 let session=null;
 try{
  const {data,error}=await db.auth.getSession();
  if(error)throw error;
  session=data?.session||null;
 }catch(error){
  console.warn("Clear import session restore:",error);
  if(status){status.textContent="Your sign-in is still being restored. Please wait a moment and try again.";status.style.color="#e99";}
  return;
 }
 if(!session){location.href="auth.html?next="+encodeURIComponent("import.html");return;}
 const uid=session.user.id;let folders=[],releases=[],imports=[],artists=[],subunits=[],activeFolder=null;
 const login=$("#login-link"),accountButton=$("#account-button"),accountMenu=$("#account-menu"),accountLabel=$("#account-label"),sideAccount=$("#sidebar-account");
 const profileLabel=session.user.email?.split("@")[0]||"Account";
 if(login)login.hidden=true;
 if(accountButton){accountButton.hidden=false;accountButton.textContent=profileLabel.charAt(0).toUpperCase();}
 if(accountLabel)accountLabel.textContent=profileLabel;
 if(sideAccount){sideAccount.textContent=profileLabel;sideAccount.href="account-settings.html";}
 accountButton?.addEventListener("click",()=>{if(accountMenu)accountMenu.hidden=!accountMenu.hidden;});
 document.addEventListener("click",event=>{if(accountMenu&&!event.target.closest(".account-area"))accountMenu.hidden=true;});
 $("#logout-button")?.addEventListener("click",async()=>{
  const button=$("#logout-button");if(button)button.disabled=true;
  const {error}=await db.auth.signOut();
  if(error){if(button)button.disabled=false;alert("Could not log out. Please try again.");return;}
  location.href="auth.html?next="+encodeURIComponent("import.html");
 });
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const slug=v=>String(v||"artist").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)||"artist";
 const say=(message,error=false)=>{status.textContent=message;status.style.color=error?"#e99":"#aaa";};
 const publicUrl=(bucket,path)=>db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
 async function upload(file,bucket,folder){
  if(!file)return null;
  const max=bucket==="clear-user-audio"?50:12;
  if(file.size>max*1024*1024)throw new Error("File must be "+max+" MB or smaller.");
  const allowed=bucket==="clear-user-audio"?/^audio\//.test(file.type):["image/jpeg","image/png","image/webp"].includes(file.type);
  if(!allowed)throw new Error(bucket==="clear-user-audio"?"Choose an audio file.":"Choose a JPG, PNG or WebP image.");
  const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");
  const path=uid+"/"+folder+"/"+crypto.randomUUID()+"."+ext;
  const {error}=await db.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;
  return bucket==="clear-user-audio"?path:publicUrl(bucket,path);
 }
 const lyricsFile=$("#lyrics-file");lyricsFile?.addEventListener("change",async()=>{const file=lyricsFile.files?.[0];if(!file)return;if(file.size>1024*1024){say("LRC files must be 1 MB or smaller.",true);lyricsFile.value="";return;}$("#import-form textarea[name=lyrics_lrc]").value=await file.text();say("Lyrics loaded from "+file.name+".");});
 function parseLrc(value){return String(value||"").split(/\r?\n/).flatMap(line=>{const m=[...line.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];const text=line.replace(/\[[^\]]+\]/g,"").trim();return m.filter(()=>text).map(x=>({time:Number(x[1])*60+Number(x[2])+Number("0."+(x[3]||"0")),text}));});}
 async function load(){
  const [f,r,i,a,s]=await Promise.all([
   db.from("clear_user_folders").select("*").eq("user_id",uid).order("created_at"),
   db.from("clear_user_releases").select("*").eq("user_id",uid).order("created_at",{ascending:false}),
   db.from("clear_user_imports").select("*").eq("user_id",uid).order("created_at",{ascending:false}),
   db.from("clear_user_artists").select("*").eq("user_id",uid).order("name"),
   db.from("clear_user_artist_subunits").select("*").eq("user_id",uid).order("name")
  ]);
  const failed=[f,r,i,a,s].find(x=>x.error);if(failed)throw failed.error;
  folders=f.data||[];releases=r.data||[];imports=i.data||[];artists=a.data||[];subunits=s.data||[];
  render();
 }
 function render(){
  const folderSelect=$("#folder-select"),releaseSelect=$("#release-select");
  folderSelect.innerHTML='<option value="">No folder</option>'+folders.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join("");
  releaseSelect.innerHTML='<option value="">Keep as an individual import</option>'+releases.map(x=>'<option value="'+x.id+'">'+esc(x.title)+' · '+esc(x.release_type)+'</option>').join("");
  $("#folder-list").innerHTML='<button class="folder-chip '+(!activeFolder?"active":"")+'" data-folder="">All imports</button>'+folders.map(x=>'<button class="folder-chip '+(activeFolder===x.id?"active":"")+'" data-folder="'+x.id+'">'+esc(x.name)+'</button>').join("");
  $("#folder-list").querySelectorAll("[data-folder]").forEach(b=>b.onclick=()=>{activeFolder=b.dataset.folder||null;renderImports();$("#folder-list").querySelectorAll(".folder-chip").forEach(x=>x.classList.toggle("active",x.dataset.folder===(activeFolder||"")));});
  renderImports();
  $("#release-list").innerHTML=releases.map(x=>{const parent=artists.find(a=>a.id===x.artist_id),unit=subunits.find(s=>s.id===x.subunit_id),credit=unit&&parent?parent.name+" "+unit.name:parent?.name||"No artist page";return '<article class="studio-card">'+(x.cover_url?'<img src="'+esc(x.cover_url)+'" alt="">':'<img alt="" src="images/clear.svg">')+'<div class="studio-card-copy"><strong>'+esc(x.title)+'</strong><span>'+esc(x.release_type)+' · '+esc(credit)+' · '+imports.filter(s=>s.release_id===x.id).length+' songs</span></div><button data-edit-release="'+x.id+'">Edit</button></article>';}).join("")||'<div class="catalogue-empty">No personal releases yet.</div>';
  $("#artist-list").innerHTML=artists.map(x=>'<article class="studio-card">'+(x.avatar_url?'<img src="'+esc(x.avatar_url)+'" alt="">':'<img src="images/clear.svg" alt="">')+'<div class="studio-card-copy"><strong>'+esc(x.name)+'</strong><span>'+esc(x.artist_type)+(x.artist_type==="group"?" · Group profile":" · Artist profile")+'</span></div><a href="custom-artist.html?slug='+encodeURIComponent(x.slug)+'">View page</a><button data-edit-artist="'+x.id+'">Edit</button><button data-relate-artist="'+x.id+'">'+(x.artist_type==="group"?"Subunits":"Aliases")+'</button></article>').join("")||'<div class="catalogue-empty">Create your first artist identity.</div>';
  $("#artist-list").querySelectorAll("[data-edit-artist]").forEach(b=>b.onclick=()=>editArtist(b.dataset.editArtist));
  $("#artist-list").querySelectorAll("[data-relate-artist]").forEach(b=>b.onclick=()=>addRelation(b.dataset.relateArtist));
  $("#release-list").querySelectorAll("[data-edit-release]").forEach(b=>b.onclick=()=>editRelease(b.dataset.editRelease));
 }
 function renderImports(){
  const rows=imports.filter(x=>!activeFolder||x.folder_id===activeFolder);
  $("#import-list").innerHTML=rows.map(x=>'<article class="import-row">'+(x.cover_url?'<img src="'+esc(x.cover_url)+'" alt="">':'<img src="images/clear.svg" alt="">')+'<div class="import-row-copy"><strong>'+esc(x.title)+'</strong><span>'+esc((x.artists||[]).join(", "))+' · '+(x.source_type==="youtube"?"YouTube link":"Uploaded audio")+(x.folder_id?" · "+esc(folders.find(f=>f.id===x.folder_id)?.name||"Folder"):"")+'</span></div><button data-play-import="'+x.id+'">Play</button><button data-add-import="'+x.id+'">Add to playlist</button><button data-delete-import="'+x.id+'">Delete</button></article>').join("")||'<div class="catalogue-empty">No imports in this folder yet.</div>';
  $("#import-list").querySelectorAll("[data-play-import]").forEach(b=>b.onclick=()=>playImport(b.dataset.playImport));
  $("#import-list").querySelectorAll("[data-add-import]").forEach(b=>b.onclick=()=>addToPlaylist(b.dataset.addImport));
  $("#import-list").querySelectorAll("[data-delete-import]").forEach(b=>b.onclick=()=>deleteImport(b.dataset.deleteImport));
 }
 async function playImport(id){
  const item=imports.find(x=>x.id===id);if(!item)return;
  if(item.source_type==="youtube"){if(item.youtube_url)window.open(item.youtube_url,"_blank","noopener,noreferrer");return;}
  const {data,error}=await db.storage.from("clear-user-audio").createSignedUrl(item.audio_path,3600);if(error){alert("Could not open this audio file.");return;}
  const track={id:item.id,title:item.title,artist:(item.artists||[]).join(", "),cover:item.cover_url,audioUrl:data.signedUrl,lyrics:parseLrc(item.lyrics_lrc),releaseLabel:"Import"};
  window.clearPlayer?.play(track);
 }
 async function addToPlaylist(id){
  const item=imports.find(x=>x.id===id);if(!item)return;
  const {data:lists,error}=await db.from("clear_user_playlists").select("id,name,songs,is_public").eq("user_id",uid).order("updated_at",{ascending:false});
  if(error){alert("Could not load your playlists. "+error.message);return;}
  if(!lists?.length){alert("Create a playlist in Your library first.");return;}
  openDialog("Add to playlist",'<label>Choose playlist<select name="playlist_id" required>'+lists.map(p=>'<option value="'+p.id+'">'+esc(p.name)+(p.is_public?' · Public':'')+'</option>').join("")+'</select></label>',async f=>{
   const target=lists.find(p=>p.id===f.get("playlist_id"));if(!target)return;
   const songs=Array.isArray(target.songs)?target.songs:[];
   if(!songs.some(x=>x.importId===item.id))songs.push({id:item.id,importId:item.id,title:item.title,artist:(item.artists||[]).join(", "),cover:item.cover_url||null,audioPath:item.audio_path||null,sourceType:item.source_type,youtubeUrl:item.youtube_url||null,lyrics:parseLrc(item.lyrics_lrc),releaseLabel:"Import"});
   const {error}=await db.from("clear_user_playlists").update({songs,updated_at:new Date().toISOString()}).eq("id",target.id).eq("user_id",uid);if(error)throw error;
  });
 }
 async function deleteImport(id){
  const item=imports.find(x=>x.id===id);if(!item)return;
  if(!confirm("Remove this song from your library? Any playlist copies will remain available."))return;
  const {error}=await db.from("clear_user_imports").delete().eq("id",id).eq("user_id",uid);
  if(error){alert(error.message);return;}
  if(item.audio_path){
   const {data:lists,error:playlistError}=await db.from("clear_user_playlists").select("songs").eq("user_id",uid);
   const stillUsed=!playlistError&&(lists||[]).some(list=>(Array.isArray(list.songs)?list.songs:[]).some(song=>(song.audioPath||song.audio_path)===item.audio_path));
   if(!playlistError&&!stillUsed){const {error:storageError}=await db.storage.from("clear-user-audio").remove([item.audio_path]);if(storageError)console.warn("Could not remove unused import audio:",storageError);}
   else if(playlistError){alert("The import was removed from your library, but its audio file was kept because playlist references could not be checked.");}
  }
  await load();
 }
 $("#source-type").onchange=()=>{const yt=$("#source-type").value==="youtube";$("#audio-field").hidden=yt;$("#youtube-field").hidden=!yt;$("#audio-file").required=!yt;$("#youtube-url").required=yt;};
 $("#release-select").onchange=()=>{$("#release-cover-choice").hidden=!$("#release-select").value;};
 form.onsubmit=async e=>{
  e.preventDefault();const fd=new FormData(form),title=String(fd.get("title")||"").trim(),names=String(fd.get("artists")||"").split(",").map(x=>x.trim()).filter(Boolean),source=String(fd.get("source_type"));
  if(!title||!names.length){say("Add a title and at least one artist.",true);return;}
  const save=$("#save-import");save.disabled=true;save.textContent="Saving…";say("");
  try{
   let audioPath=null,coverUrl=null,youtubeUrl=null;
   if(source==="upload"){const file=$("#audio-file").files[0];if(!file)throw new Error("Choose an audio file to upload.");audioPath=await upload(file,"clear-user-audio","tracks");}
   else{youtubeUrl=String(fd.get("youtube_url")||"").trim();const u=new URL(youtubeUrl);if(!["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtu.be"].includes(u.hostname))throw new Error("Enter a valid YouTube video URL.");}
   coverUrl=await upload($("#import-form input[name=cover]").files[0],"clear-user-artwork","covers");
   const releaseId=String(fd.get("release_id")||"")||null;
   const {error}=await db.from("clear_user_imports").insert({user_id:uid,title,artists:names,cover_url:coverUrl,audio_path:audioPath,source_type:source,youtube_url:youtubeUrl,lyrics_lrc:String(fd.get("lyrics_lrc")||"").trim()||null,folder_id:String(fd.get("folder_id")||"")||null,release_id:releaseId});
   if(error)throw error;
   if(releaseId&&coverUrl&&fd.get("release_cover_choice")==="song"){const {error:coverError}=await db.from("clear_user_releases").update({cover_url:coverUrl,updated_at:new Date().toISOString()}).eq("id",releaseId).eq("user_id",uid);if(coverError)throw coverError;}
   form.reset();$("#source-type").dispatchEvent(new Event("change"));$("#release-cover-choice").hidden=true;await load();say("Song saved to your library.");
  }catch(error){say(error.message||"Unable to save this song.",true);}
  finally{save.disabled=false;save.textContent="Save song";}
 };
 const dialog=$("#simple-dialog"),fields=$("#dialog-fields"),dform=$("#simple-form");
 function openDialog(title,markup,handler){$("#dialog-title").textContent=title;fields.innerHTML=markup;dialog.dataset.kind=title;dialog.showModal();dform.onsubmit=async e=>{e.preventDefault();const b=dform.querySelector('button[type="submit"],input[type="submit"],button:not([type])');if(b)b.disabled=true;try{await handler(new FormData(dform));dialog.close();await load();}catch(err){alert(err.message||"Could not save.");}finally{if(b)b.disabled=false;}};}
 $("#dialog-close").onclick=$("#dialog-cancel").onclick=()=>dialog.close();
 $("#new-folder").onclick=()=>openDialog("New folder",'<label>Folder name<input name="name" maxlength="80" required></label>',async f=>{const {error}=await db.from("clear_user_folders").insert({user_id:uid,name:String(f.get("name")).trim()});if(error)throw error;});
 function releaseArtistOptions(selectedArtistId=null,selectedSubunitId=null){return '<option value="">No artist page</option>'+artists.map(a=>'<option value="artist:'+a.id+'" '+(!selectedSubunitId&&selectedArtistId===a.id?"selected":"")+'>'+esc(a.name)+'</option>'+subunits.filter(s=>s.parent_artist_id===a.id).map(s=>'<option value="subunit:'+s.id+'" '+(selectedSubunitId===s.id?"selected":"")+'>'+esc(a.name+' '+s.name)+'</option>').join("")).join("");}
  function releaseArtistSelection(value){if(String(value||"").startsWith("subunit:")){const unit=subunits.find(s=>s.id===String(value).slice(8));return unit?{artist_id:unit.parent_artist_id,subunit_id:unit.id}:{artist_id:null,subunit_id:null};}return{artist_id:String(value||"").startsWith("artist:")?String(value).slice(7)||null:null,subunit_id:null};}
  $("#new-release").onclick=()=>openDialog("Create release",'<label>Release title<input name="title" maxlength="120" required></label><label>Release type<select name="release_type"><option value="album">Album</option><option value="single">Single</option><option value="ep">EP</option></select></label><label>Artist / subunit<select name="artist_selection">'+releaseArtistOptions()+'</select><small>Subunit options use the parent name followed by the subunit name, such as LOONA yyxy.</small></label><label>Release cover<input name="cover" type="file" accept="image/png,image/jpeg,image/webp"></label>',async f=>{const cover=await upload(f.get("cover"),"clear-user-artwork","releases"),artist=releaseArtistSelection(f.get("artist_selection"));const {error}=await db.from("clear_user_releases").insert({user_id:uid,title:String(f.get("title")).trim(),release_type:f.get("release_type"),...artist,cover_url:cover});if(error)throw error;});
  async function editRelease(id){const x=releases.find(r=>r.id===id);if(!x)return;openDialog("Edit release",'<label>Release title<input name="title" value="'+esc(x.title)+'" required></label><label>Release type<select name="release_type"><option value="album" '+(x.release_type==="album"?"selected":"")+' >Album</option><option value="single" '+(x.release_type==="single"?"selected":"")+' >Single</option><option value="ep" '+(x.release_type==="ep"?"selected":"")+' >EP</option></select></label><label>Artist / subunit<select name="artist_selection">'+releaseArtistOptions(x.artist_id,x.subunit_id)+'</select><small>Subunit options use the parent name followed by the subunit name, such as LOONA yyxy.</small></label><label>Replace cover<input name="cover" type="file" accept="image/png,image/jpeg,image/webp"></label>',async f=>{const cover=await upload(f.get("cover"),"clear-user-artwork","releases"),artist=releaseArtistSelection(f.get("artist_selection"));const {error}=await db.from("clear_user_releases").update({title:String(f.get("title")).trim(),release_type:f.get("release_type"),...artist,...(cover?{cover_url:cover}:{}),updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",uid);if(error)throw error;});}
  $("#new-artist").onclick=()=>openDialog("Create artist",'<label>Artist or group name<input name="name" maxlength="100" required></label><label>Type<select name="artist_type"><option value="soloist">Soloist</option><option value="group">Group</option><option value="producer">Producer</option></select></label><label>Bio<textarea name="bio" maxlength="1200"></textarea></label><label>Profile picture<input name="avatar" type="file" accept="image/png,image/jpeg,image/webp"></label><label>Banner<input name="banner" type="file" accept="image/png,image/jpeg,image/webp"></label>',async f=>{const name=String(f.get("name")).trim(),avatar=await upload(f.get("avatar"),"clear-user-artwork","artists"),banner=await upload(f.get("banner"),"clear-user-artwork","banners");const {error}=await db.from("clear_user_artists").insert({user_id:uid,name,slug:slug(name),artist_type:f.get("artist_type"),bio:String(f.get("bio")||""),avatar_url:avatar,banner_url:banner});if(error)throw error;});
 async function editArtist(id){const x=artists.find(a=>a.id===id);if(!x)return;openDialog("Edit artist",'<label>Artist name<input name="name" value="'+esc(x.name)+'" maxlength="100" required></label><label>Type<select name="artist_type"><option value="soloist">Soloist</option><option value="group">Group</option><option value="producer">Producer</option></select></label><label>Bio<textarea name="bio" maxlength="1200">'+esc(x.bio)+'</textarea></label><label>Profile picture<input name="avatar" type="file" accept="image/png,image/jpeg,image/webp"></label><label>Banner<input name="banner" type="file" accept="image/png,image/jpeg,image/webp"></label>',async f=>{const avatar=await upload(f.get("avatar"),"clear-user-artwork","artists"),banner=await upload(f.get("banner"),"clear-user-artwork","banners"),name=String(f.get("name")).trim(),{error}=await db.from("clear_user_artists").update({name,slug:slug(name),artist_type:f.get("artist_type"),bio:String(f.get("bio")||""),...(avatar?{avatar_url:avatar}:{}),...(banner?{banner_url:banner}:{}),updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",uid);if(error)throw error;});}
 async function addRelation(id){const a=artists.find(x=>x.id===id);if(!a)return;const isGroup=a.artist_type==="group";openDialog(isGroup?"Add subunit":"Add artist alias",'<label>'+(isGroup?"Subunit name":"Alias name")+'<input name="name" required maxlength="100"></label>'+(isGroup?'<label>Profile picture<input name="avatar" type="file" accept="image/png,image/jpeg,image/webp"></label>':""),async f=>{const name=String(f.get("name")).trim();if(isGroup){const avatar=await upload(f.get("avatar"),"clear-user-artwork","subunits"),{error}=await db.from("clear_user_artist_subunits").insert({user_id:uid,parent_artist_id:id,name,avatar_url:avatar});if(error)throw error;}else{const {error}=await db.from("clear_user_artist_aliases").insert({user_id:uid,artist_id:id,name});if(error)throw error;}});}
 document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".import-panel").forEach(x=>x.classList.toggle("active",x.id==="tab-"+b.dataset.tab));});
 try{await load();}catch(error){say("Your import library needs its database migration applied before it can load: "+error.message,true);$("#import-list").innerHTML='<div class="catalogue-empty">Database setup required. See the migration in supabase/migrations.</div>';}
 $("#source-type").dispatchEvent(new Event("change"));
});
