document.addEventListener("DOMContentLoaded",async()=>{
 const $=s=>document.querySelector(s),esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const input=$("#clear-search"),box=$("#search-results");let timer=0,all=null;
 async function load(){
  if(all)return all;
  const [home,verified,artistRows,songs,releases,demos,profiles,ocoReleases,publicPlaylists]=await Promise.all([
   clearSupabase.from("artists").select("id,artist_name:name,slug,artist_type:in_home_artist_type,avatar_url").eq("is_in_home_artist",true).eq("in_home_is_active",true).order("name"),
   clearSupabase.from("in_music_verified_artists").select("user_id,artist_name").eq("verified",true),
   clearSupabase.from("artists").select("id,name,slug,description,avatar_url"),
   clearSupabase.from("in_music_home_songs").select("id,title,artist_id,release_id,dem_slug,synced_lyrics,oco_track_id,oco_release_id"),
   clearSupabase.from("in_music_home_releases").select("id,title,artist_id,release_type,release_date,cover_url,description"),
   clearSupabase.from("indesign_dems").select("slug,title,artist,package_path,cover_path").eq("is_public",true).eq("visibility","public"),
   clearSupabase.from("in_music_public_profiles").select("user_id,display_name,avatar_url,bio"),
   clearSupabase.from("oco_releases").select("id,title,artist_id,release_type,release_date,cover_path,description").eq("status","distributed"),
   clearSupabase.from("clear_user_playlists").select("id,name,description,cover,songs,is_public").eq("is_public",true).order("updated_at",{ascending:false}).limit(100)
  ]);
  const artists=new Map();
  const ocoReleaseMap=new Map((ocoReleases.data||[]).map(r=>[String(r.id),r]));(home.data||[]).forEach(a=>artists.set(a.slug,{id:a.id,name:a.artist_name,slug:a.slug,type:a.artist_type,avatar:a.avatar_url}));
  (artistRows.data||[]).forEach(a=>{if(!artists.has(a.slug))artists.set(a.slug,{id:a.id,name:a.name,slug:a.slug,avatar:a.avatar_url});});
  const byId=new Map([...artists.values()].map(a=>[a.id,a]));
  (verified.data||[]).forEach(v=>{const slug=v.artist_name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");if(!artists.has(slug))artists.set(slug,{name:v.artist_name,slug});});
  const tracks=(songs.data||[]).map(s=>{const a=byId.get(s.artist_id),d=(demos.data||[]).find(x=>x.slug===s.dem_slug),r=(releases.data||[]).find(x=>x.id===s.release_id),oco=ocoReleaseMap.get(String(s.oco_release_id));return a?{id:s.id,title:s.title,artist:a.name,artistSlug:a.slug,ocoTrackId:s.oco_track_id||null,ocoReleaseId:s.oco_release_id||null,packagePath:d?.package_path||null,demSlug:d?.slug||null,cover:d?.cover_path?clearSupabase.storage.from("in-music-artwork").getPublicUrl(d.cover_path).data.publicUrl:r?.cover_url||(oco?.cover_path?clearSupabase.storage.from("in-music-artwork").getPublicUrl(oco.cover_path).data.publicUrl:null),lyrics:Array.isArray(s.synced_lyrics)?s.synced_lyrics:[],releaseLabel:d?"Demo":oco?(({single:"Single",ep:"EP",album:"Album"})[oco.release_type]||"Release"):r?.release_type||"Release"}:null;}).filter(Boolean);
  for(const d of demos.data||[]){const a=[...artists.values()].find(x=>x.name.toLowerCase()===String(d.artist||"").toLowerCase());if(!a||tracks.some(t=>t.title.toLowerCase()===d.title.toLowerCase()&&t.artistSlug===a.slug))continue;tracks.push({id:d.slug,title:d.title,artist:a.name,artistSlug:a.slug,packagePath:d.package_path,demSlug:d.slug,cover:d.cover_path?clearSupabase.storage.from("in-music-artwork").getPublicUrl(d.cover_path).data.publicUrl:null,lyrics:[],releaseLabel:"Demo"});}
  all={artists:[...artists.values()],tracks,publicPlaylists:publicPlaylists.data||[],releases:[...(releases.data||[]).map(r=>({...r,kind:"release"})),...(ocoReleases.data||[]).map(r=>({...r,kind:"oco-release",cover_url:r.cover_path?clearSupabase.storage.from("in-music-artwork").getPublicUrl(r.cover_path).data.publicUrl:null}))]};return all;
 }
 function render(query){
  const q=query.trim().toLowerCase();if(!q){box.innerHTML='<div class="catalogue-empty">Enter a name, song or artist to get started.</div>';return;}
  load().then(data=>{
   const artistResults=data.artists.filter(a=>(a.name||"").toLowerCase().includes(q));
   const trackResults=data.tracks.filter(t=>(t.title+" "+t.artist).toLowerCase().includes(q));
   const releaseResults=data.releases.filter(r=>(r.title+" "+(r.release_type||"")).toLowerCase().includes(q));
   const playlistResults=(data.publicPlaylists||[]).filter(p=>(p.name+" "+(p.description||"")).toLowerCase().includes(q));
   let html="";
   if(artistResults.length)html+='<section class="search-result-section"><h2>Artists</h2><div class="artist-grid">'+artistResults.map(a=>'<a class="artist-card" href="artist.html?slug='+encodeURIComponent(a.slug)+'"><div class="artist-card-image">'+(a.avatar?'<img src="'+esc(a.avatar)+'" alt="">':'<span class="artist-fallback">'+esc((a.name||"?").slice(0,1))+'</span>')+'</div><div class="artist-card-info"><strong>'+esc(a.name)+'</strong><span>Artist</span></div></a>').join("")+'</div></section>';
   if(trackResults.length)html+='<section class="search-result-section"><h2>Songs and demos</h2><div class="song-list">'+trackResults.map((t,i)=>'<div class="song-row"><span class="song-number">'+(i+1)+'</span><button class="song-play" data-play="'+i+'"><svg><use href="images/icons.svg#i-play"></use></svg></button><div class="song-cover">'+(t.cover?'<img src="'+esc(t.cover)+'" alt="">':'<svg><use href="images/icons.svg#i-music"></use></svg>')+'</div><div class="song-title"><strong><a href="detail.html?kind='+(t.demSlug?"demo":"song")+'&'+(t.demSlug?'slug='+encodeURIComponent(t.demSlug):'id='+encodeURIComponent(t.id))+'">'+esc(t.title)+'</a></strong><span>'+esc(t.artist)+'</span></div><span class="song-album">'+esc(t.releaseLabel)+'</span><button class="song-add" data-add="'+i+'" aria-label="Add to playlist"><svg><use href="images/icons.svg#i-plus"></use></svg></button></div>').join("")+'</div></section>';
   if(playlistResults.length)html+='<section class="search-result-section"><h2>Public playlists</h2><div class="release-grid">'+playlistResults.map(p=>'<article class="release-card"><a class="release-card-cover" href="public-playlist.html?id='+encodeURIComponent(p.id)+'">'+(p.cover?'<img src="'+esc(p.cover)+'" alt="">':'<svg><use href="images/icons.svg#i-music"></use></svg>')+'</a><div class="release-card-info"><strong><a href="public-playlist.html?id='+encodeURIComponent(p.id)+'">'+esc(p.name)+'</a></strong><span>Public playlist · '+(Array.isArray(p.songs)?p.songs.length:0)+' songs</span><p>'+esc(p.description||"")+'</p></div></article>').join("")+'</div></section>';
   if(releaseResults.length)html+='<section class="search-result-section"><h2>Releases</h2><div class="release-grid">'+releaseResults.map(r=>{const a=data.artists.find(x=>x.id===r.artist_id);return '<article class="release-card"><a class="release-card-cover" href="'+'detail.html?kind='+r.kind+'&id='+encodeURIComponent(r.id)+'">'+(r.cover_url?'<img src="'+esc(r.cover_url)+'" alt="">':'<svg><use href="images/icons.svg#i-music"></use></svg>')+'</a><div class="release-card-info"><strong><a href="detail.html?kind=release&id='+encodeURIComponent(r.id)+'">'+esc(r.title)+'</a></strong><span>'+esc(a?.name||"Hrmnx Artist")+' · '+esc(r.release_type||"Release")+'</span></div></article>';}).join("")+'</div></section>';
   box.innerHTML=html||'<div class="catalogue-empty">No results found for “'+esc(query)+'”.</div>';
   box.querySelectorAll("[data-play]").forEach(b=>b.onclick=()=>window.clearPlayer?.play(trackResults[Number(b.dataset.play)]));
   box.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>window.clearPlaylists?.choose(trackResults[Number(b.dataset.add)]));
   trackResults.forEach(async(t,i)=>{if(!t.packagePath)return;const assets=await window.clearDemAudio?.inspect(t).catch(()=>null);if(!assets)return;if(assets.cover&&!t.cover){t.cover=assets.cover;const img=box.querySelectorAll(".song-cover")[i];if(img)img.innerHTML='<img src="'+esc(assets.cover)+'" alt="">';}if(assets.lyrics?.length)t.lyrics=assets.lyrics;});
  }).catch(error=>{console.error(error);box.innerHTML='<div class="catalogue-empty">Search is temporarily unavailable.</div>';});
 }
 input.value=new URLSearchParams(location.search).get("q")||"";
 input.addEventListener("input",()=>{clearTimeout(timer);timer=setTimeout(()=>{const url=new URL(location.href);url.searchParams.set("q",input.value);history.replaceState({}, "",url);render(input.value);},180);});
 render(input.value);
});