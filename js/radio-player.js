/* Synchronized Nemawashi Radio playback. The broadcast clock lives in Supabase,
   so the schedule keeps advancing even when there are no listeners. */
(() => {
 const $=s=>document.querySelector(s);
 const esc=v=>String(v??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const fmt=n=>{n=Math.max(0,Math.floor(Number(n)||0));return Math.floor(n/60)+":"+String(n%60).padStart(2,"0");};
 const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><use href="images/icons.svg#i-'+name+'"></use></svg>';
 let active=false,playing=false,station=null,timeline=[],cycleDuration=0,anchorMs=0,ctx=null,master=null,timer=null,scheduled=new Map(),panel=null,volume=.8,nowKey="",keepAlive=null;
 function ensurePanel(){
  if(panel)return;
  panel=document.createElement("aside");panel.id="radio-listening-panel";panel.className="radio-listening-panel";panel.setAttribute("aria-label","Live radio station");
  panel.innerHTML='<div class="radio-panel-top"><div class="radio-panel-brand"><i></i> ON AIR</div><button id="radio-panel-close" aria-label="Close radio panel">'+icon("close")+'</button></div><div class="radio-panel-scroll"><div class="radio-panel-banner" id="radio-panel-banner"></div><div class="radio-panel-heading"><span id="radio-panel-genre">NEMAWASHI RADIO</span><h2 id="radio-panel-name">Radio station</h2><p id="radio-panel-description"></p></div><section class="radio-panel-now"><div class="radio-panel-section-head"><span>NOW PLAYING</span><b><i></i> LIVE</b></div><div class="radio-panel-track"><div id="radio-panel-cover" class="radio-panel-cover">'+icon("music")+'</div><div><strong id="radio-panel-track-title">Connecting…</strong><span id="radio-panel-track-artist"></span><small id="radio-panel-track-kind">LIVE BROADCAST</small></div></div><div class="radio-panel-progress"><span id="radio-panel-elapsed">0:00</span><div><i id="radio-panel-progress-fill"></i></div><span>LIVE</span></div></section><div class="radio-panel-controls"><button id="radio-panel-play" aria-label="Pause listening">'+icon("pause")+'</button><div><strong id="radio-panel-status">Listening live</strong><span>The station continues when you leave</span></div><button id="radio-panel-volume" aria-label="Mute radio">'+icon("volume")+'</button></div><section class="radio-panel-upnext"><div class="radio-panel-section-head"><span>COMING UP</span><small id="radio-panel-queue-count"></small></div><div id="radio-panel-queue"></div></section><section class="radio-panel-about"><span>ABOUT THIS STATION</span><p id="radio-panel-about"></p><small>Broadcast by Nemawashi Radio</small></section></div><div class="radio-panel-bottom"><button id="radio-panel-leave">Leave station</button><span>Clear FM · a mix of everything.</span></div>';
  document.body.append(panel);
  const css=[
  ".radio-listening-panel{position:fixed;z-index:24;right:9px;top:9px;bottom:101px;width:min(370px,calc(100vw - 18px));background:#0b0b0b;border:1px solid #333;box-shadow:0 18px 70px #000b;display:flex;flex-direction:column;transform:translateX(calc(100% + 24px));opacity:0;pointer-events:none;transition:transform .32s cubic-bezier(.2,.8,.2,1),opacity .25s;color:#f5f5f5}",
  ".radio-listening-panel.open{transform:translateX(0);opacity:1;pointer-events:auto}.radio-panel-top{height:48px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;padding:0 17px;border-bottom:1px solid #252525}",
  ".radio-panel-brand{display:flex;align-items:center;gap:8px;font-size:9px;letter-spacing:2px;font-weight:700;color:#ddd}.radio-panel-brand i,.radio-panel-section-head b i{width:7px;height:7px;border-radius:50%;background:#e44;box-shadow:0 0 12px #e44;display:inline-block}",
  ".radio-panel-top button{border:0;background:transparent;color:#aaa;width:30px;height:30px;display:grid;place-items:center}.radio-panel-top button svg{width:18px;height:18px}.radio-panel-scroll{overflow:auto;min-height:0;flex:1;padding:16px 18px 24px}",
  ".radio-panel-banner{height:116px;background:linear-gradient(120deg,#333,#121212);background-size:cover;background-position:center;border:1px solid #303030;position:relative}.radio-panel-banner:after{content:'';position:absolute;inset:0;background:linear-gradient(0deg,#0009,transparent 70%)}",
  ".radio-panel-heading{padding:16px 0 20px}.radio-panel-heading>span,.radio-panel-section-head,.radio-panel-about>span{font-size:9px;letter-spacing:1.6px;color:#8f8f8f;font-weight:700}.radio-panel-heading h2{font:700 26px/1.1 Manrope,sans-serif;letter-spacing:-1px;margin:7px 0}.radio-panel-heading p{font-size:11px;line-height:1.6;color:#888;margin:0}",
  ".radio-panel-now{padding:15px 0;border-top:1px solid #272727;border-bottom:1px solid #272727}.radio-panel-section-head{display:flex;align-items:center;justify-content:space-between}.radio-panel-section-head b{color:#e77;font-size:9px;letter-spacing:1px}.radio-panel-section-head b i{width:6px;height:6px;margin-right:5px}",
  ".radio-panel-track{display:flex;align-items:center;gap:13px;margin:14px 0}.radio-panel-cover{width:66px;height:66px;flex-shrink:0;background:#1c1c1c;border:1px solid #333;display:grid;place-items:center;overflow:hidden;color:#777}.radio-panel-cover img{width:100%;height:100%;object-fit:cover}.radio-panel-track>div:last-child{display:grid;gap:5px;min-width:0}.radio-panel-track strong{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.radio-panel-track span{font-size:11px;color:#999}.radio-panel-track small{font-size:8px;letter-spacing:1px;color:#777}",
  ".radio-panel-progress{display:flex;align-items:center;gap:8px;font-size:9px;color:#888}.radio-panel-progress>div{height:3px;flex:1;background:#292929;overflow:hidden}.radio-panel-progress i{display:block;width:0;height:100%;background:#ddd}",
  ".radio-panel-controls{display:flex;align-items:center;gap:12px;padding:17px 0;border-bottom:1px solid #272727}.radio-panel-controls>button:first-child{width:39px;height:39px;border-radius:50%;border:0;background:#eee;color:#080808;display:grid;place-items:center}.radio-panel-controls>button:first-child svg{width:18px;height:18px}.radio-panel-controls>div{display:grid;gap:4px;flex:1}.radio-panel-controls strong{font-size:11px}.radio-panel-controls span{font-size:9px;color:#888}.radio-panel-controls>button:last-child{border:1px solid #383838;background:#141414;color:#ddd;width:31px;height:31px;border-radius:50%;display:grid;place-items:center}.radio-panel-controls>button:last-child svg{width:16px;height:16px}",
  ".radio-panel-upnext{padding:17px 0;border-bottom:1px solid #272727}.radio-panel-upnext #radio-panel-queue{display:grid;gap:0;margin-top:8px}.radio-queue-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #1e1e1e}.radio-queue-cover{width:34px;height:34px;flex-shrink:0;background:#1b1b1b;display:grid;place-items:center;overflow:hidden;color:#777}.radio-queue-cover img{width:100%;height:100%;object-fit:cover}.radio-queue-copy{display:grid;gap:3px;min-width:0}.radio-queue-copy strong{font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.radio-queue-copy span{font-size:9px;color:#888}.radio-queue-kind{margin-left:auto;color:#777;font-size:8px;letter-spacing:1px}",
  ".radio-panel-about{padding:17px 0}.radio-panel-about p{font-size:10px;line-height:1.7;color:#999}.radio-panel-about small{font-size:9px;color:#666}.radio-panel-bottom{flex-shrink:0;border-top:1px solid #272727;padding:11px 15px;display:flex;align-items:center;justify-content:space-between;gap:8px}.radio-panel-bottom button{background:transparent;border:1px solid #444;color:#bbb;padding:7px 10px;font-size:9px}.radio-panel-bottom span{font-size:8px;color:#777;white-space:nowrap}",
  ".radio-listening .player .progress-row{visibility:hidden}.radio-listening .player-controls>.player-subtle{opacity:.25;pointer-events:none}.radio-listening .player-center:after{content:'LIVE RADIO';display:block;text-align:center;font-size:7px;letter-spacing:2px;color:#e77;margin-top:-3px}.radio-listening-panel svg{width:18px;height:18px;display:block}",
  "@media(max-width:640px){.radio-listening-panel{right:0;top:0;bottom:76px;width:100%;border:0}.radio-panel-banner{height:105px}.radio-panel-scroll{padding:13px 17px 20px}.radio-panel-heading h2{font-size:23px}.radio-panel-bottom{padding:9px 14px}}"
  ].join("");
  const style=document.createElement("style");style.id="radio-listening-styles";style.textContent=css;document.head.append(style);
  $("#radio-panel-close").addEventListener("click",()=>panel.classList.remove("open"));
  $("#radio-panel-leave").addEventListener("click",stopListening);
  $("#radio-panel-play").addEventListener("click",toggle);
  $("#radio-panel-volume").addEventListener("click",()=>{volume=volume?0:.8;if(master)master.gain.value=volume;$("#radio-panel-volume").innerHTML=icon(volume?"volume":"volume-x");});
 }
 function openPanel(){ensurePanel();panel.classList.add("open");document.body.classList.add("radio-listening");}
 function elapsed(){return Math.max(0,(Date.now()-anchorMs)/1000);}
 function currentPosition(){
  const e=elapsed(),cycle=Math.floor(e/cycleDuration),position=e-cycle*cycleDuration;let index=0;
  for(let i=0;i<timeline.length;i++){if(timeline[i].start<=position+.0001)index=i;else break;}
  return{cycle,position,index,item:timeline[index],offset:Math.max(0,position-timeline[index].start)};
 }
 function occurrence(cycle,index){return{item:timeline[index],cycle,index,start:cycle*cycleDuration+timeline[index].start,key:cycle+":"+index};}
 function scheduleOne(o,e){
  if(!playing||scheduled.has(o.key)||o.start+o.item.duration<=e)return;
  const offset=Math.max(0,e-o.start),when=ctx.currentTime+Math.max(0,o.start-e),source=ctx.createBufferSource(),gain=ctx.createGain();
  source.buffer=o.item.buffer;
  const fi=Number((o.item.type==="separator"?station.separator_fade_in_ms:station.song_fade_in_ms)||0)/1000;
  const fo=Number((o.item.type==="separator"?station.separator_fade_out_ms:station.song_fade_out_ms)||0)/1000;
  const remaining=Math.max(0,o.item.duration-offset),level=offset>0?(fi>offset?offset/Math.max(.001,fi):1):(fi>0?0:1);
  gain.gain.setValueAtTime(level,when);
  if(offset===0&&fi>0)gain.gain.linearRampToValueAtTime(1,when+Math.min(fi,o.item.duration));
  else if(offset>0&&fi>offset)gain.gain.linearRampToValueAtTime(1,when+(fi-offset));
  if(fo>0&&remaining>fo)gain.gain.setValueAtTime(1,when+remaining-fo);
  if(fo>0)gain.gain.linearRampToValueAtTime(0,when+remaining);else gain.gain.setValueAtTime(1,when+remaining);
  source.connect(gain);gain.connect(master);scheduled.set(o.key,{source,gain});
  source.onended=()=>{scheduled.delete(o.key);try{source.disconnect();gain.disconnect();}catch(_){}};
  try{source.start(when,offset);}catch(error){scheduled.delete(o.key);console.warn("Radio source schedule failed",error);}
 }
 function scheduleWindow(){
  if(!playing||!ctx||!cycleDuration)return;const e=elapsed(),cycle=Math.floor(e/cycleDuration);
  for(let c=cycle-1;c<=cycle+2;c++)for(let i=0;i<timeline.length;i++)scheduleOne(occurrence(c,i),e);
 }
 function stopSources(){if(keepAlive){try{keepAlive.stop();keepAlive.disconnect();}catch(_){}keepAlive=null;}for(const node of scheduled.values()){try{node.source.onended=null;node.source.stop();node.source.disconnect();node.gain.disconnect();}catch(_){}}scheduled.clear();}
 function renderPanel(){
  $("#radio-panel-banner").style.backgroundImage=station.banner_url?"url('"+String(station.banner_url).replace(/['\\]/g,"")+"')":"linear-gradient(120deg,#333,#121212)";
  $("#radio-panel-genre").textContent=(station.genre||"MIXED")+" · NEMAWASHI RADIO";$("#radio-panel-name").textContent=station.name;
  $("#radio-panel-description").textContent=station.description||"A mix of everything, broadcast live.";
  $("#radio-panel-about").textContent=station.description||"A curated mix of music and artist highlights.";
 }
 function renderCurrent(){
  if(!timeline.length)return;const pos=currentPosition(),item=pos.item;if(!item)return;
  const key=pos.cycle+":"+pos.index;
  if(nowKey!==key){
   nowKey=key;const cover=item.track.cover||"";
   $("#radio-panel-cover").innerHTML=cover?'<img src="'+esc(cover)+'" alt="">':icon("music");
   $("#radio-panel-track-title").textContent=item.track.title;$("#radio-panel-track-artist").textContent=item.track.artist||station.name;
   if("mediaSession" in navigator&&typeof MediaMetadata!=="undefined"){try{navigator.mediaSession.metadata=new MediaMetadata({title:item.track.title+(item.type==="song"&&/demo/i.test(item.track.releaseLabel||"")?" (Demo)":""),artist:item.track.artist||station.name,album:station.name,artwork:item.track.cover?[{src:item.track.cover,sizes:"512x512"}]:[]});navigator.mediaSession.playbackState=playing?"playing":"paused";navigator.mediaSession.setActionHandler("play",()=>{if(!playing)toggle();});navigator.mediaSession.setActionHandler("pause",()=>{if(playing)toggle();});}catch(_){}}
   $("#radio-panel-track-kind").textContent=item.type==="separator"?"STATION IDENT":"NOW PLAYING · "+(item.track.releaseLabel||"MUSIC");
   const mini=$("#mini-cover");if(mini)mini.innerHTML=cover?'<img src="'+esc(cover)+'" alt="">':icon("music");
   if($("#player-title"))$("#player-title").textContent=item.track.title;
   if($("#player-artist"))$("#player-artist").textContent=(item.track.artist||"")+" · "+station.name;
  }
  $("#radio-panel-elapsed").textContent=fmt(pos.offset);$("#radio-panel-progress-fill").style.width=(Math.min(1,pos.offset/item.duration)*100)+"%";
  const upcoming=[];for(let step=1;step<=timeline.length&&upcoming.length<4;step++){const it=timeline[(pos.index+step)%timeline.length];if(it.type==="song")upcoming.push(it);}
  $("#radio-panel-queue-count").textContent=upcoming.length+" UP NEXT";
  $("#radio-panel-queue").innerHTML=upcoming.map(it=>'<div class="radio-queue-row"><div class="radio-queue-cover">'+(it.track.cover?'<img src="'+esc(it.track.cover)+'" alt="">':icon("music"))+'</div><div class="radio-queue-copy"><strong>'+esc(it.track.title)+'</strong><span>'+esc(it.track.artist||"Hrmnx")+'</span></div><span class="radio-queue-kind">UP NEXT</span></div>').join("");
 }
 function tick(){if(active){renderCurrent();scheduleWindow();}}
 async function decodeSeparator(separator){
  const {data,error}=await window.clearSupabase.storage.from("nemawashi-radio-separators").download(separator.storage_path);if(error)throw error;
  const bytes=new Uint8Array(await data.arrayBuffer());if(bytes.length<12||new TextDecoder().decode(bytes.slice(0,8))!=="NMWSEPR1")throw new Error("Invalid .seperator file: "+separator.title);
  const length=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(8,true);if(length<=0||12+length>=bytes.length)throw new Error("Invalid separator metadata: "+separator.title);
  const meta=JSON.parse(new TextDecoder().decode(bytes.slice(12,12+length)));if(meta.format!=="nemawashi-seperator"||meta.version!==1)throw new Error("Unsupported separator format.");
  return ctx.decodeAudioData(bytes.slice(12+length).buffer);
 }
 function deterministicIndex(seed,index,count){let hash=0;for(let i=0;i<String(seed).length;i++)hash=(hash*31+String(seed).charCodeAt(i))>>>0;return((hash+index*2654435761)>>>0)%count;}
 function buildTimeline(tracks,separators){
  const songs=tracks.filter(t=>t.buffer&&t.buffer.duration>0),seps=separators.filter(s=>s.buffer&&s.buffer.duration>0);
  if(!songs.length)throw new Error("This station has no playable songs. Add public DEM audio to its station playlist first.");
  timeline=[];
  songs.forEach((track,index)=>{timeline.push({type:"song",track,buffer:track.buffer,duration:track.buffer.duration});if(seps.length){const sep=station.separator_mode==="ordered"?seps[index%seps.length]:seps[deterministicIndex(station.id,index,seps.length)];timeline.push({type:"separator",track:{title:sep.title||"Station ident",artist:station.name,cover:station.avatar_url||"",releaseLabel:"Station ident"},buffer:sep.buffer,duration:sep.buffer.duration});}});
  let cursor=0;
  timeline.forEach((item,index)=>{item.start=cursor;const next=timeline[(index+1)%timeline.length];const overlap=item.type==="song"&&next.type==="separator"?Number(station.song_separator_overlap_ms||0)/1000:item.type==="separator"&&next.type==="song"?Number(station.separator_song_overlap_ms||0)/1000:0;cursor+=Math.max(.05,item.duration-overlap);});
  cycleDuration=Math.max(1,cursor);
 }
 async function listen(nextStation,tracks,separators){
  if(active)stopListening();document.querySelector("#audio-element")?.pause();ensurePanel();station=nextStation;active=true;playing=false;nowKey="";const addButton=$("#player-add-to-playlist");if(addButton)addButton.style.display="none";openPanel();renderPanel();
  const Context=window.AudioContext||window.webkitAudioContext;if(!Context)throw new Error("Live radio requires Web Audio support.");
  ctx=new Context();master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);
  keepAlive=ctx.createOscillator();const silentGain=ctx.createGain();silentGain.gain.value=0;keepAlive.connect(silentGain);silentGain.connect(ctx.destination);keepAlive.start();
  const resume=ctx.resume().catch(()=>{});
  try{
   $("#radio-panel-status").textContent="Preparing station audio";
   const loaded=[];
   for(const track of tracks){try{track.buffer=await window.clearDemAudio.load(track);loaded.push(track);}catch(error){console.warn("Radio track unavailable:",track.title,error);}}
   const sepLoaded=[];
   for(const separator of separators){try{separator.buffer=await decodeSeparator(separator);sepLoaded.push(separator);}catch(error){console.warn("Radio separator unavailable:",separator.title,error);}}
   buildTimeline(loaded,sepLoaded);
   const {data,error}=await window.clearSupabase.rpc("start_nemawashi_radio_broadcast",{p_station_id:station.id});if(error)throw error;
   const raw=Array.isArray(data)?data[0]:data;anchorMs=new Date(typeof raw==="string"?raw:(raw?.started_at||raw?.start_nemawashi_radio_broadcast||raw)).getTime();
   if(!Number.isFinite(anchorMs))throw new Error("Nemawashi did not return a valid broadcast start time.");
   await resume;await ctx.resume();if(ctx.state!=="running")throw new Error("Your browser has paused audio. Tap Listen to station again to enable playback.");
   playing=true;renderCurrent();scheduleWindow();if(keepAlive){try{keepAlive.stop();keepAlive.disconnect();}catch(_){}keepAlive=null;}timer=setInterval(tick,700);
   $("#radio-panel-play").innerHTML=icon("pause");$("#radio-panel-status").textContent="Listening live";if("mediaSession" in navigator)navigator.mediaSession.playbackState="playing";
   const footerPlay=$("#player-play");if(footerPlay)footerPlay.innerHTML='<svg><use href="images/icons.svg#i-pause"></use></svg>';
  }catch(error){stopListening();throw error;}
 }
 function toggle(){
  if(!active)return;
  if(playing){playing=false;stopSources();if("mediaSession" in navigator)navigator.mediaSession.playbackState="paused";$("#radio-panel-play").innerHTML=icon("play");$("#radio-panel-play").setAttribute("aria-label","Resume listening");$("#radio-panel-status").textContent="Paused on your device";const b=$("#player-play");if(b)b.innerHTML='<svg><use href="images/icons.svg#i-play"></use></svg>';}
  else if(ctx){ctx.resume().then(()=>{playing=true;scheduleWindow();if("mediaSession" in navigator)navigator.mediaSession.playbackState="playing";$("#radio-panel-play").innerHTML=icon("pause");$("#radio-panel-play").setAttribute("aria-label","Pause listening");$("#radio-panel-status").textContent="Listening live";const b=$("#player-play");if(b)b.innerHTML='<svg><use href="images/icons.svg#i-pause"></use></svg>';});}
 }
 function stopListening(){
  if(timer)clearInterval(timer);timer=null;playing=false;active=false;stopSources();if(ctx){ctx.close().catch(()=>{});ctx=null;}if(panel)panel.classList.remove("open");document.body.classList.remove("radio-listening");
  station=null;timeline=[];cycleDuration=0;nowKey="";const addButton=$("#player-add-to-playlist");if(addButton&&window.clearPlayer?.current())addButton.style.display="grid";if("mediaSession" in navigator){try{navigator.mediaSession.playbackState="none";navigator.mediaSession.metadata=null;navigator.mediaSession.setActionHandler("play",null);navigator.mediaSession.setActionHandler("pause",null);}catch(_){}}if($("#player-title"))$("#player-title").textContent="Choose something to play";if($("#player-artist"))$("#player-artist").textContent="—";
  if($("#mini-cover"))$("#mini-cover").innerHTML=icon("music");const b=$("#player-play");if(b)b.innerHTML='<svg><use href="images/icons.svg#i-play"></use></svg>';
 }
 window.clearRadio={listen,toggle,stop:stopListening,isActive:()=>active,isPlaying:()=>playing,setVolume:v=>{volume=Math.max(0,Math.min(1,Number(v)||0));if(master)master.gain.value=volume;}};
})();