// HD voice worker: runs the Kokoro neural text-to-speech model (82M parameters, Apache-2.0) fully in the browser.
// The model (~90 MB) downloads once from Hugging Face and is cached by the browser for offline use.
import { KokoroTTS } from './lib/kokoro.web.js';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let tts = null;
let loading = null;

async function load(device) {
  if (tts) return tts;
  if (loading) return loading;
  loading = (async () => {
    const files = {};
    const progress_callback = (p) => {
      if (p && p.file && p.total) {
        files[p.file] = { loaded: p.loaded || 0, total: p.total };
        let a = 0, b = 0; for (const f of Object.values(files)) { a += f.loaded; b += f.total; }
        self.postMessage({ type: 'progress', loaded: a, total: b });
      }
    };
    let dev = device === 'webgpu' ? 'webgpu' : 'wasm';
    try {
      tts = await KokoroTTS.from_pretrained(MODEL, { dtype: dev === 'webgpu' ? 'fp32' : 'q8', device: dev, progress_callback });
    } catch (e) {
      if (dev === 'webgpu') tts = await KokoroTTS.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm', progress_callback });
      else throw e;
    }
    return tts;
  })();
  try { return await loading; } finally { loading = null; }
}

self.onmessage = async (e) => {
  const m = e.data || {};
  try {
    if (m.type === 'load') { await load(m.device); self.postMessage({ type: 'ready' }); return; }
    if (m.type === 'gen') {
      const model = await load(m.device);
      const out = await model.generate(m.text, { voice: m.voice || 'af_heart', speed: m.speed || 1 });
      const audio = out.audio instanceof Float32Array ? out.audio : new Float32Array(out.audio);
      self.postMessage({ type: 'audio', id: m.id, audio, sr: out.sampling_rate || 24000 }, [audio.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, message: String((err && err.message) || err) });
  }
};
