document.addEventListener("DOMContentLoaded", () => {
 const audio=document.querySelector("#audio-element");if(!audio)return;
 const $=s=>document.querySelector(s),fmt=n=>Number.isFinite(n)?Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0"):"0:00";
 const icon=(name)=>'<svg aria-hidden="true"><use href="images/icons.svg#i-'+name+'"></use></svg>';
 const musicIcon=icon("music");
 let current=null,queue=[],queueIndex=-1,shuffle=false,loading=false,objectUrl=null,activeLyricIndex=-1,companion=null,lastBroadcast=0;
 const lyricsPanel=$("#lyrics-panel"),lyricsLines=$("#lyrics-lines"),lyricsToggle=$("#lyrics-toggle");
 function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 function normaliseLines(track){
  const raw=track?.lyrics,arr=Array.isArray(raw)?raw:(Array.isArray(raw?.rules)?raw.rules:Array.isArray(raw?.lines)?raw.lines:Array.isArray(raw?.synced_lyrics)?raw.synced_lyrics:[]);
  return arr.map((line,i)=>{let t=line.time??line.start??line.timestamp??line.start_time??line.startTime??line.offset??0;let time=typeof t==="string"&&t.includes(":")?t.split(":").reduce((n,p)=>n*60+Number(p),0):Number(t);if(time>1000)time/=1000;return{time:Number.isFinite(time)?time:0,text:String(line.text??line.lyric??line.content??line.line??""),romanized:line.romanized||"",translations:line.translations||[],index:i};}).filter(x=>x.text.trim()).sort((a,b)=>a.time-b.time);
 }
 function normaliseCredits(track){
  const raw=track?.contributions??track?.credits??[];
  if(Array.isArray(raw))return raw.map(x=>typeof x==="string"?{name:x,role:"Contributor"}:{name:x.name||x.artist_name||x.username||x.display_name||x.credit||"Contributor",role:x.role||x.credit_role||x.type||"Contributor",note:x.note||x.credit_note||""});
  if(raw&&typeof raw==="object")return Object.entries(raw).flatMap(([role,people])=>(Array.isArray(people)?people:[people]).filter(Boolean).map(p=>typeof p==="string"?{name:p,role}:{name:p.name||p.artist_name||p.username||"Contributor",role:p.role||role,note:p.note||""}));
  return [];
 }
 function activeLyric(time){const lines=normaliseLines(current);let index=-1;for(let i=0;i<lines.length;i++){if(lines[i].time<=time)index=i;else break;}return index;}
 function ensurePanels(){
  if(!$("#credits-panel")){const panel=document.createElement("aside");panel.id="credits-panel";panel.className="lyrics-panel credits-panel";panel.setAttribute("aria-label","Song credits");panel.innerHTML='<div class="lyrics-panel-head"><strong>Credits</strong><button class="lyrics-close" id="credits-close" aria-label="Close credits"><svg aria-hidden="true"><use href="images/icons.svg#i-close"></use></svg></button></div><div class="lyrics-track" id="credits-track">Choose a song to view credits</div><div class="credits-content" id="credits-content"></div>';document.body.append(panel);}
  const right=$(".player-right");if(right&&!$("#credits-toggle")){const b=document.createElement("button");b.className="lyrics-toggle";b.id="credits-toggle";b.innerHTML=icon("lyrics")+' Credits';right.insertBefore(b,right.firstChild);}
  if(right&&!$("#shuffle-toggle")){const b=document.createElement("button");b.className="player-subtle shuffle-toggle";b.id="shuffle-toggle";b.setAttribute("aria-label","Shuffle");b.title="Shuffle";b.innerHTML=icon("shuffle");right.insertBefore(b,right.firstChild);}
  if(right&&!$("#share-display-toggle")){const b=document.createElement("button");b.className="player-subtle share-display-toggle";b.id="share-display-toggle";b.title="Show lyrics and credits on another device";b.setAttribute("aria-label","Share lyrics and credits to another device");b.innerHTML=icon("share");right.insertBefore(b,right.firstChild);}
  if(right&&!$("#credits-toggle")){const b=document.createElement("button");b.className="lyrics-toggle credits-toggle";b.id="credits-toggle";b.innerHTML=icon("lyrics")+" Credits";right.insertBefore(b,right.firstChild);}
  const nowPlaying=$(".now-playing");if(nowPlaying&&!$("#player-add-to-playlist")){const add=document.createElement("button");add.className="player-add-to-playlist";add.id="player-add-to-playlist";add.type="button";add.setAttribute("aria-label","Add song to playlist");add.title="Add to playlist";add.innerHTML=icon("plus");add.style.display="none";const like=$(".player-like");if(like)like.insertAdjacentElement("afterend",add);else nowPlaying.append(add);}
  if(!$("#shuffle-style")){const style=document.createElement("style");style.id="shuffle-style";style.textContent='.shuffle-toggle.active{color:#fff!important;background:#282828;border-radius:20px}.credits-panel .credits-content{padding:18px 22px;display:grid;gap:12px}.lyrics-source{margin:26px 0 10px;padding-top:14px;border-top:1px solid #252525;color:#888;font-size:10px;letter-spacing:.03em;text-align:center}.credit-row{display:flex;justify-content:space-between;gap:15px;border-bottom:1px solid #252525;padding:8px 0}.credit-row strong{font-size:12px}.credit-row span{font-size:10px;color:#999}.player-right .lyrics-toggle{white-space:nowrap}.lyrics-panel{z-index:11}.credits-panel{z-index:11}.player-add-to-playlist{width:30px;height:30px;flex-shrink:0;border:1px solid #3a3a3a;border-radius:50%;background:#151515;color:#ddd;display:grid;place-items:center}.player-add-to-playlist svg{width:17px;height:17px}.player-add-to-playlist:hover{background:#eee;color:#080808}';document.head.append(style);}
 }
 function renderLyrics(){
  if(!lyricsLines)return;const lines=normaliseLines(current);$("#lyrics-track").textContent=current?current.title+" · "+current.artist:"Choose a song to view lyrics";
  lyricsLines.innerHTML=(lines.length?lines.map((l,i)=>'<div class="lyric-line" data-lyric="'+i+'">'+esc(l.text)+(l.romanized?'<small>'+esc(l.romanized)+'</small>':"")+'</div>').join(""):'<p class="lyrics-empty">There are no synced lyrics available for this song yet.</p>')+(current?.lyricsSource==="oco"?'<div class="lyrics-source">Lyrics provided by OCO</div>':"");
  if(lyricsToggle)lyricsToggle.disabled=!lines.length;activeLyricIndex=-1;updateLyrics();
 }
 function renderCredits(){
  const box=$("#credits-content"),toggle=$("#credits-toggle");if(!box)return;const isDemo=!!(current&&(current.demSlug||/demo/i.test(current.releaseLabel||"")));if(toggle)toggle.hidden=isDemo;if(isDemo){box.innerHTML="";return;}const credits=normaliseCredits(current);$("#credits-track").textContent=current?current.title+" · "+current.artist:"Choose a song to view credits";
  box.innerHTML=credits.length?credits.map(c=>'<div class="credit-row"><strong>'+esc(c.name)+'</strong><span>'+esc(c.role)+(c.note?" · "+esc(c.note):"")+'</span></div>').join(""):'<p class="lyrics-empty">No credits have been added to this song yet.</p>';
 }
 function updateLyrics(){
  if(!current||!lyricsLines)return;const index=activeLyric(timeNow());if(index===activeLyricIndex)return;activeLyricIndex=index;
  lyricsLines.querySelectorAll(".lyric-line").forEach((el,i)=>el.classList.toggle("active",i===index));
  const line=index>=0?lyricsLines.querySelector('[data-lyric="'+index+'"]'):null;
  if(line&&lyricsPanel?.classList.contains("open"))line.scrollIntoView({block:"center",behavior:"smooth"});
 }
 function setPlayIcon(playing){const b=$("#player-play");if(b)b.innerHTML=icon(playing?"pause":"play");}
 function timeNow(){return Number.isFinite(audio.currentTime)?audio.currentTime:0;}
 function durationNow(){return Number.isFinite(audio.duration)?audio.duration:0;}
 function updateUI(){
  if(!current)return;const d=durationNow(),t=timeNow(),seek=$("#seek-bar");if(seek&&d)seek.value=String(Math.round(t/d*1000));
  if($("#current-time"))$("#current-time").textContent=fmt(t);if($("#duration")&&d)$("#duration").textContent=fmt(d);updateLyrics();broadcastState(false);
 }
 function updateMediaSession(){
  if(!("mediaSession"in navigator)||!current)return;
  try{
   const artwork=current.cover&&/^(https?:|blob:)/i.test(current.cover)?[{src:current.cover,sizes:"512x512"}]:[];
   const isDemo=/demo/i.test(current.releaseLabel||"");
   navigator.mediaSession.metadata=new MediaMetadata({title:(current.title||"Clear")+(isDemo?" (Demo)":""),artist:current.artist||"Hrmnx Entertainment",album:current.releaseLabel||"Clear",artwork});
   navigator.mediaSession.playbackState=audio.paused?"paused":"playing";
   installMediaActions();
   if(durationNow()&&navigator.mediaSession.setPositionState)navigator.mediaSession.setPositionState({duration:durationNow(),playbackRate:audio.playbackRate,position:Math.min(timeNow(),durationNow())});
  }catch(e){console.debug("Media Session metadata unavailable",e);}
 }
 function installMediaActions(){
  if(!("mediaSession"in navigator))return;
  const actions={play:()=>audio.play().catch(()=>{}),pause:()=>audio.pause(),previoustrack:()=>previous(),nexttrack:()=>next(),seekto:d=>{if(Number.isFinite(d.seekTime))audio.currentTime=d.seekTime;}};
  for(const [name,fn] of Object.entries(actions)){try{navigator.mediaSession.setActionHandler(name,fn);}catch(_){}}
  for(const name of ["seekbackward","seekforward"]){try{navigator.mediaSession.setActionHandler(name,null);}catch(_){}}
 }
 function togglePanel(panel,other,open){if(!panel)return;const next=open??!panel.classList.contains("open");panel.classList.toggle("open",next);if(next)other?.classList.remove("open");}
 function releaseObjectUrl(){if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}}
 function audioBufferToWav(buffer){
  const channels=buffer.numberOfChannels,length=buffer.length*channels*2+44,array=new ArrayBuffer(length),view=new DataView(array);let offset=0;
  const write=(s)=>{for(let i=0;i<s.length;i++)view.setUint8(offset++,s.charCodeAt(i));};
  write("RIFF");view.setUint32(offset,36+buffer.length*channels*2,true);offset+=4;write("WAVE");write("fmt ");view.setUint32(offset,16,true);offset+=4;view.setUint16(offset,1,true);offset+=2;view.setUint16(offset,channels,true);offset+=2;view.setUint32(offset,buffer.sampleRate,true);offset+=4;view.setUint32(offset,buffer.sampleRate*channels*2,true);offset+=4;view.setUint16(offset,channels*2,true);offset+=2;view.setUint16(offset,16,true);offset+=2;write("data");view.setUint32(offset,buffer.length*channels*2,true);offset+=4;
  const data=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));for(let i=0;i<buffer.length;i++)for(let c=0;c<channels;c++){let sample=Math.max(-1,Math.min(1,data[c][i]));view.setInt16(offset,sample<0?sample*0x8000:sample*0x7fff,true);offset+=2;}
  return new Blob([array],{type:"audio/wav"});
 }
 async function resolveAudio(track){
  if(!track.ocoTrackId&&!track.clearStreamSessionId&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(track.id||""))){
   try{const response=await fetch("https://bftgnubawqwvpbqkldpm.supabase.co/functions/v1/clear-stream-session",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4"},body:JSON.stringify({track_id:track.id})});if(response.ok){const session=await response.json();track.clearStreamSessionId=session.stream_session_id;track.clearStreamToken=session.stream_token;track.clearStreamListenedSeconds=0;track.clearStreamLastTime=null;track.clearStreamRecorded=false;}}catch(error){console.debug("Clear stream session unavailable",error);}
  }
  if(track.packagePath){const buffer=await window.clearDemAudio.load(track);return URL.createObjectURL(audioBufferToWav(buffer));}
  if(track.ocoTrackId){
   const response=await fetch("https://bftgnubawqwvpbqkldpm.supabase.co/functions/v1/oco-stream-url",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4"},body:JSON.stringify({track_id:track.ocoTrackId})});
   if(!response.ok)throw new Error("This OCO master is not currently available in Clear.");
   const payload=await response.json();if(!payload.url)throw new Error("OCO did not return an audio stream.");track.ocoStreamSessionId=payload.stream_session_id||null;track.ocoStreamToken=payload.stream_token||null;track.ocoStreamRecorded=false;track.ocoStreamListenedSeconds=0;track.ocoStreamLastTime=null;return payload.url;
  }
  return track.audio||track.audioUrl||null;
 }
 function queueFromTrack(track){
  const source=Array.isArray(window.clearQueue)&&window.clearQueue.length?window.clearQueue:(Array.isArray(window.clearTracks)?window.clearTracks:[]);
  const index=source.findIndex(x=>String(x.id)===String(track.id)||x.title===track.title&&x.artist===track.artist);
  if(index>=0){queue=source.slice();queueIndex=index;}else{queue=[track];queueIndex=0;}
 }
 async function play(track,options={}){
  if(window.clearRadio?.isActive())window.clearRadio.stop();
  if(!track||loading)return; if(!options.keepQueue)queueFromTrack(track);
  current=track;const addButton=$("#player-add-to-playlist");if(addButton)addButton.style.display="grid";loading=true;setPlayIcon(false);releaseObjectUrl();audio.pause();audio.removeAttribute("src");audio.load();
  $("#player-title").textContent=track.title||"Unknown song";$("#player-artist").textContent=track.artist||"";if($("#credits-toggle"))$("#credits-toggle").hidden=!!(track.demSlug||/demo/i.test(track.releaseLabel||""));renderCredits();
  const cover=$("#mini-cover");if(cover){cover.innerHTML=track.cover?'<img src="'+esc(track.cover)+'" alt="">':musicIcon;const img=cover.querySelector("img");img?.addEventListener("error",async()=>{try{const assets=await window.clearDemAudio?.inspect(track);if(assets?.cover){track.cover=assets.cover;cover.innerHTML='<img src="'+esc(assets.cover)+'" alt="">';updateMediaSession();}else cover.innerHTML=musicIcon;}catch(_){cover.innerHTML=musicIcon;}},{once:true});}
  try{
   if(track.packagePath){const assets=await window.clearDemAudio?.inspect(track).catch(()=>null);if(assets){if(assets.lyrics?.length&&!normaliseLines(track).length)track.lyrics=assets.lyrics;if(assets.cover&&!track.cover)track.cover=assets.cover;if(assets.contributions&&!track.contributions)track.contributions=assets.contributions;}}
   renderLyrics();renderCredits();updateMediaSession();broadcastState(true);
   const src=await resolveAudio(track);if(!src)throw new Error("Audio is not available for this song.");
   if(track.packagePath)objectUrl=src;audio.src=src;audio.load();await audio.play();setPlayIcon(true);updateMediaSession();updateUI();
  }catch(e){console.error("Clear playback:",e);$("#player-artist").textContent=(track.artist||"")+" · "+(e.message||"audio unavailable");setPlayIcon(false);}
  finally{loading=false;}
 }
 async function recordOcoStream(){if(!current?.ocoTrackId||!current.ocoStreamSessionId||!current.ocoStreamToken||current.ocoStreamRecorded||audio.paused)return;const now=Date.now(),last=current.ocoStreamLastTime;current.ocoStreamLastTime=now;if(last!==null){const delta=(now-last)/1000;if(delta>0&&delta<15)current.ocoStreamListenedSeconds=(current.ocoStreamListenedSeconds||0)+delta;}if((current.ocoStreamListenedSeconds||0)<30)return;try{const response=await fetch("https://bftgnubawqwvpbqkldpm.supabase.co/functions/v1/oco-record-stream",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4"},body:JSON.stringify({stream_session_id:current.ocoStreamSessionId,stream_token:current.ocoStreamToken})});if(!response.ok)return;const result=await response.json();if(result.counted||result.reason==="already_counted")current.ocoStreamRecorded=true;}catch(error){console.debug("OCO stream count will retry",error);}}
 async function recordClearStream(){if(!current?.clearStreamSessionId||!current.clearStreamToken||current.clearStreamRecorded||audio.paused)return;const now=Date.now(),last=current.clearStreamLastTime;current.clearStreamLastTime=now;if(last!==null){const delta=(now-last)/1000;if(delta>0&&delta<15)current.clearStreamListenedSeconds=(current.clearStreamListenedSeconds||0)+delta;}if((current.clearStreamListenedSeconds||0)<30)return;try{const response=await fetch("https://bftgnubawqwvpbqkldpm.supabase.co/functions/v1/clear-record-stream",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4"},body:JSON.stringify({stream_session_id:current.clearStreamSessionId,stream_token:current.clearStreamToken})});if(!response.ok)return;const result=await response.json();if(result.counted||result.reason==="already_counted")current.clearStreamRecorded=true;}catch(error){console.debug("Clear stream count will retry",error);}}
 function next(){
  if(!queue.length)return;let i;if(shuffle&&queue.length>1){do{i=Math.floor(Math.random()*queue.length);}while(i===queueIndex);}else i=(queueIndex+1)%queue.length;
  queueIndex=i;play(queue[i],{keepQueue:true});
 }
 function previous(){if(timeNow()>3){audio.currentTime=0;return;}if(!queue.length)return;queueIndex=(queueIndex-1+queue.length)%queue.length;play(queue[queueIndex],{keepQueue:true});}
 function toggleShuffle(){shuffle=!shuffle;$("#shuffle-toggle")?.classList.toggle("active",shuffle);$("#shuffle-toggle")?.setAttribute("aria-pressed",String(shuffle));}
 function lyricsOpen(open){togglePanel(lyricsPanel,$("#credits-panel"),open);lyricsToggle?.setAttribute("aria-expanded",String(lyricsPanel?.classList.contains("open")));}
 function creditsOpen(open){if(current&&(current.demSlug||/demo/i.test(current.releaseLabel||"")))return;renderCredits();const panel=$("#credits-panel");togglePanel(panel,lyricsPanel,open);$("#credits-toggle")?.setAttribute("aria-expanded",String(panel?.classList.contains("open")));}
 async function startCompanion(){
  if(!window.clearSupabase)return alert("Device sharing is unavailable.");
  if(companion){await companion.unsubscribe();companion=null;$("#share-display-toggle").classList.remove("active");return;}
  const room=crypto.randomUUID(),channel=clearSupabase.channel("clear-companion-"+room,{config:{broadcast:{self:false}}});
  const status=await channel.subscribe();if(status!=="SUBSCRIBED"){alert("Could not connect device sharing.");return;}
  companion=channel;$("#share-display-toggle").classList.add("active");
  const url=new URL("companion.html",location.href);url.searchParams.set("room",room);
  try{await navigator.clipboard.writeText(url.href);alert("Companion display link copied. Open it on your other device.");}catch(_){prompt("Open this link on your other device:",url.href);}
  broadcastState(true);
 }
 function broadcastState(force){
  if(!companion||!current)return;const now=Date.now();if(!force&&now-lastBroadcast<1800)return;lastBroadcast=now;
  const payload={title:current.title,artist:current.artist,cover:current.cover||"",releaseLabel:current.releaseLabel||"",lyrics:normaliseLines(current),credits:normaliseCredits(current),time:timeNow(),duration:durationNow(),playing:!audio.paused,active:activeLyric(timeNow()),updatedAt:now};
  companion.send({type:"broadcast",event:"player-state",payload}).catch(()=>{});
 }
 ensurePanels();installMediaActions();
 $("#player-play")?.addEventListener("click",()=>{if(window.clearRadio?.isActive()){window.clearRadio.toggle();return;}if(loading)return;if(audio.paused){if(!audio.src&&current)play(current);else audio.play().catch(()=>{});}else audio.pause();});
 audio.addEventListener("play",()=>{setPlayIcon(true);updateMediaSession();broadcastState(true);});
 audio.addEventListener("pause",()=>{setPlayIcon(false);updateMediaSession();broadcastState(true);});
 audio.addEventListener("timeupdate",()=>{updateUI();updateMediaSession();recordOcoStream();recordClearStream();});
 audio.addEventListener("loadedmetadata",()=>{updateUI();updateMediaSession();});
 audio.addEventListener("ended",next);
 audio.addEventListener("error",()=>{if(current&&!loading)$("#player-artist").textContent=current.artist+" · audio unavailable";setPlayIcon(false);});
 $("#seek-bar")?.addEventListener("input",e=>{if(window.clearRadio?.isActive())return;if(durationNow())audio.currentTime=durationNow()*Number(e.target.value)/1000;});
 $("#volume-bar")?.addEventListener("input",e=>{if(window.clearRadio?.isActive())window.clearRadio.setVolume(Number(e.target.value));else audio.volume=Number(e.target.value);});
 let radioMuted=false;$("#volume-toggle")?.addEventListener("click",()=>{if(window.clearRadio?.isActive()){radioMuted=!radioMuted;window.clearRadio.setVolume(radioMuted?0:Number($("#volume-bar")?.value||.8));$("#volume-toggle").innerHTML=icon(radioMuted?"volume-x":"volume");return;}audio.muted=!audio.muted;if($("#volume-toggle"))$("#volume-toggle").innerHTML=icon(audio.muted?"volume-x":"volume");});
 $("#lyrics-toggle")?.addEventListener("click",()=>lyricsOpen());$("#lyrics-close")?.addEventListener("click",()=>lyricsOpen(false));
 $("#credits-toggle")?.addEventListener("click",()=>creditsOpen());$("#credits-close")?.addEventListener("click",()=>creditsOpen(false));
 $("#shuffle-toggle")?.addEventListener("click",toggleShuffle);$("#share-display-toggle")?.addEventListener("click",startCompanion);
 $("#player-add-to-playlist")?.addEventListener("click",()=>{if(!current)return;if(window.clearPlaylists?.choose){window.clearPlaylists.choose(current);return;}window.dispatchEvent(new CustomEvent("clear:add-song",{detail:current}));});
 const controls=$(".player-controls");if(controls){const buttons=controls.querySelectorAll(".player-subtle");if(buttons[0]){buttons[0].addEventListener("click",()=>{if(!window.clearRadio?.isActive())previous();});buttons[0].setAttribute("aria-label","Previous song");}if(buttons[1]){buttons[1].addEventListener("click",()=>{if(!window.clearRadio?.isActive())next();});buttons[1].setAttribute("aria-label","Next song");}}
 window.clearPlayer={play,current:()=>current,currentTime:timeNow,next,previous,setQueue:(items)=>{queue=Array.isArray(items)?items.slice():[];queueIndex=-1;},toggleShuffle};
});