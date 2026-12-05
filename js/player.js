document.addEventListener("DOMContentLoaded", () => {
  const audio = document.querySelector("#audio-element");
  if (!audio) return;
  const $ = s => document.querySelector(s);
  const fmt = n => Number.isFinite(n) ? Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0") : "0:00";
  let current = null, decodedBuffer = null, context = null, source = null, gain = null, startedAt = 0, pausedAt = 0, raf = 0, loading = false;
  const lyricsPanel = $("#lyrics-panel"), lyricsLines = $("#lyrics-lines"), lyricsToggle = $("#lyrics-toggle");
  const getLyrics = track => Array.isArray(track?.lyrics) ? track.lyrics.map((line,i) => {
    const raw = Number(line.time ?? line.start ?? line.timestamp ?? line.start_time ?? line.startTime ?? line.offset ?? 0);
    const seconds = raw > 1000 ? raw / 1000 : raw;
    return {time:Number.isFinite(seconds)?seconds:0,text:String(line.text ?? line.lyric ?? line.content ?? line.line ?? "") ,index:i};
  }).filter(x => x.text.trim()).sort((a,b) => a.time-b.time) : [];
  function renderLyrics(track) {
    if (!lyricsLines) return;
    const lines = getLyrics(track);
    const trackLabel=$("#lyrics-track"); if(trackLabel) trackLabel.textContent=track ? track.title+" · "+track.artist : "Choose a demo to view lyrics";
    lyricsLines.innerHTML = lines.length ? lines.map((line,i) => '<div class="lyric-line" data-lyric="'+i+'">'+escapeHtml(line.text)+'</div>').join("") : '<p class="lyrics-empty">There are no synced lyrics available for this demo yet.</p>';
    if (lyricsToggle) lyricsToggle.disabled = !lines.length;
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function timeNow() { return decodedBuffer && context ? (source ? Math.max(0,context.currentTime-startedAt) : pausedAt) : audio.currentTime; }
  function durationNow() { return decodedBuffer ? decodedBuffer.duration : audio.duration; }
  function updateLyrics(t) {
    if (!lyricsLines || !current) return;
    const lines = getLyrics(current);
    if (!lines.length) return;
    let active = -1;
    for (let i=0;i<lines.length;i++) if (lines[i].time <= t) active=i; else break;
    lyricsLines.querySelectorAll(".lyric-line").forEach((el,i) => {
      const on = i===active;
      el.classList.toggle("active",on);
      if (on && !lyricsPanel?.classList.contains("open")) return;
      if (on) el.scrollIntoView({block:"center",behavior:"smooth"});
    });
  }
  function updateUI() {
    if (!current) return;
    const t = Math.min(timeNow(),durationNow() || 0), d = durationNow() || 0;
    const seek = $("#seek-bar"); if (seek && d) seek.value = String(Math.round(t/d*1000));
    const time = $("#current-time"); if (time) time.textContent = fmt(t);
    const duration = $("#duration"); if (duration && d) duration.textContent = fmt(d);
    updateLyrics(t);
    if (source && t >= d) stopBuffer();
    if (source || (!decodedBuffer && !audio.paused)) raf = requestAnimationFrame(updateUI);
  }
  function stopBuffer() { if (source) { try { source.onended=null; source.stop(); } catch(e) {} source.disconnect(); source=null; } cancelAnimationFrame(raf); }
  async function ensureContext() {
    if (!context) { const C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error("Audio playback is not supported in this browser."); context = new C(); gain = context.createGain(); gain.gain.value = Number($("#volume-bar")?.value || .8); gain.connect(context.destination); }
    if (context.state === "suspended") await context.resume();
  }
  async function startBuffer(offset=0) {
    await ensureContext(); stopBuffer();
    source = context.createBufferSource(); source.buffer = decodedBuffer; source.connect(gain); pausedAt = offset; startedAt = context.currentTime-offset;
    source.onended = () => { if (source && context.currentTime-startedAt >= decodedBuffer.duration-.04) { stopBuffer(); pausedAt=0; setPlayIcon(false); updateUI(); } };
    source.start(0,offset); setPlayIcon(true); updateUI();
  }
  function setPlayIcon(playing) { const b=$("#player-play"); if(b) b.innerHTML = playing ? '<svg aria-hidden="true"><use href="images/icons.svg#i-pause"></use></svg>' : '<svg aria-hidden="true"><use href="images/icons.svg#i-play"></use></svg>'; }
  async function play(track) {
    if (!track?.audio && !track?.packagePath) return;
    current = track; decodedBuffer=null; stopBuffer(); audio.pause(); audio.removeAttribute("src"); audio.load();
    $("#player-title").textContent=track.title; $("#player-artist").textContent=track.artist;
    const cover=$("#mini-cover"); if(cover){cover.innerHTML=track.cover?'<img src="'+escapeHtml(track.cover)+'" alt="">':"♪";const img=cover.querySelector("img");if(img)img.addEventListener("error",()=>{cover.textContent="♪";},{once:true});}
    renderLyrics(track);
    if (track.packagePath) {
      loading=true; $("#player-artist").textContent=track.artist+" · preparing demo…";
      try {
        decodedBuffer = await window.clearDemAudio.load(track);
        $("#player-artist").textContent=track.artist+" · Demo";
        await startBuffer(0);
      } catch(error) {
        console.error("Clear DEM playback error:",error);
        decodedBuffer=null;
        if (track.audio) { $("#player-artist").textContent=track.artist+" · trying audio master…"; audio.src=track.audio; try{await audio.play();setPlayIcon(true);}catch(e){$("#player-artist").textContent=track.artist+" · audio unavailable";setPlayIcon(false);} }
        else { $("#player-artist").textContent=track.artist+" · "+(error.message||"audio unavailable");setPlayIcon(false); }
      } finally { loading=false; }
      return;
    }
    audio.src=track.audio;
    try { await audio.play(); setPlayIcon(true); }
    catch(error) { console.warn("Clear audio is not available yet:",error); $("#player-artist").textContent=track.artist+" · audio file not uploaded yet"; setPlayIcon(false); }
  }
  window.clearPlayer={play,current:()=>current,currentTime:timeNow};
  $("#player-play")?.addEventListener("click",async()=>{
    if(loading)return;
    if(decodedBuffer){if(source){pausedAt=timeNow();stopBuffer();setPlayIcon(false);}else await startBuffer(pausedAt);return;}
    if(audio.paused){if(!audio.src&&current){await play(current);return;}try{await audio.play();}catch(e){}}else audio.pause();
  });
  audio.addEventListener("play",()=>setPlayIcon(true)); audio.addEventListener("pause",()=>{if(!decodedBuffer)setPlayIcon(false);});
  audio.addEventListener("timeupdate",()=>{if(!decodedBuffer)updateUI();});
  audio.addEventListener("loadedmetadata",updateUI);
  audio.addEventListener("ended",()=>setPlayIcon(false));
  audio.addEventListener("error",()=>{if(current&&!decodedBuffer)$("#player-artist").textContent=current.artist+" · audio unavailable";setPlayIcon(false);});
  $("#seek-bar")?.addEventListener("input",async e=>{const d=durationNow();if(!d)return;const next=d*(Number(e.target.value)/1000);if(decodedBuffer){pausedAt=next;if(source)await startBuffer(next);else updateUI();}else audio.currentTime=next;});
  $("#volume-bar")?.addEventListener("input",e=>{audio.volume=Number(e.target.value);if(gain)gain.gain.value=Number(e.target.value);});
  $("#volume-toggle")?.addEventListener("click",()=>{audio.muted=!audio.muted;if(gain)gain.gain.value=audio.muted?0:Number($("#volume-bar")?.value||.8);});
  function toggleLyrics(open) { if(!lyricsPanel)return;const next=open ?? !lyricsPanel.classList.contains("open");lyricsPanel.classList.toggle("open",next);lyricsToggle?.setAttribute("aria-expanded",String(next));if(next)updateLyrics(timeNow()); }
  lyricsToggle?.addEventListener("click",()=>toggleLyrics());
  $("#lyrics-close")?.addEventListener("click",()=>toggleLyrics(false));
  lyricsPanel?.addEventListener("click",e=>{if(e.target===lyricsPanel)toggleLyrics(false);});
});
