document.addEventListener("DOMContentLoaded",()=>{
 const $=s=>document.querySelector(s),views={home:$("#home-view"),library:$("#library-view"),playlist:$("#playlist-view")};
 let playlists=JSON.parse(localStorage.getItem("clear-playlists")||"[]"),activeId=null;
 const musicIcon='<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>',playIcon='<svg aria-hidden="true"><use href="images/icons.svg#i-play"></use></svg>',clockIcon='<svg aria-hidden="true"><use href="images/icons.svg#i-clock"></use></svg>';
 function show(name){Object.entries(views).forEach(([key,view])=>view?.classList.toggle("active-view",key===name));window.scrollTo({top:0,behavior:"smooth"});}
 document.querySelectorAll('[data-view="library"]').forEach(button=>button.addEventListener("click",()=>show("library")));
 $("#new-playlist-button")?.addEventListener("click",()=>openModal());
 $("#new-playlist-shortcut")?.addEventListener("click",()=>openModal());
 $("#edit-playlist-button")?.addEventListener("click",()=>{const playlist=playlists.find(item=>item.id===activeId);if(playlist)openModal(playlist);});
 function openModal(playlist){$("#modal-title").textContent=playlist?"Edit playlist":"Create a playlist";$("#playlist-name").value=playlist?.name||"";$("#playlist-desc").value=playlist?.description||"";$("#playlist-modal").dataset.editing=playlist?.id||"";$("#playlist-modal").showModal();}
 $("#playlist-form")?.addEventListener("submit",event=>{
  event.preventDefault();const name=$("#playlist-name").value.trim();if(!name)return;
  const description=$("#playlist-desc").value.trim(),editing=$("#playlist-modal").dataset.editing;
  if(editing)playlists=playlists.map(item=>item.id===editing?{...item,name,description}:item);
  else{const playlist={id:crypto.randomUUID(),name,description,songs:[]};playlists.unshift(playlist);activeId=playlist.id;}
  localStorage.setItem("clear-playlists",JSON.stringify(playlists));$("#playlist-modal").close();render();if(activeId)openPlaylist(activeId);
 });
 function render(){
  const side=$("#sidebar-playlists"),grid=$("#library-grid");
  if(side)side.innerHTML=playlists.map(item=>'<button class="nav-link playlist-nav" data-pid="'+item.id+'">'+musicIcon+escape(item.name)+'</button>').join("")||'<div class="sidebar-empty">Your playlists will appear here.</div>';
  if(grid)grid.innerHTML=playlists.map(item=>'<button class="playlist-tile" data-pid="'+item.id+'"><span class="tile-cover">'+musicIcon+'</span><strong>'+escape(item.name)+'</strong><small>Playlist · '+item.songs.length+' songs</small></button>').join("")||'<div class="catalogue-empty">Your collection starts here.</div>';
  document.querySelectorAll("[data-pid]").forEach(button=>button.addEventListener("click",()=>openPlaylist(button.dataset.pid)));
 }
 function openPlaylist(id){
  const playlist=playlists.find(item=>item.id===id);if(!playlist)return;activeId=id;
  $("#playlist-title").textContent=playlist.name;$("#playlist-description").textContent=playlist.description||"Your own collection.";$("#playlist-meta").textContent=playlist.songs.length+" songs";
  const rows=playlist.songs.map((song,index)=>'<div class="song-row"><span class="song-number">'+(index+1)+'</span><button class="song-play" data-play="'+index+'" aria-label="Play '+escape(song.title)+'">'+playIcon+'</button><div class="song-cover">'+musicIcon+'</div><div class="song-title"><strong>'+escape(song.title)+'</strong><span>'+escape(song.artist)+'</span></div><span class="song-album">'+escape(song.releaseLabel|| (song.packagePath?"Demo":"Release"))+'</span><span></span></div>').join("");
  document.querySelector("#playlist-view .track-list").innerHTML='<div class="track-list-head"><span>#</span><span>Song</span><span>Artist</span><span>Release</span><span>'+clockIcon+'</span></div>'+(rows||'<div class="track-empty">Add songs to this playlist from an artist page.</div>');
  document.querySelectorAll("[data-play]").forEach(button=>button.addEventListener("click",()=>window.clearPlayer?.play(playlist.songs[Number(button.dataset.play)])));
  show("playlist");
 }
 function escape(value){return String(value||"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
 window.addEventListener("clear:add-song",event=>{
  const playlist=playlists[0];if(!playlist){openModal();return;}
  if(!playlist.songs.some(song=>song.id===event.detail.id)){playlist.songs.push(event.detail);localStorage.setItem("clear-playlists",JSON.stringify(playlists));render();}
 });
 async function account(){
  if(!window.clearSupabase)return;
  const {data}=await clearSupabase.auth.getSession();if(!data.session)return;
  const user=data.session.user,{data:profile}=await clearSupabase.from("profiles").select("display_name,username").eq("id",user.id).maybeSingle();
  const label=profile?.display_name||profile?.username||"Account";
  $("#login-link").hidden=true;$("#account-button").hidden=false;$("#account-button").textContent=label[0].toUpperCase();$("#account-label").textContent=label;$("#sidebar-account").textContent=label;
 }
 $("#account-button")?.addEventListener("click",()=>$("#account-menu").hidden=!$("#account-menu").hidden);
 $("#logout-button")?.addEventListener("click",async()=>{await clearSupabase.auth.signOut();location.reload();});
 render();account();if(window.clearSupabase)clearSupabase.auth.onAuthStateChange(()=>account());
});
