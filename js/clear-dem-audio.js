/* Fetch a published InDesign DEM package and extract its playable master. */
window.clearDemAudio = {
  async load(track) {
    if (!track?.packagePath) throw new Error("This demo has no attached DEM package.");
    const { data: blob, error } = await clearSupabase.storage.from("indesign-dems").download(track.packagePath);
    if (error) throw error;
    if (/\.prodem$/i.test(track.packagePath)) return window.decodeProdem(blob);
    if (!window.JSZip) throw new Error("The DEM package reader did not load.");
    const zip = await window.JSZip.loadAsync(blob);
    const entries = Object.values(zip.files).filter(file => !file.dir);
    const prodem = entries.find(file => /\.prodem$/i.test(file.name));
    if (prodem) return window.decodeProdem(await prodem.async("blob"));
    const audioFile = entries.find(file => /\.(wav|mp3|m4a|ogg)$/i.test(file.name));
    if (!audioFile) throw new Error("No playable audio master was found inside this DEM package.");
    const raw = await audioFile.async("arraybuffer");
    const Context = window.AudioContext || window.webkitAudioContext;
    const context = new Context();
    try { return await context.decodeAudioData(raw.slice(0)); }
    finally { await context.close(); }
  }
};
