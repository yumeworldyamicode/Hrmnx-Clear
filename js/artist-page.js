document.addEventListener("DOMContentLoaded",async()=>{
 const clearSupabase=window.clearSupabase;
 if(!clearSupabase){console.error("Clear Supabase client did not initialise.");return;}
 const $=s=>document.querySelector(s),esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const slug=new URLSearchParams(location.search).get("slug"),fileBase="https://raw.githubusercontent.com/yumeworldyamicode/Hrmnx-Nemawashi/main/app/clear/files/";
 const slugify=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const coverUrl=path=>!path?null:/^https?:\/\//i.test(path)?path:clearSupabase.storage.from("in-music-artwork").getPublicUrl(path).data.publicUrl;
 if(!slug){$("#artist-name").textContent="Artist not found";return;}
 try{
  const [homeRes,verifiedRes,profilesRes,songsRes,demRes,clearProfileRes,releasesRes,producerProfileRes,artistRes,homeCreditsRes,allHomeArtistsRes,ocoReleasesRes,legacyReleasesRes,streamCountsRes,trackStreamCountsRes]=await Promise.all([
   clearSupabase.from("artists").select("id,artist_name:name,slug,description,avatar_url,artist_type:in_home_artist_type,artist_origin,artist_profile_type").eq("is_in_home_artist",true).eq("in_home_is_active",true).eq("slug",slug).maybeSingle(),
   clearSupabase.from("in_music_verified_artists").select("user_id,artist_name,verified").eq("verified",true),
   clearSupabase.from("in_music_public_profiles").select("user_id,display_name,username,avatar_url,bio"),
   clearSupabase.from("in_music_home_songs").select("id,title,artist_id,release_id,dem_slug,synced_lyrics,created_at,oco_track_id,oco_release_id").order("created_at",{ascending:false}),
   clearSupabase.from("indesign_dems").select("slug,title,artist,is_public,visibility,package_path,cover_path,contributions").eq("is_public",true).eq("visibility","public"),
   clearSupabase.from("clear_artist_profiles").select("artist_slug,artist_name,profile_type,avatar_url,banner_url,bio").eq("artist_slug",slug).maybeSingle(),
   clearSupabase.from("in_music_home_releases").select("id,title,cover_url,release_type,artist_id"),
   clearSupabase.from("profiles").select("username,display_name,avatar_url,bio,profile_type").eq("username",slug).eq("profile_type","producer").maybeSingle(),
   clearSupabase.from("artists").select("id,name,slug,description,avatar_url,banner_url,bio,artist_origin,artist_profile_type").eq("slug",slug).maybeSingle(),
   clearSupabase.from("in_music_home_artist_credits").select("dem_slug,artist_id,credit_role,credit_note"),
   clearSupabase.from("artists").select("id,artist_name:name").eq("is_in_home_artist",true),
   clearSupabase.from("oco_releases").select("id,artist_id,title,release_type,release_date,cover_path,description").eq("status","distributed"),
   clearSupabase.from("releases").select("id,artist_id,title,type,release_date,cover_url,oco_release_id,presave_url,presave_enabled").order("release_date",{ascending:false}),
   clearSupabase.from("oco_artist_stream_counts").select("artist_id,stream_count"),
   clearSupabase.from("oco_track_stream_counts").select("track_id,stream_count")
  ]);
  if(homeRes.error)throw homeRes.error;[verifiedRes,profilesRes,songsRes,demRes,clearProfileRes,releasesRes,producerProfileRes,artistRes,homeCreditsRes,allHomeArtistsRes].forEach(r=>{if(r.error)console.warn("Optional artist data unavailable",r.error);});
  let artist=homeRes.data;
  const verified=(verifiedRes.data||[]).find(a=>slugify(a.artist_name)===slug);
  if(!artist&&!verified&&!producerProfileRes.data&&!artistRes.data){$("#artist-name").textContent="Artist not found";$("#artist-bio").textContent="This artist page is not available.";return;}
  const publicProfile=verified?(profilesRes.data||[]).find(p=>p.user_id===verified.user_id):null;
  const custom=clearProfileRes.data;
  artist=artist||{id:artistRes.data?.id,artist_name:verified?.artist_name||producerProfileRes.data?.display_name||producerProfileRes.data?.username||artistRes.data?.name,description:publicProfile?.bio||producerProfileRes.data?.bio||artistRes.data?.bio||artistRes.data?.description,avatar_url:publicProfile?.avatar_url||producerProfileRes.data?.avatar_url||artistRes.data?.avatar_url,artist_type:producerProfileRes.data?"producer":"solo",artist_profile_type:producerProfileRes.data?"producer":undefined};
  const name=artist.artist_name,displayName=custom?.artist_name||name,type=custom?.profile_type||artist.artist_profile_type||(artist.artist_type==="producer"?"producer":(((artist.artist_name||"").toLowerCase()==="seiun"||artist.artist_type==="group")?"group":"soloist")),typeLabel=type==="producer"?"Producer":type==="group"?"Group":"Soloist";
  document.title=displayName+" - Clear";$("#artist-name").textContent=displayName;$("#artist-bio").textContent=custom?.bio??artist.description??publicProfile?.bio??"";
  const typeNode=$("#artist-type");if(typeNode)typeNode.textContent=typeLabel;
  const streamCount= (streamCountsRes.data||[]).find(x=>String(x.artist_id)===String(artist.id))?.stream_count||0;const badgeHost=$(".artist-heading");if(badgeHost){const badges=document.createElement("div");badges.className="artist-verification-badges";const isInDesignVerified=!!verified&&verified.verified===true;const isOcoArtist=artist.artist_origin==="oco";const hasOfficialRelease=(ocoReleasesRes.data||[]).some(r=>String(r.artist_id)===String(artist.id));if(isOcoArtist)badges.insertAdjacentHTML("beforeend",'<span class="artist-verification-badge oco-artist-badge"><span>OCO Artist</span></span>');if(isInDesignVerified)badges.insertAdjacentHTML("beforeend",'<span class="artist-verification-badge indesign-verified"><svg viewBox="0 0 24 24" role="img" aria-label="InDesign"><rect x="1" y="1" width="22" height="22" rx="5" fill="currentColor" opacity=".14"/><path d="M6 6h2v12H6zm4 0h3.3c3.2 0 5.2 2.2 5.2 6s-2 6-5.2 6H10zm2 2v8h1.2c2 0 3.2-1.3 3.2-4s-1.2-4-3.2-4z" fill="currentColor"/></svg><span>Verified Artist</span></span>');if(hasOfficialRelease)badges.insertAdjacentHTML("beforeend",'<span class="artist-verification-badge official-verified"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.7 2 3.4-.1 1.2 3.2 2.7 2-1 3.3 1 3.3-2.7 2-1.2 3.2-3.4-.1-2.7 2-2.7-2-3.4.1-1.2-3.2-2.7-2 1-3.3-1-3.3 2.7-2 1.2-3.2 3.4.1z" fill="currentColor"/><path d="m8 12 2.5 2.5L16 9" fill="none" stroke="#050505" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Verified Artist</span></span>');if(badges.childElementCount)badgeHost.append(badges);if(isOcoArtist||streamCount>0){const streamLabel=document.createElement("span");streamLabel.className="artist-stream-count";streamLabel.textContent=Number(streamCount).toLocaleString()+" Clear streams";badgeHost.append(streamLabel);}}
  const hero=$(".artist-hero");if(custom?.banner_url){hero.style.backgroundImage='url("'+encodeURI(custom.banner_url)+'")';hero.classList.add("has-banner");}
  const portrait=$("#artist-portrait"),avatar=custom?.avatar_url||artist.avatar_url||publicProfile?.avatar_url;
  if(avatar)portrait.innerHTML='<img src="'+esc(avatar)+'" alt="'+esc(name)+'">';else portrait.textContent=name.slice(0,1).toUpperCase();
  const trackStreamCounts=new Map((trackStreamCountsRes.data||[]).map(x=>[String(x.track_id),Number(x.stream_count)||0]));const demos=new Map((demRes.data||[]).map(d=>[d.slug,d])),releases=new Map((releasesRes.data||[]).map(r=>[r.id,r])),ocoReleases=new Map((ocoReleasesRes.data||[]).map(r=>[r.id,r])),creditArtists=new Map((allHomeArtistsRes.data||[]).map(x=>[x.id,x.artist_name])),creditsByDem=new Map();(homeCreditsRes.data||[]).forEach(c=>{const arr=creditsByDem.get(c.dem_slug)||[];arr.push({name:creditArtists.get(c.artist_id)||"In-Home Artist",role:c.credit_role,note:c.credit_note});creditsByDem.set(c.dem_slug,arr);});const tracks=[];
  for(const s of songsRes.data||[]){
   if(!artist.id||s.artist_id!==artist.id)continue;
   const dem=s.dem_slug?demos.get(s.dem_slug):null,release=s.release_id?releases.get(s.release_id):null,ocoRelease=s.oco_release_id?ocoReleases.get(s.oco_release_id):null,trackSlug=slugify(s.title);
   tracks.push({id:s.id,title:s.title,artist:displayName,artistSlug:slug,ocoTrackId:s.oco_track_id||null,lyricsSource:s.oco_track_id?"oco":null,ocoReleaseId:s.oco_release_id||null,lyrics:Array.isArray(s.synced_lyrics)?s.synced_lyrics:(s.synced_lyrics?.rules||s.synced_lyrics?.lines||s.synced_lyrics?.synced_lyrics||[]),packagePath:dem?.package_path||null,demSlug:dem?.slug||null,cover:coverUrl(dem?.cover_path)||coverUrl(release?.cover_url)||coverUrl(ocoRelease?.cover_path)||(dem||ocoRelease?null:fileBase+slug+"-"+trackSlug+".jpg"),contributions:[...(Array.isArray(dem?.contributions)?dem.contributions:[]),...(creditsByDem.get(dem?.slug)||[])],streamCount:trackStreamCounts.get(String(s.oco_track_id||""))||0,releaseLabel:dem?"Demo":(ocoRelease?(({single:"Single",ep:"EP",album:"Album"})[ocoRelease.release_type]||"Release"):release?.release_type||"Release")});
  }
  for(const d of demRes.data||[]){
   if(String(d.artist||"").toLowerCase()!==name.toLowerCase()||tracks.some(t=>t.title.toLowerCase()===d.title.toLowerCase()))continue;
   const trackSlug=slugify(d.title);
   tracks.push({id:d.slug,title:d.title,artist:displayName,artistSlug:slug,packagePath:d.package_path||null,demSlug:d.slug,cover:coverUrl(d.cover_path)||null,lyrics:[],contributions:[...(Array.isArray(d.contributions)?d.contributions:[]),...(creditsByDem.get(d.slug)||[])],streamCount:0,releaseLabel:"Demo"});
  }
  window.clearQueue=tracks;window.clearPlayer?.setQueue(tracks);
  const releaseList=$("#artist-releases");
  const artistLegacy=(legacyReleasesRes.data||[]).filter(r=>artist.id&&r.artist_id===artist.id),artistLinkedOco=new Set(artistLegacy.map(r=>String(r.oco_release_id||"")).filter(Boolean)),ocoById=new Map((ocoReleasesRes.data||[]).map(r=>[String(r.id),r]));
  const artistReleasesRaw=[...(releasesRes.data||[]).filter(r=>artist.id&&r.artist_id===artist.id).map(r=>({...r,kind:"release",cover:r.cover_url})),...(ocoReleasesRes.data||[]).filter(r=>artist.id&&r.artist_id===artist.id&&!artistLinkedOco.has(String(r.id))).map(r=>({...r,kind:"oco-release",cover:coverUrl(r.cover_path)})),...artistLegacy.map(r=>{const linked=r.oco_release_id?ocoById.get(String(r.oco_release_id)):null;return linked?({...linked,kind:"oco-release",cover:coverUrl(linked.cover_path)}):({...r,kind:"legacy-release",release_type:r.type,cover:r.cover_url,isUpcoming:!!r.release_date&&new Date(r.release_date)>new Date()});})];
  const seenArtistReleases=new Set();const artistReleases=artistReleasesRaw.filter(r=>{const key=[r.release_type||"",String(r.title||"").trim().toLowerCase()].join(":");if(seenArtistReleases.has(key))return false;seenArtistReleases.add(key);return true;});
  if(releaseList){
   releaseList.innerHTML="";
   artistReleases.forEach(r=>{
    const card=document.createElement("article");card.className="release-card";
    const link=document.createElement("a");link.className="release-card-cover";link.href="detail.html?kind="+r.kind+"&id="+encodeURIComponent(r.id);
    if(r.cover){const image=document.createElement("img");image.src=r.cover;image.alt="";link.append(image);}else{link.innerHTML='<svg><use href="images/icons.svg#i-music"></use></svg>';}
    const info=document.createElement("div");info.className="release-card-info";
    const name=document.createElement("strong");const titleLink=document.createElement("a");titleLink.href="detail.html?kind="+r.kind+"&id="+encodeURIComponent(r.id);titleLink.textContent=r.title;titleLink.style.color="inherit";titleLink.style.textDecoration="none";name.append(titleLink);
    const kind=document.createElement("span");kind.textContent=(r.isUpcoming?"Upcoming · ":"")+(r.release_type||"Release");
    info.append(name,kind);card.append(link,info);releaseList.append(card);
   });
   if(!artistReleases.length)releaseList.innerHTML='<div class="catalogue-empty">No albums, singles or EPs have been published here yet.</div>';
  }
  const topList=$("#artist-top-songs"),topTracks=tracks.slice().sort((a,b)=>(b.streamCount||0)-(a.streamCount||0)||a.title.localeCompare(b.title)).slice(0,10);
  if(topList){topList.innerHTML=topTracks.length?topTracks.map((s,i)=>'<div class="song-row top-song-row"><span class="song-number">'+(i+1)+'</span><button class="song-play" data-top-song="'+i+'" aria-label="Play '+esc(s.title)+'"><svg aria-hidden="true"><use href="images/icons.svg#i-play"></use></svg></button><div class="song-cover">'+(s.cover?'<img src="'+esc(s.cover)+'" alt="">':'<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>')+'</div><div class="song-title"><strong>'+esc(s.title)+'</strong><span>'+esc(displayName)+'</span></div><span class="song-stream-count">'+Number(s.streamCount||0).toLocaleString()+' streams</span></div>').join(""):'<div class="catalogue-empty">Top songs will appear here as listeners play music.</div>';topList.querySelectorAll("[data-top-song]").forEach(b=>b.addEventListener("click",()=>window.clearPlayer?.play(topTracks[Number(b.dataset.topSong)])));topList.querySelectorAll(".song-row").forEach((row,index)=>{const slot=row.lastElementChild,button=document.createElement("button");button.className="song-add";button.type="button";button.setAttribute("aria-label","Add to playlist");button.innerHTML='<svg><use href="images/icons.svg#i-plus"></use></svg>';button.addEventListener("click",()=>window.clearPlaylists?.choose(topTracks[index]));slot.replaceWith(button);const count=document.createElement("small");count.className="song-stream-count";count.textContent=Number(topTracks[index].streamCount||0).toLocaleString()+" streams";row.querySelector(".song-title").append(count);});}
  const list=$("#artist-songs");
  if(!tracks.length)list.innerHTML='<div class="catalogue-empty">There are no demos published here yet.</div>';
  else{
   list.innerHTML=tracks.map((s,i)=>'<div class="song-row"><span class="song-number">'+(i+1)+'</span><button class="song-play" data-song="'+i+'" aria-label="Play '+esc(s.title)+'"><svg aria-hidden="true"><use href="images/icons.svg#i-play"></use></svg></button><div class="song-cover">'+(s.cover?'<img src="'+esc(s.cover)+'" alt="">':'<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>')+'</div><div class="song-title"><strong><a href="detail.html?kind='+(s.demSlug?"demo":"song")+'&'+(s.demSlug?'slug='+encodeURIComponent(s.demSlug):'id='+encodeURIComponent(s.id))+'">'+esc(s.title)+'</a></strong><span>'+esc(displayName)+'</span>'+(s.contributions?.length&&!s.demSlug&&s.releaseLabel!=="Demo"?'<small>Credits: '+esc(s.contributions.map(c=>typeof c==="string"?c:(c.name||c.artist_name||c.username||"Contributor")).join(", "))+'</small>':"")+'</div><span class="song-album">'+esc(s.releaseLabel)+'</span><span></span></div>').join("");
   list.querySelectorAll(".song-cover img").forEach((img,index)=>img.addEventListener("error",async()=>{const track=tracks[index],assets=track?.packagePath?await window.clearDemAudio?.inspect(track).catch(()=>null):null;if(assets?.cover){track.cover=assets.cover;img.src=assets.cover;}else img.parentElement.innerHTML='<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>';},{once:true}));
   list.querySelectorAll("[data-song]").forEach(b=>b.addEventListener("click",()=>window.clearPlayer?.play(tracks[Number(b.dataset.song)])));
   list.querySelectorAll(".song-row").forEach((row,index)=>{const slot=row.lastElementChild,button=document.createElement("button");button.className="song-add";button.type="button";button.setAttribute("aria-label","Add to playlist");button.innerHTML='<svg aria-hidden="true"><use href="images/icons.svg#i-plus"></use></svg>';button.addEventListener("click",()=>window.clearPlaylists?.choose(tracks[index]));slot.replaceWith(button);});
   tracks.forEach(async(track,index)=>{if(!track.packagePath)return;const assets=await window.clearDemAudio?.inspect(track).catch(error=>{console.warn("DEM assets unavailable",track.title,error);return null;});if(!assets)return;if(assets.cover&&(!track.cover||track.cover.startsWith("https://bftgnubawqwvpbqkldpm.supabase.co/storage/"))){track.cover=assets.cover;const cover=list.querySelectorAll(".song-cover")[index];if(cover)cover.innerHTML='<img src="'+esc(assets.cover)+'" alt="">';}if(assets.lyrics?.length)track.lyrics=assets.lyrics;if(assets.contributions?.length&&!track.contributions?.length)track.contributions=assets.contributions;});
  }
  $("#artist-play").disabled=!tracks.length;$("#artist-play").addEventListener("click",()=>{if(tracks[0])window.clearPlayer?.play(tracks[0]);});
  window.clearArtistPage={slug,name:displayName,type};
 }catch(error){console.error(error);$("#artist-name").textContent="Unable to load artist";$("#artist-bio").textContent="Please try again later.";}
});
