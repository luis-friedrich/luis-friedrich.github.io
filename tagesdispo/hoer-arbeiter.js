// Läuft neben der Oberfläche: tippt eine Aufnahme auf dem Gerät ab. Das Sprachmodell kommt einmal aus dem Netz und bleibt im Speicher.
import { whisper, env } from "./stimme/whisper.js";
const hier = n => new URL("./stimme/" + n, import.meta.url).href;
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = { mjs: hier("ort-wasm-simd-threaded.mjs"), wasm: hier("ort-wasm-simd-threaded.wasm") };
let modell = null;
const teile = {};
// Das kleine Modell ist ungenauer, braucht aber nur halb so viel Speicher
const laden = klein => modell ||= whisper(`onnx-community/whisper-${klein ? "tiny" : "base"}`, {
  device: "wasm", dtype: "q8",
  progress_callback: p => {
    if (p.status !== "progress" || !p.total) return;
    teile[p.file] = [p.loaded, p.total];
    const w = Object.values(teile), soll = Math.max(klein ? 41e6 : 78e6, w.reduce((s, x) => s + x[1], 0));
    postMessage({ laedt: Math.min(1, w.reduce((s, x) => s + x[0], 0) / soll) });
  }
}).catch(e => { modell = null; throw e; });
onmessage = async e => {
  try {
    const m = await laden(e.data.klein); postMessage({ hoert: true });
    // Ohne Aufnahme wurde nur das Modell vorgeladen
    if (!e.data.ton) { postMessage({ id: e.data.id, text: "" }); return; }
    const r = await m(e.data.ton, { language: "german", task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
    postMessage({ id: e.data.id, text: r.text.trim() });
  } catch (f) { postMessage({ id: e.data.id, fehler: String(f?.message || f) }); }
};
