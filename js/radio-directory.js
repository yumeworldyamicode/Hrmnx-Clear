document.addEventListener("DOMContentLoaded",async()=>{
 const box=document.querySelector("#home-radio-stations");if(!box)return;const {data:{session:initialSession}}=await clearSupabase.auth.getSession();let session=initialSession;clearSupabase.auth.onAuthStateChange((_,nextSession)=>{session=nextSession;});
 const esc=v=>String(v??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const coverUrl=p=>!p?null:/^https?:\/\//i.test(p)?p:clearSupabase.storage.from("in-music-artwork").getPublicUrl(p).data.publicUrl;
 try{
  const [stationsRes,songsRes,artistsRes,demsRes,releasesRes,ocoReleasesRes]=await Promise.all([
   clearSupabase.from("nemawashi_radio_stations").select("id,name,slug,description,genre,avatar_url,banner_url,separator_mode,song_fade_in_ms,song_fade_out_ms,separator_fade_in_ms,separator_fade_out_ms,song_separator_overlap_ms,separator_song_overlap_ms,nemawashi_radio_station_songs(id,song_id,sort_order,enabled,duration_seconds),nemawashi_radio_station_artists(artist_id,enabled),nemawashi_radio_station_specials(dem_slug,enabled),nemawashi_radio_artist_highlights(artist_id,day_of_week),nemawashi_radio_separators(id,title,storage_path,duration_seconds,sort_order,enabled)").eq("is_published",true).order("name"),
   clearSupabase.from("in_music_home_songs").select("id,title,artist_id,release_id,dem_slug,synced_lyrics,created_at,oco_track_id,oco_release_id").order("created_at",{ascending:false}),
   clearSupabase.from("artists").select("id,artist_name:name,slug").eq("is_in_home_artist",true).eq("in_home_is_active",true),
   clearSupabase.from("indesign_dems").select("slug,title,artist,package_path,cover_path,contributions").eq("is_public",true).eq("visibility","public"),
   clearSupabase.from("in_music_home_releases").select("id,title,cover_url,release_type,artist_id"),
   clearSupabase.from("oco_releases").select("id,artist_id,release_type,cover_path").eq("status","distributed")
  ]);
  const failed=[stationsRes,songsRes,artistsRes,demsRes,releasesRes,ocoReleasesRes].find(x=>x.error);if(failed)throw failed.error;
  const stations=stationsRes.data||[],songs=songsRes.data||[],artists=artistsRes.data||[],dems=new Map((demsRes.data||[]).map(d=>[d.slug,d])),releases=new Map((releasesRes.data||[]).map(r=>[r.id,r])),ocoReleases=new Map((ocoReleasesRes.data||[]).map(r=>[String(r.id),r]));
  if(!stations.length){box.innerHTML='<div class="catalogue-empty">No radio stations have been published yet.</div>';return;}
  box.innerHTML=stations.map(s=>'<article class="radio-station-card"><div class="radio-station-art" style="'+(s.banner_url?'background-image:url(&quot;'+esc(s.banner_url)+'&quot;)':'')+'">'+(s.avatar_url?'<img src="'+esc(s.avatar_url)+'" alt="">':'<span>NR</span>')+'</div><div class="radio-station-info"><span>'+esc(s.genre||"Mixed")+'</span><h3>'+esc(s.name)+'</h3><p>'+esc(s.description||"A Nemawashi Radio station.")+'</p>'+((s.nemawashi_radio_artist_highlights||[]).length?'<small class="radio-highlight">Artist highlights: '+esc((s.nemawashi_radio_artist_highlights||[]).map(h=>{const a=artists.find(x=>x.id===h.artist_id);return(a?.artist_name||"Artist")+" · "+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][h.day_of_week];}).join(", "))+'</small>':"")+'<button type="button" data-radio="'+esc(s.id)+'">Listen to station <svg aria-hidden="true"><use href="images/icons.svg#i-arrow"></use></svg></button></div></article>').join("");
  box.querySelectorAll("[data-radio]").forEach(button=>button.addEventListener("click",async()=>{
   const station=stations.find(s=>s.id===button.dataset.radio);if(!station||!window.clearRadio)return;if(!session){window.open("auth.html?next="+encodeURIComponent("index.html"),"_blank","noopener");return;}
   button.disabled=true;const original=button.innerHTML;button.textContent="Connecting…";
   try{
    const stationSongs=(station.nemawashi_radio_station_songs||[]).filter(x=>x.enabled!==false).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
    const songIds=stationSongs.map(x=>x.song_id),artistIds=(station.nemawashi_radio_station_artists||[]).filter(x=>x.enabled!==false).map(x=>x.artist_id);
    let selected=songs.filter(s=>(songIds.length?songIds.includes(s.id):artistIds.includes(s.artist_id))&&(!artistIds.length||artistIds.includes(s.artist_id)));
    if(songIds.length)selected.sort((a,b)=>songIds.indexOf(a.id)-songIds.indexOf(b.id));
    const artistMap=new Map(artists.map(a=>[a.id,a])),songRowMap=new Map(stationSongs.map(x=>[x.song_id,x]));
    const queue=selected.map(s=>{
     const artist=artistMap.get(s.artist_id)||{},dem=s.dem_slug?dems.get(s.dem_slug):null,release=s.release_id?releases.get(s.release_id):null,oco=ocoReleases.get(String(s.oco_release_id)),row=songRowMap.get(s.id);
     return{id:s.id,title:s.title,artist:artist.artist_name||"Hrmnx Artist",artistSlug:artist.slug||"",ocoTrackId:s.oco_track_id||null,ocoReleaseId:s.oco_release_id||null,lyrics:s.synced_lyrics||[],packagePath:dem?.package_path||null,demSlug:dem?.slug||null,cover:coverUrl(dem?.cover_path)||coverUrl(release?.cover_url)||coverUrl(oco?.cover_path),contributions:dem?.contributions||[],releaseLabel:dem?"Demo":oco?(({single:"Single",ep:"EP",album:"Album"})[oco.release_type]||"Release"):release?.release_type||"Song",stationSongId:row?.id||null,durationSeconds:row?.duration_seconds||null};
    });
    const included=new Set(queue.map(t=>t.demSlug).filter(Boolean));
    (station.nemawashi_radio_station_specials||[]).filter(x=>x.enabled!==false).forEach(special=>{
     const dem=dems.get(special.dem_slug);if(!dem||included.has(dem.slug))return;
     const artist=artists.find(x=>x.artist_name.toLowerCase()===String(dem.artist||"").toLowerCase())||{};
     queue.push({id:dem.slug,title:dem.title,artist:artist.artist_name||dem.artist,artistSlug:artist.slug||"",packagePath:dem.package_path,demSlug:dem.slug,cover:coverUrl(dem.cover_path),contributions:dem.contributions||[],releaseLabel:"Radio special"});
    });
    const separators=(station.nemawashi_radio_separators||[]).filter(x=>x.enabled!==false).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
    if(!queue.length)throw new Error("This station has no selected songs or playable DEMs.");
    await window.clearRadio.listen(station,queue,separators);
   }catch(error){console.error("Clear live radio:",error);alert(error.message||"This station could not start.");}
   finally{button.disabled=false;button.innerHTML=original;}
  }));
 }catch(error){console.error("Clear radio stations:",error);box.innerHTML='<div class="catalogue-empty">Radio stations could not be loaded. Please try again later.</div>';}
});