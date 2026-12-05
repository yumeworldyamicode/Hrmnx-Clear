/* Clear's reader for the Nemawashi PRODEM v1 PCM container. */
window.decodeProdem = async function(blob) {
  if (!blob) throw new Error("No PRODEM file was provided.");
  const bytes = await blob.arrayBuffer();
  if (bytes.byteLength < 19) throw new Error("PRODEM file is too small.");
  const view = new DataView(bytes);
  const magic = String.fromCharCode(...new Uint8Array(bytes, 0, 9));
  if (magic !== "NMWPRODEM") throw new Error("This is not a Nemawashi PRODEM file.");
  const version = view.getUint8(9);
  if (version !== 1) throw new Error("Unsupported PRODEM version: " + version);
  const sampleRate = view.getUint32(10, true);
  const channels = view.getUint8(14);
  const frames = view.getUint32(15, true);
  if (!sampleRate || !channels || !frames || channels > 8) throw new Error("Invalid PRODEM audio header.");
  const required = frames * channels * 2;
  if (19 + required > bytes.byteLength) throw new Error("PRODEM file is incomplete.");
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error("Web Audio is not available in this browser.");
  const context = new AudioContextClass();
  try {
    const audio = context.createBuffer(channels, frames, sampleRate);
    let offset = 19;
    for (let channel = 0; channel < channels; channel++) {
      const output = audio.getChannelData(channel);
      for (let i = 0; i < frames; i++) {
        const sample = view.getInt16(offset, true);
        offset += 2;
        output[i] = sample < 0 ? sample / 32768 : sample / 32767;
      }
    }
    return audio;
  } finally { await context.close(); }
};
