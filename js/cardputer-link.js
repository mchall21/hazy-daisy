// Web Bluetooth bridge to the Cardputer Hazy Buddy app.
// Subscribes to the Nordic UART Service TX characteristic and dispatches
// each {"cmd":"key","key":...} line to whichever input is currently focused.

const NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const NUS_RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e'; // host writes (unused here)
const NUS_TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'; // device notifies

const CARDPUTER = (() => {
  let device = null;
  let txChar = null;
  let rxBuf = '';
  let statusEl = null;
  let connectBtn = null;

  function supported() {
    return 'bluetooth' in navigator && typeof navigator.bluetooth.requestDevice === 'function';
  }

  function setStatus(text, kind = '') {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.dataset.kind = kind;
  }

  async function connect() {
    if (!supported()) {
      setStatus('Web Bluetooth not supported (use Chrome)', 'err');
      return;
    }
    try {
      setStatus('Scanning…');
      device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: 'Claude_' }],
        optionalServices: [NUS_SERVICE],
      });
      device.addEventListener('gattserverdisconnected', onDisconnect);
      setStatus('Connecting…');
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(NUS_SERVICE);
      txChar = await service.getCharacteristic(NUS_TX);
      txChar.addEventListener('characteristicvaluechanged', onNotify);
      await txChar.startNotifications();
      setStatus(`Connected: ${device.name}`, 'ok');
      connectBtn.textContent = 'Disconnect';
    } catch (e) {
      console.error('cardputer connect error', e);
      setStatus('Connect failed: ' + (e.message || e), 'err');
      device = null;
      txChar = null;
    }
  }

  function disconnect() {
    if (device && device.gatt && device.gatt.connected) {
      device.gatt.disconnect();
    }
  }

  function onDisconnect() {
    setStatus('Disconnected');
    connectBtn.textContent = 'Connect Cardputer';
    txChar = null;
    device = null;
    rxBuf = '';
  }

  function onNotify(event) {
    const value = event.target.value; // DataView
    let chunk = '';
    for (let i = 0; i < value.byteLength; i++) {
      chunk += String.fromCharCode(value.getUint8(i));
    }
    rxBuf += chunk;
    let nl;
    while ((nl = rxBuf.indexOf('\n')) >= 0) {
      const line = rxBuf.slice(0, nl).trim();
      rxBuf = rxBuf.slice(nl + 1);
      if (line) handleLine(line);
    }
  }

  function handleLine(line) {
    let msg;
    try {
      msg = JSON.parse(line);
    } catch (e) {
      console.warn('cardputer: bad line', line);
      return;
    }
    if (msg.cmd === 'key') {
      dispatchKey(msg.key);
    } else if (msg.cmd === 'motion') {
      handleMotionMsg(msg);
    }
    // ignore hello / status / heartbeat
  }

  // Convert a motion message to {tiltUp, tiltSide} in [-1,1] and broadcast.
  //   tiltUp  : +1 = device held/tilted up (nose up), -1 = down
  //   tiltSide: +1 = tilted right,            -1 = tilted left
  // Accepts either pre-normalized {tiltUp,tiltSide} or raw accel {ax,ay,az}.
  function handleMotionMsg(msg) {
    let tiltUp, tiltSide;
    if (typeof msg.tiltUp === 'number') {
      tiltUp = msg.tiltUp;
      tiltSide = msg.tiltSide || 0;
    } else {
      const ax = msg.ax || 0, ay = msg.ay || 0, az = msg.az || 0;
      const pitch = Math.atan2(-ax, Math.hypot(ay, az)); // nose up/down
      const roll = Math.atan2(ay, az);                   // left/right
      tiltUp = clamp(pitch / (Math.PI / 2), -1, 1);
      tiltSide = clamp(roll / (Math.PI / 2), -1, 1);
    }
    dispatchMotion({ tiltUp, tiltSide });
  }

  // Public test hook: simulate the device sending one accel sample, so the
  // theremin/dance can be exercised without a physical Cardputer.
  //   CARDPUTER.injectMotion(-0.95, 0, 0.3)  // tilt nose UP
  function injectMotion(ax, ay, az) {
    handleMotionMsg({ cmd: 'motion', ax, ay, az });
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // Games register handlers to receive motion. We BROADCAST to every
  // registered handler (not just the last one) because multiple games
  // — theremin and dance — each subscribe at init time. Each handler
  // gates on its own `running` flag, so only the active screen reacts.
  const motionHandlers = [];
  function onMotion(fn) {
    if (typeof fn === 'function' && motionHandlers.indexOf(fn) === -1) {
      motionHandlers.push(fn);
    }
  }
  function dispatchMotion(m) {
    for (const fn of motionHandlers) {
      try { fn(m); } catch (e) { console.error('motion handler error', e); }
    }
  }

  function focusedInput() {
    // Prefer the visible input on whichever screen is active.
    const screens = ['follow', 'words'];
    for (const id of screens) {
      const screen = document.getElementById(id);
      if (!screen.classList.contains('hidden')) {
        const input = screen.querySelector('input');
        if (input) return input;
      }
    }
    return null;
  }

  function dispatchKey(key) {
    const input = focusedInput();
    if (!input) {
      // No active input — surface visually so the user knows the link is alive.
      FX.spawnParticle('⌨️', window.innerWidth / 2, 80);
      return;
    }
    input.focus();

    if (key === 'Backspace') {
      input.value = input.value.slice(0, -1);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (key === 'Enter') {
      const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
      input.dispatchEvent(ev);
      // Also synthesize an input change so my-words submit fires (it listens
      // for keydown Enter directly, but follow-along uses input — covering both).
      return;
    }
    if (key === ' ') {
      input.value += ' ';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const ev = new KeyboardEvent('keydown', { key: ' ', bubbles: true });
      input.dispatchEvent(ev);
      return;
    }
    // Single printable char
    if (key.length === 1) {
      input.value += key;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function init() {
    statusEl = document.getElementById('cardputer-status');
    connectBtn = document.getElementById('cardputer-btn');
    if (!connectBtn) return;
    if (!supported()) {
      connectBtn.style.display = 'none';
      if (statusEl) statusEl.textContent = 'Cardputer needs Chrome/Edge';
      return;
    }
    connectBtn.addEventListener('click', () => {
      if (device && device.gatt && device.gatt.connected) {
        disconnect();
      } else {
        connect();
      }
    });
  }

  function connected() {
    return !!(device && device.gatt && device.gatt.connected);
  }

  return { init, supported, onMotion, connected, injectMotion };
})();
window.CARDPUTER = CARDPUTER;
