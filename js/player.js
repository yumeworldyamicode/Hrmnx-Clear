document.addEventListener("DOMContentLoaded", () => {
  const audio = document.querySelector("#audio-element");
  if (!audio) return;
  const $ = s => document.querySelector(s);
  const fmt = n => Number.isFinite(n) ? Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0") : "0:00";
  const musicIcon = '<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>';
  let current = null, decodedBuffer = null, context = null, source = null, gain = null;
  let startedAt = 0, pausedAt = 0, raf = 0, loading = false, activeLyricIndex = -1;
  const lyricsPanel = $("#lyrics-panel"), lyricsLines = $("#lyrics-lines"), lyricsToggle = $("#lyrics-toggle");

  function getLyrics(track) {
    const raw = track?.lyrics;
    const rawLines = Array.isArray(raw) ? raw : (Array.isArray(raw?.rules) ? raw.rules : Array.isArray(raw?.lines) ? raw.lines : Array.isArray(raw?.synced_lyrics) ? raw.synced_lyrics : []);
    return rawLines.map((line, index) => {
      const value = line.time ?? line.start ?? line.timestamp ?? line.start_time ?? line.startTime ?? line.offset ?? 0;
      let seconds = typeof value === "string" && value.includes(":")
        ? value.split(":").reduce((n, part) => n * 60 + Number(part), 0)
        : Number(value);
      if (seconds > 1000) seconds /= 1000;
      return { time: Number.isFinite(seconds) ? seconds : 0, text: String(line.text ?? line.lyric ?? line.content ?? line.line ?? ""), index };
    }).filter(line => line.text.trim()).sort((a, b) => a.time - b.time);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }

  function renderLyrics(track) {
    if (!lyricsLines) return;
    const lines = getLyrics(track);
    const label = $("#lyrics-track");
    if (label) label.textContent = track ? track.title + " · " + track.artist : "Choose a demo to view lyrics";
    lyricsLines.innerHTML = lines.length
      ? lines.map((line, i) => '<div class="lyric-line" data-lyric="' + i + '">' + escapeHtml(line.text) + "</div>").join("")
      : '<p class="lyrics-empty">There are no synced lyrics available for this demo yet.</p>';
    if (lyricsToggle) lyricsToggle.disabled = !lines.length;
    activeLyricIndex = -1;
  }

  function timeNow() {
    return decodedBuffer && context ? (source ? Math.max(0, context.currentTime - startedAt) : pausedAt) : audio.currentTime;
  }
  function durationNow() { return decodedBuffer ? decodedBuffer.duration : audio.duration; }

  function updateLyrics(time) {
    if (!lyricsLines || !current) return;
    const lines = getLyrics(current);
    if (!lines.length) return;
    let active = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].time <= time) active = i;
      else break;
    }
    if (active === activeLyricIndex) return;
    activeLyricIndex = active;
    lyricsLines.querySelectorAll(".lyric-line").forEach((el, i) => el.classList.toggle("active", i === active));
    const activeLine = active >= 0 ? lyricsLines.querySelector('[data-lyric="' + active + '"]') : null;
    if (activeLine && lyricsPanel?.classList.contains("open")) activeLine.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function updateUI() {
    if (!current) return;
    const duration = durationNow() || 0;
    const time = Math.min(timeNow(), duration);
    const seek = $("#seek-bar");
    if (seek && duration) seek.value = String(Math.round(time / duration * 1000));
    const currentTime = $("#current-time");
    if (currentTime) currentTime.textContent = fmt(time);
    const durationLabel = $("#duration");
    if (durationLabel && duration) durationLabel.textContent = fmt(duration);
    updateLyrics(time);
    if (source && time >= duration) stopBuffer();
    if (source || (!decodedBuffer && !audio.paused)) raf = requestAnimationFrame(updateUI);
  }

  function stopBuffer() {
    if (source) {
      try { source.onended = null; source.stop(); } catch (_) {}
      source.disconnect();
      source = null;
    }
    cancelAnimationFrame(raf);
  }

  async function ensureContext() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("Audio playback is not supported in this browser.");
      context = new AudioContextClass();
      gain = context.createGain();
      gain.gain.value = Number($("#volume-bar")?.value || 0.8);
      gain.connect(context.destination);
    }
    if (context.state === "suspended") await context.resume();
  }

  function setPlayIcon(playing) {
    const button = $("#player-play");
    if (button) button.innerHTML = playing
      ? '<svg aria-hidden="true"><use href="images/icons.svg#i-pause"></use></svg>'
      : '<svg aria-hidden="true"><use href="images/icons.svg#i-play"></use></svg>';
  }

  async function startBuffer(offset = 0) {
    await ensureContext();
    stopBuffer();
    source = context.createBufferSource();
    source.buffer = decodedBuffer;
    source.connect(gain);
    pausedAt = offset;
    startedAt = context.currentTime - offset;
    source.onended = () => {
      if (source && context.currentTime - startedAt >= decodedBuffer.duration - 0.04) {
        stopBuffer();
        pausedAt = 0;
        setPlayIcon(false);
        updateUI();
      }
    };
    source.start(0, offset);
    setPlayIcon(true);
    updateUI();
  }

  async function play(track) {
    if (!track?.audio && !track?.packagePath) return;
    current = track;
    decodedBuffer = null;
    activeLyricIndex = -1;
    stopBuffer();
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    $("#player-title").textContent = track.title;
    $("#player-artist").textContent = track.artist;
    const cover = $("#mini-cover");
    if (cover) {
      cover.innerHTML = track.cover ? '<img src="' + escapeHtml(track.cover) + '" alt="">' : musicIcon;
      const image = cover.querySelector("img");
      if (image) image.addEventListener("error", () => { cover.innerHTML = musicIcon; }, { once: true });
    }
    if (track.packagePath && window.clearDemAudio?.inspect) {
      try { const assets=await window.clearDemAudio.inspect(track); if(assets?.lyrics?.length)track.lyrics=assets.lyrics; if(assets?.cover&&!track.cover)track.cover=assets.cover; } catch(error) { console.warn("Could not inspect DEM metadata",error); }
    }
    if (cover && track.cover) { cover.innerHTML='<img src="'+escapeHtml(track.cover)+'" alt="">'; const image=cover.querySelector("img"); image?.addEventListener("error",()=>{cover.innerHTML=musicIcon;},{once:true}); }
    renderLyrics(track);

    if (track.packagePath) {
      loading = true;
      $("#player-artist").textContent = track.artist + " · preparing demo…";
      try {
        decodedBuffer = await window.clearDemAudio.load(track);
        $("#player-artist").textContent = track.artist + " · Demo";
        await startBuffer(0);
      } catch (error) {
        console.error("Clear DEM playback error:", error);
        decodedBuffer = null;
        if (track.audio) {
          $("#player-artist").textContent = track.artist + " · trying audio master…";
          audio.src = track.audio;
          try { await audio.play(); setPlayIcon(true); }
          catch (_) { $("#player-artist").textContent = track.artist + " · audio unavailable"; setPlayIcon(false); }
        } else {
          $("#player-artist").textContent = track.artist + " · " + (error.message || "audio unavailable");
          setPlayIcon(false);
        }
      } finally { loading = false; }
      return;
    }

    audio.src = track.audio;
    try { await audio.play(); setPlayIcon(true); }
    catch (error) {
      console.warn("Clear audio is not available yet:", error);
      $("#player-artist").textContent = track.artist + " · audio file not uploaded yet";
      setPlayIcon(false);
    }
  }

  window.clearPlayer = { play, current: () => current, currentTime: timeNow };

  $("#player-play")?.addEventListener("click", async () => {
    if (loading) return;
    if (decodedBuffer) {
      if (source) { pausedAt = timeNow(); stopBuffer(); setPlayIcon(false); }
      else await startBuffer(pausedAt);
      return;
    }
    if (audio.paused) {
      if (!audio.src && current) { await play(current); return; }
      try { await audio.play(); } catch (_) {}
    } else audio.pause();
  });

  audio.addEventListener("play", () => setPlayIcon(true));
  audio.addEventListener("pause", () => { if (!decodedBuffer) setPlayIcon(false); });
  audio.addEventListener("timeupdate", () => { if (!decodedBuffer) updateUI(); });
  audio.addEventListener("loadedmetadata", updateUI);
  audio.addEventListener("ended", () => setPlayIcon(false));
  audio.addEventListener("error", () => {
    if (current && !decodedBuffer) $("#player-artist").textContent = current.artist + " · audio unavailable";
    setPlayIcon(false);
  });

  $("#seek-bar")?.addEventListener("input", async event => {
    const duration = durationNow();
    if (!duration) return;
    const next = duration * (Number(event.target.value) / 1000);
    if (decodedBuffer) {
      pausedAt = next;
      if (source) await startBuffer(next);
      else updateUI();
    } else audio.currentTime = next;
  });

  $("#volume-bar")?.addEventListener("input", event => {
    audio.volume = Number(event.target.value);
    if (gain) gain.gain.value = Number(event.target.value);
  });
  $("#volume-toggle")?.addEventListener("click", () => {
    audio.muted = !audio.muted;
    if (gain) gain.gain.value = audio.muted ? 0 : Number($("#volume-bar")?.value || 0.8);
  });

  function toggleLyrics(open) {
    if (!lyricsPanel) return;
    const next = open ?? !lyricsPanel.classList.contains("open");
    lyricsPanel.classList.toggle("open", next);
    lyricsToggle?.setAttribute("aria-expanded", String(next));
    if (next) { activeLyricIndex = -1; updateLyrics(timeNow()); }
  }
  lyricsToggle?.addEventListener("click", () => toggleLyrics());
  $("#lyrics-close")?.addEventListener("click", () => toggleLyrics(false));
  lyricsPanel?.addEventListener("click", event => { if (event.target === lyricsPanel) toggleLyrics(false); });
});
