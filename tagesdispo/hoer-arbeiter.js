// Läuft neben der Oberfläche: tippt eine Aufnahme auf dem Gerät ab. Das Sprachmodell kommt einmal aus dem Netz und bleibt im Speicher.
import { whisper, env } from "./stimme/whisper.js";
const hier = n => new URL("./stimme/" + n, import.meta.url).href;
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = { mjs: hier("ort-wasm-simd-threaded.mjs"), wasm: hier("ort-wasm-simd-threaded.wasm") };
let modell = null;
const teile = {};
const laden = () => modell ||= whisper("onnx-community/whisper-base", {
  device: "wasm", dtype: "q8",
  progress_callback: p => {
    if (p.status !== "progress" || !p.total) return;
    teile[p.file] = [p.loaded, p.total];
    const w = Object.values(teile), soll = Math.max(78e6, w.reduce((s, x) => s + x[1], 0));
    postMessage({ laedt: Math.min(1, w.reduce((s, x) => s + x[0], 0) / soll) });
  }
}).catch(e => { modell = null; throw e; });
onmessage = async e => {
  try {
    const m = await laden(); postMessage({ hoert: true });
    const r = await m(e.data.ton, { language: "german", task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
    postMessage({ id: e.data.id, text: r.text.trim() });
  } catch (f) { postMessage({ id: e.data.id, fehler: String(f?.message || f) }); }
};
