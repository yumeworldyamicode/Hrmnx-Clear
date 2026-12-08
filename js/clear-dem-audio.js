/* Read the original InDesign DEM ZIP, including manifest audio, synced lyric rules and embedded artwork. */
(() => {
  const packageCache = new Map();
  const audioCache = new Map();
  const lyricCache = new Map();

  async function getPackage(track) {
    if (!track?.packagePath) throw new Error("This demo has no attached DEM package.");
    if (!packageCache.has(track.packagePath)) {
      packageCache.set(track.packagePath, (async () => {
        const { data: blob, error } = await clearSupabase.storage.from("indesign-dems").download(track.packagePath);
        if (error) throw error;
        if (!window.JSZip) throw new Error("The DEM package reader did not load.");
        const zip = await window.JSZip.loadAsync(blob);
        const manifestFile = zip.file("manifest.json");
        const manifest = manifestFile ? JSON.parse(await manifestFile.async("string")) : null;
        return { zip, manifest, blob };
      })());
    }
    try { return await packageCache.get(track.packagePath); }
    catch (error) { packageCache.delete(track.packagePath); throw error; }
  }

  function parseLyrdemText(text) {
    const source = String(text || "").trim();
    try {
      const parsed = JSON.parse(source);
      if (parsed && parsed.format === "lyrdem") return parsed;
    } catch (_) {}
    const result = { format: "lyrdem", sections: [] };
    let section = null, lines = [];
    const finish = () => {
      if (!section) return;
      section.lyrics = lines.join("\n").trim();
      result.sections.push(section);
      section = null; lines = [];
    };
    source.split(/\r?\n/).forEach(line => {
      if (line === "NEMAWASHI_LYRDEM") return;
      if (line.startsWith("TITLE=")) { result.title = line.slice(6).trim(); return; }
      if (line.startsWith("ARTIST=")) { result.artist = line.slice(7).trim(); return; }
      const match = line.match(/^\[([^\]]+)\]$/);
      if (match) { finish(); section = { title: match[1], type: match[1] }; return; }
      if (section) lines.push(line);
    });
    finish();
    return result;
  }

  function normaliseLyrics(manifest, zip) {
    const rules = manifest?.lyrics?.rules?.length ? manifest.lyrics.rules : (manifest?.synced_lyrics?.length ? manifest.synced_lyrics : manifest?.lyrics?.lines);
    if (Array.isArray(rules) && rules.length) return rules.map((rule, index) => ({
      time: Number(rule.time ?? rule.start ?? rule.timestamp ?? 0),
      text: String(rule.text ?? rule.lyric ?? rule.content ?? ""),
      section: rule.section || "",
      romanized: rule.romanized || "",
      translations: Array.isArray(rule.translations) ? rule.translations : [],
      adlibs: Array.isArray(rule.adlibs) ? rule.adlibs : [],
      order: index
    })).filter(line => line.text.trim()).sort((a,b) => a.time-b.time);

    const embedded = Object.values(zip.files).find(file => !file.dir && /\.lyrdem$/i.test(file.name));
    if (!embedded) return [];
    return embedded.async("string").then(text => {
      const data = parseLyrdemText(text), timed = data.rules || data.synced_lyrics || data.lines;
      if (Array.isArray(timed)) return timed.map((line,index)=>({
        time:Number(line.time ?? line.start ?? line.timestamp ?? 0),
        text:String(line.text ?? line.lyric ?? line.content ?? ""),
        section:line.section||"",romanized:line.romanized||"",
        translations:Array.isArray(line.translations)?line.translations:[],adlibs:[],order:index
      })).filter(line=>line.text.trim()).sort((a,b)=>a.time-b.time);
      return (data.sections||[]).flatMap(section=>String(section.lyrics||"").split(/\r?\n/).filter(Boolean).map(text=>({time:0,text,section:section.title||"",romanized:"",translations:[],adlibs:[]})));
    });
  }

  async function inspect(track) {
    if (!track?.packagePath) return { cover: null, lyrics: track?.lyrics || [] };
    if (!lyricCache.has(track.packagePath)) {
      lyricCache.set(track.packagePath, (async () => {
        const { zip, manifest } = await getPackage(track);
        let cover = null;
        const artworkName = manifest?.assets?.artwork;
        if (artworkName) {
          const artworkFile = zip.file("artwork/" + artworkName) || zip.file(artworkName);
          if (artworkFile) {
            const blob = await artworkFile.async("blob");
            const ext = artworkName.split(".").pop().toLowerCase();
            const mime = ({jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif"})[ext] || blob.type || "image/jpeg";
            cover = URL.createObjectURL(new Blob([blob], {type:mime}));
          }
        }
        let lyrics = normaliseLyrics(manifest, zip);
        if (lyrics && typeof lyrics.then === "function") lyrics = await lyrics;
        return { cover, lyrics: lyrics || [], contributions: manifest?.contributions || manifest?.credits || [] };
      })());
    }
    try { return await lyricCache.get(track.packagePath); }
    catch (error) { lyricCache.delete(track.packagePath); throw error; }
  }

  async function decodeAudio(blob, filename) {
    if (/\.prodem$/i.test(filename)) return window.decodeProdem(blob);
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) throw new Error("Web Audio is not available in this browser.");
    const context = new Context();
    try { return await context.decodeAudioData(await blob.arrayBuffer()); }
    finally { await context.close(); }
  }

  async function load(track) {
    if (!audioCache.has(track.packagePath)) {
      audioCache.set(track.packagePath, (async () => {
        const { zip, manifest, blob } = await getPackage(track);
        if (manifest && manifest.format !== "indesign-dem") throw new Error("Unsupported DEM package format.");
        const audioName = manifest?.assets?.audio;
        if (audioName) {
          const file = zip.file("audio/" + audioName) || zip.file(audioName);
          if (file) { const decoded = await decodeAudio(await file.async("blob"), audioName); packageCache.delete(track.packagePath); return decoded; }
        }
        const entries = Object.values(zip.files).filter(file => !file.dir);
        const audioFile = entries.find(file => /\.(prodem|wav|mp3|m4a|ogg|aac|flac)$/i.test(file.name));
        if (audioFile) { const decoded = await decodeAudio(await audioFile.async("blob"), audioFile.name); packageCache.delete(track.packagePath); return decoded; }
        if (!manifest && /\.(prodem|wav|mp3|m4a|ogg)$/i.test(track.packagePath)) return decodeAudio(blob, track.packagePath);
        throw new Error("No playable audio asset was found inside this DEM package.");
      })());
    }
    try { return await audioCache.get(track.packagePath); }
    catch (error) { audioCache.delete(track.packagePath); packageCache.delete(track.packagePath); throw error; }
  }

  window.clearDemAudio = { load, inspect };
})();