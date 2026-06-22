// Electric Theremin — pitch follows how high you hold/point.
// Three input sources, whichever is available, all normalized to value 0..1
// (0 = low/bottom, 1 = high/top):
//   1. Cardputer-Adv BMI270 motion  (tilt the device up = high)
//   2. Device orientation tilt       (phone/tablet: lift the front edge = high)
//   3. Pointer (touch / mouse)        (drag finger up the screen = high)
// A continuous oscillator glides to the target pitch so it sounds like a real
// theremin. Left/right (tiltSide / pointer x) controls volume swell.

const THEREMIN = (() => {
  let canvas, ctx, rafId = null;
  let actx = null, osc = null, gain = null, vibrato = null;
  let running = false;

  // Normalized control state. height 0..1, side 0..1 (0.5 = center).
  let height = 0.5;
  let side = 0.5;
  let targetFreq = 440;
  let lastSource = 'touch';
  let orientationBound = false;

  // Pentatonic-ish scale across the range so even random waving sounds nice.
  const MIN_FREQ = 196;  // G3
  const MAX_FREQ = 988;  // B5

  function init() {
    canvas = document.getElementById('theremin-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    bindPointer();
    CARDPUTER.onMotion(onCardputerMotion);
  }

  function ensureAudio() {
    if (actx) return;
    actx = new (window.AudioContext || window.webkitAudioContext)();
    osc = actx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = targetFreq;
    // A second detuned osc + lowpass gives a warm theremin-ish tone.
    const osc2 = actx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = targetFreq;
    osc2.detune.value = 6;

    vibrato = actx.createOscillator();
    vibrato.frequency.value = 5.5;
    const vibratoGain = actx.createGain();
    vibratoGain.gain.value = 4; // cents of wobble
    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc.detune);
    vibratoGain.connect(osc2.detune);

    const filter = actx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2000;

    gain = actx.createGain();
    gain.gain.value = 0; // silent until playing

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(actx.destination);
    osc.start();
    osc2.start();
    vibrato.start();
    // keep a ref so we can retune both
    osc._partner = osc2;
  }

  function start() {
    running = true;
    ensureAudio();
    if (actx.state === 'suspended') actx.resume();
    // gentle fade-in
    gain.gain.cancelScheduledValues(actx.currentTime);
    gain.gain.setTargetAtTime(0.18, actx.currentTime, 0.05);
    requestOrientation();
    loop();
  }

  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (gain && actx) {
      gain.gain.cancelScheduledValues(actx.currentTime);
      gain.gain.setTargetAtTime(0, actx.currentTime, 0.05);
    }
  }

  // ---- input: pointer (touch + mouse) ----
  function bindPointer() {
    const setFromEvent = (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      const x = (clientX - r.left) / r.width;
      const y = (clientY - r.top) / r.height;
      height = clamp01(1 - y);     // top of canvas = high
      side = clamp01(x);
      lastSource = 'touch';
    };
    let down = false;
    canvas.addEventListener('pointerdown', (e) => { down = true; setFromEvent(e.clientX, e.clientY); });
    canvas.addEventListener('pointermove', (e) => { if (down) setFromEvent(e.clientX, e.clientY); });
    window.addEventListener('pointerup', () => { down = false; });
    // Mouse hover also plays (no need to hold) for laptop fun.
    canvas.addEventListener('mousemove', (e) => { if (!down) setFromEvent(e.clientX, e.clientY); });
  }

  // ---- input: device orientation (phone/tablet tilt) ----
  function requestOrientation() {
    if (orientationBound) return;
    const bind = () => {
      window.addEventListener('deviceorientation', onOrientation);
      orientationBound = true;
    };
    // iOS 13+ needs a permission prompt triggered by a user gesture (the button click counts).
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      DOE.requestPermission().then((res) => { if (res === 'granted') bind(); }).catch(() => {});
    } else if (DOE) {
      bind();
    }
  }

  function onOrientation(e) {
    // beta: front-back tilt (-180..180). Holding it up ~ beta near 0..90.
    if (e.beta == null) return;
    // Map beta 0 (flat-up) .. 90 (vertical) onto height; clamp.
    const h = clamp01(e.beta / 90);
    const s = clamp01((e.gamma || 0) / 90 + 0.5);
    height = h;
    side = s;
    lastSource = 'tilt';
  }

  // ---- input: Cardputer-Adv BMI270 ----
  function onCardputerMotion(m) {
    if (!running) return;
    height = clamp01((m.tiltUp + 1) / 2);
    side = clamp01((m.tiltSide + 1) / 2);
    lastSource = 'cardputer';
  }

  function loop() {
    if (!running) return;
    // Quantize height to a scale so it always sounds musical, but glide between.
    targetFreq = MIN_FREQ * Math.pow(MAX_FREQ / MIN_FREQ, height);
    if (osc && actx) {
      const t = actx.currentTime;
      osc.frequency.setTargetAtTime(targetFreq, t, 0.04);
      if (osc._partner) osc._partner.frequency.setTargetAtTime(targetFreq, t, 0.04);
      // volume swells with side distance from center + always audible base.
      const vol = 0.10 + 0.20 * side;
      gain.gain.setTargetAtTime(vol, t, 0.06);
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function draw() {
    const W = canvas.width, H = canvas.height;
    // Background: vertical gradient blue (low) -> purple/pink (high).
    const grad = ctx.createLinearGradient(0, H, 0, 0);
    grad.addColorStop(0, '#1F5A70');
    grad.addColorStop(0.5, '#5FD0E0');
    grad.addColorStop(1, '#F58CA0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Pitch ladder lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 8; i++) {
      const y = (H / 8) * i;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // The glowing orb the player controls.
    const x = side * W;
    const y = (1 - height) * H;
    const t = performance.now() / 200;
    const r = 28 + Math.sin(t) * 4;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, r * 2.2);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.4, 'rgba(255,231,172,0.8)');
    glow.addColorStop(1, 'rgba(255,231,172,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF6E0';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

    // Sound waves rippling out from the orb (more rings = higher pitch).
    const rings = 2 + Math.round(height * 4);
    for (let i = 0; i < rings; i++) {
      const phase = (performance.now() / 600 + i / rings) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - phase)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r + phase * 80, 0, Math.PI * 2); ctx.stroke();
    }

    // Hint text.
    ctx.fillStyle = 'rgba(42,24,16,0.7)';
    ctx.font = 'bold 22px "Comic Sans MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⬆ high   ⬇ low', W / 2, 34);
    const label = lastSource === 'cardputer' ? '🎮 tilt the Cardputer!'
      : lastSource === 'tilt' ? '📱 tilt me up & down!'
      : '👆 slide up & down!';
    ctx.fillText(label, W / 2, H - 18);
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  return { init, start, stop };
})();
window.THEREMIN = THEREMIN;
