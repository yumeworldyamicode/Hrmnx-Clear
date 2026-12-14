document.addEventListener("DOMContentLoaded",async()=>{
 const $=s=>document.querySelector(s),esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const type=new URLSearchParams(location.search).get("type")||"demos",labels={demos:"Demos",albums:"Albums",singles:"Singles",eps:"EPs"},title=labels[type]||"Demos";
 $("#browse-title").textContent=title;$("#browse-description").textContent=type==="demos"?"Published demos from the Hrmnx catalogue.":"Explore "+title.toLowerCase()+" from Hrmnx artists.";
 const box=$("#browse-results");
 try{
  const [home,verified,artistRows,releases,songs,demos,profiles,ocoReleases,legacyReleases]=await Promise.all([
   clearSupabase.from("artists").select("id,artist_name:name,slug,artist_type:in_home_artist_type").eq("is_in_home_artist",true).eq("in_home_is_active",true).order("name"),
   clearSupabase.from("in_music_verified_artists").select("user_id,artist_name").eq("verified",true),
   clearSupabase.from("artists").select("id,name,slug"),
   clearSupabase.from("in_music_home_releases").select("id,title,artist_id,release_type,release_date,cover_url,description").order("release_date",{ascending:false}),
   clearSupabase.from("in_music_home_songs").select("id,title,artist_id,release_id,dem_slug,synced_lyrics,oco_track_id,oco_release_id"),
   clearSupabase.from("indesign_dems").select("slug,title,artist,package_path,cover_path").eq("is_public",true).eq("visibility","public"),
   clearSupabase.from("in_music_public_profiles").select("user_id,display_name,avatar_url,bio"),
   clearSupabase.from("oco_releases").select("id,artist_id,title,release_type,release_date,cover_path,description").eq("status","distributed"),
   clearSupabase.from("releases").select("id,artist_id,title,type,cover_url,release_date").order("release_date",{ascending:false})
  ]);
  const required=[home,artistRows,releases,songs,demos,ocoReleases,legacyReleases];const failed=required.find(result=>result.error);if(failed)throw failed.error;
  const artists=new Map();
  const ocoReleaseMap=new Map((ocoReleases.data||[]).map(r=>[String(r.id),r]));
  (home.data||[]).forEach(a=>artists.set(a.id,{id:a.id,name:a.artist_name,slug:a.slug}));
  (artistRows.data||[]).forEach(a=>{if(![...artists.values()].some(x=>x.slug===a.slug))artists.set(a.id,{id:a.id,name:a.name,slug:a.slug});});
  const byName=new Map([...artists.values()].map(a=>[a.name.toLowerCase(),a]));
  (verified.data||[]).forEach(a=>{const name=a.artist_name,slug=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");if(!byName.has(name.toLowerCase())){const artist={name,slug};byName.set(name.toLowerCase(),artist);}});
  const tracks=(songs.data||[]).map(s=>{const artist=artists.get(s.artist_id);const dem=(demos.data||[]).find(d=>d.slug===s.dem_slug);const release=(releases.data||[]).find(r=>r.id===s.release_id);const oco=ocoReleaseMap.get(String(s.oco_release_id));return artist?{id:s.id,title:s.title,artist:artist.name,artistSlug:artist.slug,ocoTrackId:s.oco_track_id||null,ocoReleaseId:s.oco_release_id||null,packagePath:dem?.package_path||null,demSlug:dem?.slug||null,cover:dem?.cover_path?clearSupabase.storage.from("in-music-artwork").getPublicUrl(dem.cover_path).data.publicUrl:release?.cover_url||(oco?.cover_path?clearSupabase.storage.from("in-music-artwork").getPublicUrl(oco.cover_path).data.publicUrl:null),lyrics:Array.isArray(s.synced_lyrics)?s.synced_lyrics:[],releaseLabel:dem?"Demo":oco?(({single:"Single",ep:"EP",album:"Album"})[oco.release_type]||"Release"):release?.release_type||"Release"}:null;}).filter(Boolean);
  for(const d of demos.data||[]){const artist=byName.get(String(d.artist||"").toLowerCase());if(!artist||tracks.some(t=>t.title.toLowerCase()===d.title.toLowerCase()&&t.artistSlug===artist.slug))continue;tracks.push({id:d.slug,title:d.title,artist:artist.name,artistSlug:artist.slug,packagePath:d.package_path,demSlug:d.slug,cover:d.cover_path?clearSupabase.storage.from("in-music-artwork").getPublicUrl(d.cover_path).data.publicUrl:null,lyrics:[],releaseLabel:"Demo"});}
  const normalizeType=value=>String(value||"").toLowerCase().replace(/s$/,"");
  const releaseCards=[...(releases.data||[]).map(r=>({...r,artist:artists.get(r.artist_id),kind:"release"})),...(ocoReleases.data||[]).map(r=>({...r,artist:artists.get(r.artist_id),kind:"oco-release",cover_url:r.cover_path?clearSupabase.storage.from("in-music-artwork").getPublicUrl(r.cover_path).data.publicUrl:null})),...(legacyReleases.data||[]).map(r=>({...r,release_type:r.type,artist:artists.get(r.artist_id),kind:"legacy-release",cover_url:r.cover_url,isUpcoming:!!r.release_date&&new Date(r.release_date)>new Date()}))].filter(r=>r.artist&&normalizeType(r.release_type)===normalizeType(type));
  const renderTrack=(track,index)=>'<div class="song-row"><span class="song-number">'+(index+1)+'</span><button class="song-play" data-play="'+index+'" aria-label="Play '+esc(track.title)+'"><svg><use href="images/icons.svg#i-play"></use></svg></button><div class="song-cover">'+(track.cover?'<img src="'+esc(track.cover)+'" alt="">':'<svg><use href="images/icons.svg#i-music"></use></svg>')+'</div><div class="song-title"><strong>'+esc(track.title)+'</strong><span>'+esc(track.artist)+'</span></div><span class="song-album">'+esc(track.releaseLabel)+'</span><button class="song-add" data-add="'+index+'" aria-label="Add to playlist"><svg><use href="images/icons.svg#i-plus"></use></svg></button></div>';
  if(type==="demos"){
   box.innerHTML=tracks.filter(t=>t.packagePath).map((t,i)=>'<article class="release-card"><a class="release-card-cover" href="detail.html?kind=demo&slug='+encodeURIComponent(t.demSlug)+'">'+(t.cover?'<img src="'+esc(t.cover)+'" alt="">':'<svg><use href="images/icons.svg#i-music"></use></svg>')+'</a><div class="release-card-info"><strong><a href="detail.html?kind=demo&slug='+encodeURIComponent(t.demSlug)+'">'+esc(t.title)+'</a></strong><span>'+esc(t.artist)+' · Demo</span><div class="release-card-actions"><button class="song-play" data-play="'+i+'"><svg><use href="images/icons.svg#i-play"></use></svg> Play</button><button class="song-add" data-add="'+i+'" aria-label="Add to playlist"><svg><use href="images/icons.svg#i-plus"></use></svg></button></div></div></article>').join("")||'<div class="catalogue-empty">No published demos are available yet.</div>';
   const demoTracks=tracks.filter(t=>t.packagePath);
   box.querySelectorAll("[data-play]").forEach(b=>b.onclick=()=>window.clearPlayer?.play(demoTracks[Number(b.dataset.play)]));
   box.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>window.clearPlaylists?.choose(demoTracks[Number(b.dataset.add)]));
   demoTracks.forEach(async(t,i)=>{const assets=await window.clearDemAudio?.inspect(t).catch(()=>null);if(!assets)return;if(assets.cover&&!t.cover){t.cover=assets.cover;const img=box.querySelectorAll(".release-card-cover")[i];if(img)img.innerHTML='<img src="'+esc(assets.cover)+'" alt="">';}if(assets.lyrics?.length)t.lyrics=assets.lyrics;});
  }else{
   box.innerHTML=releaseCards.map(r=>'<article class="release-card"><a class="release-card-cover" href="detail.html?kind='+r.kind+'&id='+encodeURIComponent(r.id)+'">'+(r.cover_url?'<img src="'+esc(r.cover_url)+'" alt="">':'<svg><use href="images/icons.svg#i-music"></use></svg>')+'</a><div class="release-card-info"><strong><a href="detail.html?kind='+r.kind+'&id='+encodeURIComponent(r.id)+'">'+esc(r.title)+'</a></strong><span>'+esc(r.artist.name)+' · '+(r.isUpcoming?"Upcoming · ":"")+esc(r.release_type||title.slice(0,-1))+'</span><p>'+esc(r.description||"")+'</p></div></article>').join("")||'<div class="catalogue-empty">No '+title.toLowerCase()+' have been published yet.</div>';
  }
  window.clearBrowseTracks=tracks;
 }catch(error){console.error(error);box.innerHTML='<div class="catalogue-empty">The catalogue could not be loaded.</div>';}
});