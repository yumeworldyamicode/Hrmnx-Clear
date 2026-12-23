document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.clearSupabase,box=document.querySelector("#public-playlist-content"),params=new URLSearchParams(location.search),id=params.get("id"),embed=params.get("embed")==="1";
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 if(embed)document.body.classList.add("playlist-embed-mode");
 const bg=params.get("bg"),textColor=params.get("text"),font=params.get("font");
 if(bg==="transparent"||/^#[0-9a-f]{6}$/i.test(bg||""))document.documentElement.style.setProperty("--embed-bg",bg);
 if(/^#[0-9a-f]{6}$/i.test(textColor||""))document.documentElement.style.setProperty("--embed-text",textColor);
 const fonts={"DM Sans":'"DM Sans",Arial,sans-serif',"Manrope":'"Manrope",Arial,sans-serif',"Arial":"Arial,sans-serif","Georgia":"Georgia,serif","monospace":"ui-monospace,Consolas,monospace"};
 if(fonts[font])document.documentElement.style.setProperty("--embed-font",fonts[font]);
 if(!db||!box||!id){if(box)box.textContent="Playlist not found.";return;}
 let songs=[],active=-1,rows;
 const audio=el("audio","public-playlist-audio");audio.preload="none";audio.controls=true;
 const status=el("p","public-playlist-status","Choose a song to play.");
 const player=el("section","public-playlist-player");player.append(el("strong","","Now playing"),status,audio);
 async function resolve(song){
  if(song.audioPath||song.audio_path){const path=song.audioPath||song.audio_path;const {data,error}=await db.storage.from("clear-user-audio").createSignedUrl(path,3600);if(error)throw error;return data.signedUrl;}
  if(song.ocoTrackId||song.oco_track_id){const response=await fetch("https://bftgnubawqwvpbqkldpm.supabase.co/functions/v1/oco-stream-url",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4"},body:JSON.stringify({track_id:song.ocoTrackId||song.oco_track_id})});if(!response.ok)throw new Error("This OCO track is not currently available.");const payload=await response.json();if(!payload.url)throw new Error("No audio stream was returned.");return payload.url;}
  if(song.audio||song.audioUrl)return song.audio||song.audioUrl;
  if(song.youtubeUrl||song.youtube_url){window.open(song.youtubeUrl||song.youtube_url,"_blank","noopener,noreferrer");throw new Error("This song opens on YouTube.");}
  throw new Error("This song has no public playback source.");
 }
 async function play(index){
  if(index<0||index>=songs.length)return;active=index;const song=songs[index];status.textContent="Loading "+(song.title||"song")+"…";
  try{const src=await resolve(song);audio.src=src;audio.load();await audio.play();status.textContent=(song.title||"Untitled")+" · "+(song.artist||"");rows.querySelectorAll("[data-song]").forEach((b,i)=>b.setAttribute("aria-current",String(i===index)));}
  catch(error){status.textContent=error.message||"Unable to play this song.";}
 }
 audio.addEventListener("ended",()=>{if(active+1<songs.length)play(active+1);});
 try{
  const {data:item,error}=await db.from("clear_user_playlists").select("id,user_id,name,description,cover,songs,is_public").eq("id",id).eq("is_public",true).maybeSingle();
  if(error)throw error;if(!item){box.textContent="This playlist is private or unavailable.";return;}
  songs=Array.isArray(item.songs)?item.songs:[];
  document.title=item.name+" | Clear";
  const hero=el("div","playlist-hero"),cover=el("div","playlist-cover"),details=el("div","playlist-details");
  if(item.cover){const img=el("img");img.src=item.cover;img.alt="";cover.append(img);}else cover.textContent="♪";
  details.append(el("span","artist-type","Public playlist"),el("h1","",item.name),el("p","",item.description||""),el("span","playlist-meta",songs.length+" songs"));hero.append(cover,details);
  const list=el("section","content-section"),head=el("div","section-heading");head.append(el("h2","","Songs"));list.append(head);
  rows=el("div","song-list");
  songs.forEach((song,index)=>{const row=el("div","song-row"),button=el("button","public-play-song","▶"),art=el("div","song-cover"),copy=el("div","song-title");button.type="button";button.setAttribute("aria-label","Play "+(song.title||"song"));button.dataset.song=String(index);button.addEventListener("click",()=>play(index));if(song.cover){const img=el("img");img.src=song.cover;img.alt="";art.append(img);}copy.append(el("strong","",song.title||"Untitled"),el("span","",song.artist||""));row.append(el("span","song-number",String(index+1)),button,art,copy,el("span","song-album",song.releaseLabel||""));rows.append(row);});
  if(!songs.length)rows.append(el("div","catalogue-empty","This playlist has no songs yet."));
  list.append(rows);
  player.hidden=!songs.length;box.replaceChildren(hero,player,list);
 }catch(error){console.error(error);box.textContent="Unable to load this playlist.";}
});