document.addEventListener("DOMContentLoaded",async()=>{
 const box=document.querySelector("#home-radio-stations");if(!box)return;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const coverUrl=p=>!p?null:/^https?:\/\//i.test(p)?p:clearSupabase.storage.from("in-music-artwork").getPublicUrl(p).data.publicUrl;
 try{
  const [stationsRes,songsRes,artistsRes,demsRes,releasesRes]=await Promise.all([
   clearSupabase.from("nemawashi_radio_stations").select("id,name,slug,description,genre,avatar_url,banner_url,nemawashi_radio_station_songs(song_id,sort_order,enabled),nemawashi_radio_station_artists(home_artist_id,enabled),nemawashi_radio_station_specials(dem_slug,enabled),nemawashi_radio_artist_highlights(home_artist_id,day_of_week)").eq("is_published",true).order("name"),
   clearSupabase.from("in_music_home_songs").select("id,title,home_artist_id,release_id,dem_slug,synced_lyrics,created_at").order("created_at",{ascending:false}),
   clearSupabase.from("in_music_home_artists").select("id,artist_name,slug").eq("is_active",true),
   clearSupabase.from("indesign_dems").select("slug,title,artist,package_path,cover_path,contributions").eq("is_public",true).eq("visibility","public"),
   clearSupabase.from("in_music_home_releases").select("id,title,cover_url,release_type,home_artist_id")
  ]);
  const failed=[stationsRes,songsRes,artistsRes,demsRes,releasesRes].find(x=>x.error);if(failed)throw failed.error;
  const stations=stationsRes.data||[],songs=songsRes.data||[],artists=artistsRes.data||[],dems=new Map((demsRes.data||[]).map(d=>[d.slug,d])),releases=new Map((releasesRes.data||[]).map(r=>[r.id,r]));
  if(!stations.length){box.innerHTML='<div class="catalogue-empty">No radio stations have been published yet.</div>';return;}
  box.innerHTML=stations.map(s=>'<article class="radio-station-card"><div class="radio-station-art" style="'+(s.banner_url?'background-image:url(&quot;'+esc(s.banner_url)+'&quot;)':'')+'">'+(s.avatar_url?'<img src="'+esc(s.avatar_url)+'" alt="">':'<span>NR</span>')+'</div><div class="radio-station-info"><span>'+esc(s.genre||"Mixed")+'</span><h3>'+esc(s.name)+'</h3><p>'+esc(s.description||"A Nemawashi Radio station.")+'</p>'+((s.nemawashi_radio_artist_highlights||[]).length?'<small class="radio-highlight">Artist highlights: '+esc((s.nemawashi_radio_artist_highlights||[]).map(h=>{const a=artists.find(x=>x.id===h.home_artist_id);return (a?.artist_name||"Artist")+" · "+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][h.day_of_week];}).join(", "))+'</small>':"")+'<button type="button" data-radio="'+esc(s.id)+'">Listen to station <span>↗</span></button></div></article>').join("");
  box.querySelectorAll("[data-radio]").forEach(button=>button.addEventListener("click",()=>{
   const station=stations.find(s=>s.id===button.dataset.radio);if(!station)return;
   const songIds=(station.nemawashi_radio_station_songs||[]).filter(x=>x.enabled!==false).sort((a,b)=>a.sort_order-b.sort_order).map(x=>x.song_id),artistIds=(station.nemawashi_radio_station_artists||[]).filter(x=>x.enabled!==false).map(x=>x.home_artist_id),artistMap=new Map(artists.map(a=>[a.id,a]));
   const selected=songs.filter(s=>(songIds.length?songIds.includes(s.id):artistIds.includes(s.home_artist_id))&&(!artistIds.length||artistIds.includes(s.home_artist_id)));if(songIds.length)selected.sort((a,b)=>songIds.indexOf(a.id)-songIds.indexOf(b.id));
   const queue=selected.map(s=>{const a=artistMap.get(s.home_artist_id)||{},d=s.dem_slug?dems.get(s.dem_slug):null,r=s.release_id?releases.get(s.release_id):null;return{id:s.id,title:s.title,artist:a.artist_name||"Hrmnx Artist",artistSlug:a.slug||"",lyrics:s.synced_lyrics||[],packagePath:d?.package_path||null,demSlug:d?.slug||null,cover:coverUrl(d?.cover_path)||coverUrl(r?.cover_url),contributions:d?.contributions||[],releaseLabel:d?"Demo":r?.release_type||"Song"};});
   (station.nemawashi_radio_station_specials||[]).filter(x=>x.enabled).forEach(special=>{const d=dems.get(special.dem_slug);if(!d)return;const a=artists.find(x=>x.artist_name.toLowerCase()===String(d.artist||"").toLowerCase())||{};queue.push({id:d.slug,title:d.title,artist:a.artist_name||d.artist,artistSlug:a.slug||"",packagePath:d.package_path,demSlug:d.slug,cover:coverUrl(d.cover_path),contributions:d.contributions||[],releaseLabel:"Radio special"});});
   if(!queue.length){alert("This station does not have any playable songs yet.");return;}
   window.clearQueue=queue;window.clearPlayer?.setQueue(queue);window.clearPlayer?.play(queue[0]);window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"});
  }));
 }catch(e){console.error("Clear radio stations:",e);box.innerHTML='<div class="catalogue-empty">Radio stations could not be loaded. Please try again later.</div>';}
});