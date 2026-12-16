/*
 * Primajana Q: experimental automatic transcription in the browser with Whisper (transformers.js, loaded on demand).
 * Audio never leaves the computer: the model (about 40–250 MB, cached by the browser after the first download)
 * runs locally with WebGPU when available, otherwise WebAssembly. Long recordings take time on ordinary laptops.
 */
var PJQ = globalThis.PJQ = globalThis.PJQ || {};
(function (P) {
  'use strict';
  var LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3';
  var MODELS = [
    { id: 'onnx-community/whisper-tiny', size: '≈ 40 MB', label: { id: 'Tiny (cepat, kurang akurat)', en: 'Tiny (fast, less accurate)' } },
    { id: 'onnx-community/whisper-base', size: '≈ 80 MB', label: { id: 'Base (seimbang)', en: 'Base (balanced)' } },
    { id: 'onnx-community/whisper-small', size: '≈ 250 MB', label: { id: 'Small (paling akurat, lambat)', en: 'Small (most accurate, slow)' } }
  ];
  var cache = {};
  function decode(bytes) {
    var AC = window.AudioContext || window.webkitAudioContext;
    var ctx = new AC({ sampleRate: 16000 });
    return ctx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)).then(function (buf) {
      var n = buf.length, out = new Float32Array(n), ch = buf.numberOfChannels;
      for (var c = 0; c < ch; c++) { var d = buf.getChannelData(c); for (var i = 0; i < n; i++) out[i] += d[i] / ch; }
      try { ctx.close(); } catch (e) { /* ignore */ }
      return { audio: out, duration: buf.duration };
    });
  }
  // bytes: Uint8Array of the media file; opts: { model, language: 'indonesian'|'english'|null, onProgress(msg, fraction) }
  function transcribe(bytes, opts) {
    opts = opts || {};
    var model = opts.model || MODELS[1].id, prog = opts.onProgress || function () {};
    prog('lib', 0);
    return import(/* webpackIgnore: true */ LIB).then(function (T) {
      var device = (typeof navigator !== 'undefined' && navigator.gpu) ? 'webgpu' : 'wasm';
      var files = {};
      var pipe = cache[model] || T.pipeline('automatic-speech-recognition', model, {
        device: device, dtype: device === 'webgpu' ? 'fp32' : 'q8',
        progress_callback: function (x) {
          if (x.status === 'progress' && x.total) { files[x.file] = [x.loaded, x.total]; var l = 0, t = 0; Object.keys(files).forEach(function (k) { l += files[k][0]; t += files[k][1]; }); prog('model', t ? l / t : 0); }
        }
      });
      cache[model] = pipe;
      return Promise.all([pipe, decode(bytes)]);
    }).then(function (r) {
      var asr = r[0], audio = r[1];
      prog('run', 0);
      return asr(audio.audio, { language: opts.language || null, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5, return_timestamps: true }).then(function (out) {
        var rows = (out.chunks || [{ timestamp: [0, audio.duration], text: out.text }]).map(function (c) {
          return { t0: c.timestamp[0] || 0, t1: c.timestamp[1] === null || c.timestamp[1] === undefined ? audio.duration : c.timestamp[1], speaker: '', text: String(c.text || '').trim() };
        }).filter(function (x) { return x.text; });
        prog('done', 1);
        return { rows: rows, duration: audio.duration, model: model };
      });
    });
  }
  P.transcribe = { MODELS: MODELS, run: transcribe, decode: decode };
})(PJQ);
if (typeof module !== 'undefined' && module.exports) module.exports = PJQ;
