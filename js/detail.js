document.addEventListener("DOMContentLoaded",async()=>{
 const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const params=new URLSearchParams(location.search),kind=params.get("kind")||"song",id=params.get("id"),slug=params.get("slug");
 const root=$("#detail-content"),fileBase="https://raw.githubusercontent.com/yumeworldyamicode/Hrmnx-Nemawashi/main/app/clear/files/";
 const slugify=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const coverUrl=v=>!v?null:/^(https?:|blob:)/i.test(v)?v:clearSupabase.storage.from("in-music-artwork").getPublicUrl(v).data.publicUrl;
 const icon='<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>';
 const artistUrl=a=>"artist.html?slug="+encodeURIComponent(a?.slug||"");
 const songUrl=s=>"detail.html?kind="+(s.demSlug?"demo":"song")+"&"+(s.demSlug?"slug="+encodeURIComponent(s.demSlug):"id="+encodeURIComponent(s.id));
 const releaseUrl=r=>"detail.html?kind=release&id="+encodeURIComponent(r.id);
 const showError=msg=>{root.innerHTML='<div class="detail-empty">'+esc(msg)+'</div>';};
 if(!id&&!slug){showError("This music page could not be found.");return;}
 try{
  const [artistsRes,songsRes,releasesRes,demosRes,creditsRes,creditArtistsRes,ocoReleasesRes]=await Promise.all([
   clearSupabase.from("artists").select("id,artist_name:name,slug,artist_type:in_home_artist_type,avatar_url,description,bio").eq("is_in_home_artist",true).eq("in_home_is_active",true),
   clearSupabase.from("in_music_home_songs").select("id,title,artist_id,release_id,dem_slug,synced_lyrics,created_at,oco_track_id,oco_release_id").order("created_at",{ascending:false}),
   clearSupabase.from("in_music_home_releases").select("id,title,artist_id,release_type,release_date,cover_url,description"),
   clearSupabase.from("indesign_dems").select("slug,title,artist,package_path,cover_path,contributions,is_public,visibility").eq("is_public",true).eq("visibility","public"),
   clearSupabase.from("in_music_home_artist_credits").select("dem_slug,artist_id,credit_role,credit_note"),
   clearSupabase.from("artists").select("id,artist_name:name").eq("is_in_home_artist",true),
   clearSupabase.from("oco_releases").select("id,cover_path,release_type,title,release_date,description").eq("status","distributed")
  ]);
  if(artistsRes.error)throw artistsRes.error;if(songsRes.error)throw songsRes.error;if(releasesRes.error)throw releasesRes.error;
  const artists=artistsRes.data||[],byId=new Map(artists.map(a=>[a.id,a])),bySlug=new Map(artists.map(a=>[a.slug,a])),releases=releasesRes.data||[],releaseById=new Map(releases.map(r=>[String(r.id),r])),demos=demosRes.data||[],demBySlug=new Map(demos.map(d=>[d.slug,d])),ocoReleaseById=new Map((ocoReleasesRes.data||[]).map(r=>[String(r.id),r]));
  const creditsByDem=new Map();(creditsRes.data||[]).forEach(c=>{const list=creditsByDem.get(c.dem_slug)||[];list.push({name:(creditArtistsRes.data||[]).find(a=>a.id===c.artist_id)?.artist_name||"In-Home Artist",role:c.credit_role||"Contributor",note:c.credit_note||""});creditsByDem.set(c.dem_slug,list);});
  const allTracks=(songsRes.data||[]).map(s=>{const a=byId.get(s.artist_id),d=demBySlug.get(s.dem_slug),r=releaseById.get(String(s.release_id)),or=ocoReleaseById.get(String(s.oco_release_id));if(!a)return null;return {id:s.id,title:s.title,artist:a.artist_name,artistSlug:a.slug,homeArtistId:a.id,releaseId:s.release_id,ocoTrackId:s.oco_track_id||null,lyricsSource:s.oco_track_id?"oco":null,ocoReleaseId:s.oco_release_id||null,packagePath:d?.package_path||null,demSlug:d?.slug||null,cover:coverUrl(d?.cover_path)||coverUrl(r?.cover_url)||coverUrl(or?.cover_path)||(d||or?null:fileBase+a.slug+"-"+slugify(s.title)+".jpg"),lyrics:Array.isArray(s.synced_lyrics)?s.synced_lyrics:(s.synced_lyrics?.rules||s.synced_lyrics?.lines||[]),contributions:[...(Array.isArray(d?.contributions)?d.contributions:[]),...(creditsByDem.get(d?.slug)||[])],releaseLabel:d?"Demo":(or?(({single:"Single",ep:"EP",album:"Album"})[or.release_type]||"Release"):r?.release_type||"Single"),audio:d?null:(or?null:fileBase+a.slug+"-"+slugify(s.title)+".wav")};}).filter(Boolean);
  for(const d of demos){const a=artists.find(x=>x.artist_name.toLowerCase()===String(d.artist||"").toLowerCase());if(!a||allTracks.some(t=>t.demSlug===d.slug))continue;allTracks.push({id:d.slug,title:d.title,artist:a.artist_name,artistSlug:a.slug,homeArtistId:a.id,packagePath:d.package_path,demSlug:d.slug,cover:coverUrl(d.cover_path),lyrics:[],contributions:[...(Array.isArray(d.contributions)?d.contributions:[]),...(creditsByDem.get(d.slug)||[])],releaseLabel:"Demo"});}
  const renderCover=url=>url?'<img src="'+esc(url)+'" alt="">':icon;
  const renderSongRows=tracks=>tracks.map((s,i)=>'<div class="song-row detail-track-row"><span class="song-number">'+(i+1)+'</span><button class="song-play" data-play="'+i+'" aria-label="Play '+esc(s.title)+'"><svg><use href="images/icons.svg#i-play"></use></svg></button><div class="song-cover">'+renderCover(s.cover)+'</div><div class="song-title"><strong><a href="'+songUrl(s)+'">'+esc(s.title)+'</a></strong><span><a class="detail-track-artist" href="'+artistUrl(bySlug.get(s.artistSlug))+'">'+esc(s.artist)+'</a></span></div><span class="song-album">'+esc(s.releaseLabel)+'</span><button class="song-add" data-add="'+i+'" aria-label="Add to playlist"><svg><use href="images/icons.svg#i-plus"></use></svg></button></div>').join("");
  const wireTracks=tracks=>{root.querySelectorAll("[data-play]").forEach(b=>b.addEventListener("click",()=>window.clearPlayer?.play(tracks[Number(b.dataset.play)])));root.querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>window.clearPlaylists?.choose(tracks[Number(b.dataset.add)])));};
  let pageTracks=[],selectedTrack=null,title="",artistName="",cover=null,description="",label="",date="",artist=null;
  if(kind==="release"){
   const release=releaseById.get(String(id));if(!release){showError("This release is not available.");return;}
   artist=byId.get(release.artist_id);artistName=artist?.artist_name||"Hrmnx Entertainment";title=release.title;cover=coverUrl(release.cover_url);description=release.description||"";label=release.release_type||"Release";date=release.release_date||"";
   pageTracks=allTracks.filter(t=>String(t.releaseId)===String(release.id));pageTracks.sort((a,b)=>{const sa=(songsRes.data||[]).find(x=>String(x.id)===String(a.id)),sb=(songsRes.data||[]).find(x=>String(x.id)===String(b.id));return (sa?.created_at||"").localeCompare(sb?.created_at||"");});
  }else{
   let track=kind==="demo"?allTracks.find(t=>t.demSlug===slug):allTracks.find(t=>String(t.id)===String(id));
   if(!track&&kind==="demo"){const d=demBySlug.get(slug);if(d){const a=artists.find(x=>x.artist_name.toLowerCase()===String(d.artist||"").toLowerCase());if(a)track={id:d.slug,title:d.title,artist:a.artist_name,artistSlug:a.slug,homeArtistId:a.id,packagePath:d.package_path,demSlug:d.slug,cover:coverUrl(d.cover_path),lyrics:[],contributions:d.contributions||[],releaseLabel:"Demo"};}}
   if(!track){showError("This song is not available.");return;}
   selectedTrack=track;pageTracks=allTracks.filter(t=>t.artistSlug===track.artistSlug);if(!pageTracks.some(t=>String(t.id)===String(track.id)))pageTracks.unshift(track);
   title=track.title;artistName=track.artist;cover=track.cover;label=track.releaseLabel;artist=bySlug.get(track.artistSlug);
   const release=releaseById.get(String(track.releaseId));if(release)description=release.title+" · "+(release.release_type||"Release");
   if(track.packagePath){const assets=await window.clearDemAudio?.inspect(track).catch(()=>null);if(assets){if(assets.cover)track.cover=cover=assets.cover;if(assets.lyrics?.length)track.lyrics=assets.lyrics;if(assets.contributions?.length&&!track.contributions.length)track.contributions=assets.contributions;}}
   root.dataset.currentSong=String(track.id);
  }
  document.title=title+" · "+artistName+" - Clear";
  const isRelease=kind==="release",count=pageTracks.length;
  root.innerHTML='<div class="detail-hero"><div class="detail-cover">'+renderCover(cover)+'</div><div class="detail-copy"><span class="detail-kicker">'+(isRelease?"Hrmnx release":kind==="demo"?"Demo":"Song")+'</span><h1>'+esc(title)+'</h1><div class="detail-meta"><a href="'+artistUrl(artist)+'">'+esc(artistName)+'</a><span>'+esc(label)+'</span>'+(date?'<span>'+esc(date)+'</span>':"")+(isRelease?'<span>'+count+' tracks</span>':"")+'</div>'+(description?'<p>'+esc(description)+'</p>':"")+'</div></div><div class="detail-actions"><button class="play-main" id="detail-play" aria-label="Play '+esc(title)+'"><svg><use href="images/icons.svg#i-play"></use></svg></button><button class="outline-button" id="detail-add"><svg><use href="images/icons.svg#i-plus"></use></svg> Add to playlist</button></div><section class="detail-track-section"><h2>'+(isRelease?"Tracklist":"More from "+esc(artistName))+'</h2><div class="song-list">'+(count?renderSongRows(pageTracks):'<div class="catalogue-empty">'+(isRelease?"No tracks have been added to this release yet.":"No other songs are available yet.")+'</div>')+'</div></section>';
  wireTracks(pageTracks);$("#detail-play")?.addEventListener("click",()=>{const target=selectedTrack||pageTracks[0];if(target)window.clearPlayer?.play(target);});$("#detail-add")?.addEventListener("click",()=>{const target=selectedTrack||pageTracks[0];if(target)window.clearPlaylists?.choose(target);});
  if(!isRelease){const current=allTracks.find(t=>String(t.id)===String(root.dataset.currentSong))||pageTracks[0];if(current){window.clearQueue=pageTracks;window.clearPlayer?.setQueue(pageTracks);}}
  else{window.clearQueue=pageTracks;window.clearPlayer?.setQueue(pageTracks);}
  if(kind==="demo"||label==="Demo"){const current=pageTracks.find(t=>t.demSlug===slug)||pageTracks[0];if(current?.packagePath){const assets=await window.clearDemAudio?.inspect(current).catch(()=>null);if(assets?.cover){current.cover=assets.cover;const img=root.querySelector(".detail-cover img");if(img)img.src=assets.cover;}}}
  pageTracks.forEach(async(t,i)=>{if(!t.packagePath)return;const assets=await window.clearDemAudio?.inspect(t).catch(()=>null);if(assets?.cover&&!t.cover){t.cover=assets.cover;const img=root.querySelectorAll(".detail-track-row .song-cover")[i]?.querySelector("img");if(img)img.src=assets.cover;}if(assets?.lyrics?.length)t.lyrics=assets.lyrics;if(assets?.contributions?.length&&!t.contributions?.length)t.contributions=assets.contributions;});
 }catch(error){console.error("Clear detail page:",error);showError("This music page could not be loaded. Please try again later.");}
});