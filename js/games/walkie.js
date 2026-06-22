// Browser walkie-talkie — talk to Hazel's Cardputer over the combined server.
//
// Connects to the hazy_server WebSocket. RECEIVES Hazel's voice (binary WAV
// frames) and auto-plays them with a fun animation. TALK BACK by holding the
// big button: it captures the Mac mic via getUserMedia, resamples to the exact
// format the Cardputer needs (16 kHz mono signed-16-bit-LE PCM WAV), and sends
// it as a binary WS frame. The server queues it for the device's next poll.
//
// Module shape mirrors THEREMIN / DANCE: an IIFE on window.WALKIE with
// init() / start() / stop().

const WALKIE = (() => {
  // The server's WebSocket port (see hazy_server.py --ws-port).
  const WS_PORT = 8001;
  const TARGET_RATE = 16000;       // Cardputer playback rate — must match.
  const MAX_REC_SECONDS = 6;       // safety cap on a single talk-back clip.

  let ws = null;
  let running = false;

  // Audio plumbing for receiving (playback) and sending (capture).
  let playCtx = null;              // AudioContext used to decode/play Hazel.
  let micStream = null;            // active getUserMedia stream while talking.
  let capCtx = null;               // AudioContext for capture.
  let capNode = null;              // ScriptProcessorNode collecting raw PCM.
  let capChunks = null;            // Float32 chunks captured this press.
  let capRate = TARGET_RATE;       // actual hardware capture rate.
  let talking = false;

  // DOM refs
  let statusEl = null, talkBtn = null, hintEl = null;

  function init() {
    statusEl = document.getElementById('walkie-status');
    talkBtn = document.getElementById('walkie-talk');
    hintEl = document.getElementById('walkie-hint');
    if (!talkBtn) return;
    bindTalkButton();
  }

  function setStatus(text, kind) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.dataset.kind = kind || '';
  }

  // ---- lifecycle ----------------------------------------------------------
  function start() {
    running = true;
    // Create + resume the playback AudioContext NOW, inside the user gesture
    // that opened this screen (the menu-button click). Browsers start an
    // AudioContext suspended unless it's unlocked by a gesture; if we waited
    // until a WS message arrived (not a gesture) it would stay suspended and
    // Hazel's voice would be silent even though the "talking" UI fired.
    unlockPlayback();
    setStatus('Connecting…', 'wait');
    openSocket();
  }

  function unlockPlayback() {
    if (!playCtx) {
      try { playCtx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { playCtx = null; }
    }
    if (playCtx && playCtx.state === 'suspended') {
      playCtx.resume().catch(() => {});
    }
    // Play a near-silent blip to fully unlock audio output on stricter
    // browsers (iOS/Safari need an actual sound during the gesture).
    if (playCtx) {
      try {
        const o = playCtx.createOscillator();
        const g = playCtx.createGain();
        g.gain.value = 0.0001;
        o.connect(g).connect(playCtx.destination);
        o.start();
        o.stop(playCtx.currentTime + 0.02);
      } catch (e) {}
    }
  }

  function stop() {
    running = false;
    closeSocket();
    stopTalking(true);   // discard any in-progress recording, release mic
    if (playCtx) { try { playCtx.close(); } catch (e) {} playCtx = null; }
  }

  // ---- WebSocket ----------------------------------------------------------
  function openSocket() {
    closeSocket();
    const host = location.hostname || 'localhost';
    let sock;
    try {
      sock = new WebSocket(`ws://${host}:${WS_PORT}`);
    } catch (e) {
      setStatus('Could not connect 😢', 'err');
      return;
    }
    sock.binaryType = 'arraybuffer';
    ws = sock;

    sock.onopen = () => {
      if (!running) { try { sock.close(); } catch (e) {} return; }
      setStatus('📻 Connected to walkie!', 'ok');
    };
    sock.onmessage = (ev) => {
      if (typeof ev.data === 'string') return;   // ignore the text "hello"
      playHazel(ev.data);                         // binary WAV from Hazel
    };
    sock.onclose = () => {
      if (running) {
        setStatus('Disconnected — reconnecting…', 'wait');
        setTimeout(() => { if (running) openSocket(); }, 1500);
      }
    };
    sock.onerror = () => {
      if (running) setStatus('Connection trouble…', 'err');
    };
  }

  function closeSocket() {
    if (ws) {
      try { ws.onclose = null; ws.close(); } catch (e) {}
      ws = null;
    }
  }

  // ---- RECEIVE: play Hazel's incoming WAV ---------------------------------
  function playHazel(arrayBuffer) {
    // Hazel's clips are already 16 kHz mono 16-bit WAV — decodeAudioData
    // handles them directly. A blob <audio> fallback covers odd cases.
    if (!playCtx) {
      try { playCtx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { playCtx = null; }
    }
    celebrateHazel();
    if (playCtx) {
      // Resume defensively — the context can get re-suspended between clips.
      if (playCtx.state === 'suspended') playCtx.resume().catch(() => {});
      // decodeAudioData wants its own copy of the buffer.
      playCtx.decodeAudioData(arrayBuffer.slice(0), (buf) => {
        const src = playCtx.createBufferSource();
        src.buffer = buf;
        src.connect(playCtx.destination);
        src.start();
      }, () => playViaBlob(arrayBuffer));
    } else {
      playViaBlob(arrayBuffer);
    }
  }

  function playViaBlob(arrayBuffer) {
    try {
      const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const a = new Audio(url);
      a.play().catch(() => {});
      a.onended = () => URL.revokeObjectURL(url);
    } catch (e) {}
  }

  function celebrateHazel() {
    setStatus('📻 Hazel is talking!', 'ok');
    if (window.FX) {
      FX.burst(['📻', '💬', '✨', '💖'], 16);
      FX.banner('HAZEL!');
    }
    // Settle the status back to "connected" after the clip's moment.
    setTimeout(() => {
      if (running && ws && ws.readyState === WebSocket.OPEN && !talking) {
        setStatus('📻 Connected to walkie!', 'ok');
      }
    }, 1800);
  }

  // ---- TALK BACK: capture mic, encode 16k mono WAV, send ------------------
  function bindTalkButton() {
    const down = (e) => { e.preventDefault(); startTalking(); };
    const up = (e) => { e.preventDefault(); finishTalking(); };
    talkBtn.addEventListener('pointerdown', down);
    talkBtn.addEventListener('pointerup', up);
    talkBtn.addEventListener('pointercancel', up);
    talkBtn.addEventListener('pointerleave', (e) => { if (talking) finishTalking(); });
  }

  function startTalking() {
    if (talking || !running) return;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setStatus('Not connected yet…', 'err');
      return;
    }
    talking = true;
    talkBtn.classList.add('recording');
    setStatus('🎤 Listening… keep holding!', 'wait');

    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      if (!talking) { stopStream(stream); return; }  // released before grant
      micStream = stream;
      capCtx = new (window.AudioContext || window.webkitAudioContext)();
      capRate = capCtx.sampleRate;
      const src = capCtx.createMediaStreamSource(stream);
      // ScriptProcessor is deprecated but universally available with no
      // worklet file — perfect for stdlib-style raw PCM capture.
      capNode = capCtx.createScriptProcessor(4096, 1, 1);
      capChunks = [];
      let total = 0;
      const maxSamples = capRate * MAX_REC_SECONDS;
      capNode.onaudioprocess = (ev) => {
        const ch = ev.inputBuffer.getChannelData(0);
        capChunks.push(new Float32Array(ch));
        total += ch.length;
        if (total >= maxSamples) finishTalking();  // hit the cap
      };
      src.connect(capNode);
      capNode.connect(capCtx.destination);  // keep the node pulled
    }).catch((err) => {
      talking = false;
      talkBtn.classList.remove('recording');
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        setStatus('Mic blocked — allow the microphone to talk back 🎤', 'err');
      } else {
        setStatus('No microphone found 😢', 'err');
      }
    });
  }

  function finishTalking() {
    if (!talking) return;
    talking = false;
    talkBtn.classList.remove('recording');

    const chunks = capChunks;
    const rate = capRate;
    stopTalking(false);  // tear down capture nodes + mic, keep chunks below

    if (!chunks || !chunks.length) {
      if (running) setStatus('📻 Connected to walkie!', 'ok');
      return;
    }
    const mono = mergeChunks(chunks);
    const down = resampleTo(mono, rate, TARGET_RATE);
    const wav = encodeWav16(down, TARGET_RATE);
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(wav);
        setStatus('Sending to Hazel… 📨', 'ok');
        if (window.FX) FX.burst(['📨', '✨', '💌'], 10);
        setTimeout(() => {
          if (running && ws && ws.readyState === WebSocket.OPEN && !talking) {
            setStatus('📻 Connected to walkie!', 'ok');
          }
        }, 1500);
      } catch (e) {
        setStatus('Could not send 😢', 'err');
      }
    } else {
      setStatus('Lost connection 😢', 'err');
    }
  }

  // Tear down capture graph + mic. If discard, also drop pending chunks.
  function stopTalking(discard) {
    if (capNode) { try { capNode.disconnect(); } catch (e) {} capNode.onaudioprocess = null; capNode = null; }
    if (capCtx) { try { capCtx.close(); } catch (e) {} capCtx = null; }
    if (micStream) { stopStream(micStream); micStream = null; }
    if (discard) { capChunks = null; talking = false; if (talkBtn) talkBtn.classList.remove('recording'); }
  }

  function stopStream(stream) {
    try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  }

  // ---- WAV encoding helpers ----------------------------------------------
  // Flatten an array of Float32 chunks into one Float32Array.
  function mergeChunks(chunks) {
    let len = 0;
    for (const c of chunks) len += c.length;
    const out = new Float32Array(len);
    let o = 0;
    for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  }

  // Linear-interpolation resample of mono float samples from inRate -> outRate.
  function resampleTo(samples, inRate, outRate) {
    if (inRate === outRate) return samples;
    const ratio = inRate / outRate;
    const outLen = Math.max(1, Math.floor(samples.length / ratio));
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const i0 = Math.floor(pos);
      const i1 = Math.min(i0 + 1, samples.length - 1);
      const frac = pos - i0;
      out[i] = samples[i0] * (1 - frac) + samples[i1] * frac;
    }
    return out;
  }

  // Build a 44-byte-header WAV: mono, 16-bit signed LE PCM, at `rate`.
  function encodeWav16(samples, rate) {
    const n = samples.length;
    const dataBytes = n * 2;
    const buf = new ArrayBuffer(44 + dataBytes);
    const dv = new DataView(buf);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };

    writeStr(0, 'RIFF');
    dv.setUint32(4, 36 + dataBytes, true);   // chunk size
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    dv.setUint32(16, 16, true);              // fmt chunk size (PCM)
    dv.setUint16(20, 1, true);               // audio format = PCM
    dv.setUint16(22, 1, true);               // channels = mono
    dv.setUint32(24, rate, true);            // sample rate
    dv.setUint32(28, rate * 2, true);        // byte rate = rate * blockAlign
    dv.setUint16(32, 2, true);               // block align = channels * 2
    dv.setUint16(34, 16, true);              // bits per sample
    writeStr(36, 'data');
    dv.setUint32(40, dataBytes, true);       // data chunk size

    let off = 44;
    for (let i = 0; i < n; i++) {
      let s = samples[i];
      s = s < -1 ? -1 : s > 1 ? 1 : s;       // clamp
      dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      off += 2;
    }
    return buf;
  }

  return { init, start, stop };
})();
window.WALKIE = WALKIE;
