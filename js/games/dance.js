// Let's Dance! — Hazel CONDUCTS the song.
//
// A move cue lights up (UP / DOWN / LEFT / RIGHT / SHAKE). When she does
// that move — by pointing the Cardputer, tapping a button, or pressing a
// key — the next PHRASE of the song plays, and the next cue appears. The
// music only moves when she does: she's conducting. Stop moving and the
// song politely waits. Finish a song and it rolls to the next one.
//
// Primary input: Cardputer-Adv tilt + shake. Fallbacks: on-screen buttons,
// arrow keys, and Space (= shake).

const DANCE = (() => {
  let canvas, ctx, rafId = null;
  let running = false;

  // --- song / phrase state ---
  let songIndex = 0;
  let song = null;          // prepared song
  let phrases = [];         // [{ move, notes: [{freq,dur}], }]
  let cueIdx = 0;           // which phrase/cue she's on
  let moveCount = 0;        // total moves conducted (the "score")

  // --- audio ---
  let actx = null, masterGain = null;

  // --- input latch ---
  let cardLatch = false, orientLatch = false;
  let prevAccel = null, shakeEnergy = 0;
  let orientationBound = false;

  // --- live direction the Cardputer is currently pointing (for the
  //     on-screen indicator, so she can SEE which way it reads) ---
  let liveDir = null;        // 'up'|'down'|'left'|'right'|null(centered)
  let liveTilt = { tiltUp: 0, tiltSide: 0 };
  let liveShake = 0;         // smoothed shake energy for the meter
  let haveLive = false;      // true once any motion has arrived

  // --- visuals ---
  let cueFlash = 0;         // frames of celebration after a hit
  let beatPhase = 0;        // advances when notes play, for bobbing

  const MOVE_INFO = {
    up:    { glyph: '⬆️', label: 'Point UP!',    color: '#5FD0E0' },
    down:  { glyph: '⬇️', label: 'Point DOWN!',  color: '#F58CA0' },
    left:  { glyph: '⬅️', label: 'Point LEFT!',  color: '#FCE57A' },
    right: { glyph: '➡️', label: 'Point RIGHT!', color: '#A8D88A' },
    shake: { glyph: '🤝', label: 'SHAKE it!',    color: '#C7B8E8' },
  };

  function init() {
    canvas = document.getElementById('dance-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    document.querySelectorAll('[data-dance-dir]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (running) attempt(btn.dataset.danceDir);
      });
    });
    document.addEventListener('keydown', onKey);
    CARDPUTER.onMotion(onCardputerMotion);
  }

  function start() {
    running = true;
    moveCount = 0;
    songIndex = 0;
    ensureAudio();
    loadSong(songIndex);
    loop();
  }

  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (masterGain && actx) {
      masterGain.gain.cancelScheduledValues(actx.currentTime);
      masterGain.gain.setTargetAtTime(0, actx.currentTime, 0.05);
    }
  }

  function ensureAudio() {
    if (actx) return;
    actx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = actx.createGain();
    masterGain.gain.value = 0.25;
    masterGain.connect(actx.destination);
  }

  // Split the prepared song's note list into one phrase per move cue.
  // Each move has a beat time `at`; notes belong to the phrase whose cue
  // started at or before the note and before the next cue.
  function buildPhrases(prep) {
    const out = prep.moves.map((m) => ({ move: m.move, at: m.at, notes: [] }));
    for (const note of prep.notes) {
      // find the last cue whose time <= note.start
      let idx = 0;
      for (let i = 0; i < out.length; i++) {
        if (note.start >= out[i].at - 1e-6) idx = i; else break;
      }
      out[idx].notes.push(note);
    }
    // Guard: ensure no phrase is empty (give it a single short tone so a
    // move always makes a sound).
    for (const p of out) {
      if (p.notes.length === 0) p.notes.push({ freq: 440, dur: 0.3 });
    }
    return out;
  }

  function loadSong(i) {
    const raw = SONGS.ALL[i % SONGS.ALL.length];
    song = SONGS.prepare(raw);
    phrases = buildPhrases(song);
    cueIdx = 0;
    cueFlash = 0;
    if (actx && actx.state === 'suspended') actx.resume();
    if (masterGain) {
      masterGain.gain.cancelScheduledValues(actx.currentTime);
      masterGain.gain.setValueAtTime(0.25, actx.currentTime);
    }
    updateHud();
  }

  function nextSong() {
    songIndex = (songIndex + 1) % SONGS.ALL.length;
    FX.banner('New song! 🎶', { rainbow: true });
    loadSong(songIndex);
  }

  // ---- input ----
  function onKey(e) {
    if (!running) return;
    const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ' ': 'shake' };
    if (map[e.key]) { e.preventDefault(); attempt(map[e.key]); }
  }

  function onCardputerMotion(m) {
    if (!running) return;
    haveLive = true;
    liveTilt = { tiltUp: m.tiltUp, tiltSide: m.tiltSide };
    if (prevAccel) {
      const d = Math.abs(m.tiltUp - prevAccel.tiltUp) + Math.abs(m.tiltSide - prevAccel.tiltSide);
      shakeEnergy = shakeEnergy * 0.8 + d;
      liveShake = shakeEnergy;
      if (shakeEnergy > 1.6) { attempt('shake'); shakeEnergy = 0; }
    }
    prevAccel = { tiltUp: m.tiltUp, tiltSide: m.tiltSide };
    const dir = tiltToDir(m.tiltSide, m.tiltUp);
    liveDir = dir; // what the game currently reads it as (null = centered)
    const centered = Math.abs(m.tiltSide) < 0.25 && Math.abs(m.tiltUp) < 0.25;
    if (centered) cardLatch = false;
    if (dir && !cardLatch) { cardLatch = true; attempt(dir); }
  }

  function requestOrientation() {
    if (orientationBound) return;
    const bind = () => { window.addEventListener('deviceorientation', onOrientation); orientationBound = true; };
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      DOE.requestPermission().then((r) => { if (r === 'granted') bind(); }).catch(() => {});
    } else if (DOE) { bind(); }
  }

  function onOrientation(e) {
    if (!running) return;
    const beta = e.beta || 0, gamma = e.gamma || 0;
    const dir = tiltToDir(gamma / 45, (beta - 30) / 45);
    haveLive = true;
    liveTilt = { tiltUp: (beta - 30) / 45, tiltSide: gamma / 45 };
    liveDir = dir;
    const centered = Math.abs(gamma) < 12 && Math.abs(beta - 30) < 12;
    if (centered) orientLatch = false;
    if (dir && !orientLatch) { orientLatch = true; attempt(dir); }
  }

  function tiltToDir(side, up) {
    const TH = 0.45;
    if (Math.abs(side) < TH && Math.abs(up) < TH) return null;
    if (Math.abs(side) >= Math.abs(up)) return side > 0 ? 'right' : 'left';
    return up > 0 ? 'up' : 'down';
  }

  // ---- the heart of it: a correct move plays the next phrase ----
  function currentMove() {
    if (cueIdx >= phrases.length) return null;
    return phrases[cueIdx].move;
  }

  function attempt(move) {
    const want = currentMove();
    if (!want) return;
    if (move !== want) {
      // wrong direction — tiny nudge, no penalty, cue stays
      SFX.letterCorrect();
      return;
    }
    // CORRECT → conduct this phrase: play its notes, celebrate, advance.
    const phrase = phrases[cueIdx];
    playPhrase(phrase);
    moveCount++;
    cueFlash = 16;
    beatPhase += phrase.notes.length;
    celebrate(move, moveCount);
    updateHud();

    cueIdx++;
    cardLatch = true; orientLatch = true; // require re-center before next
    if (cueIdx >= phrases.length) {
      // finished the song — little fanfare, then next song
      setTimeout(() => {
        FX.burst(['🎉', '🎶', '🌈', '⭐', '💖'], 36, { big: true });
        FX.banner('You did it! 🎵', { rainbow: true });
        setTimeout(() => { if (running) nextSong(); }, 1400);
      }, 350);
    }
  }

  // Play a phrase's notes in sequence, each after the previous, so a single
  // move produces a little run of melody (she's conducting that bar).
  function playPhrase(phrase) {
    if (!actx) return;
    if (actx.state === 'suspended') actx.resume();
    let t = actx.currentTime + 0.01;
    for (const note of phrase.notes) {
      if (note.freq > 0) scheduleNote(note.freq, t, note.dur);
      t += note.dur;
    }
  }

  function scheduleNote(freq, when, dur) {
    const osc = actx.createOscillator();
    const g = actx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.6, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.14, dur * 0.9));
    osc.connect(g).connect(masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  function celebrate(move, n) {
    const info = MOVE_INFO[move];
    FX.spawnParticle(info.glyph, window.innerWidth / 2, 160, { big: true });
    if (n > 0 && n % 4 === 0) {
      FX.burst(['🌟', '✨', '🎉', '💖', '🦄'], 20, { big: true });
      SFX.properNoun();
    } else {
      FX.burst(['✨', '⭐', '🎵'], 8);
    }
  }

  function updateHud() {
    const t = document.getElementById('dance-song');
    if (t) t.textContent = song ? '🎵 ' + song.title : '';
    const sc = document.getElementById('dance-score');
    if (sc) sc.textContent = moveCount;
  }

  function loop() {
    if (!running) return;
    requestOrientation();
    draw();
    if (cueFlash > 0) cueFlash--;
    rafId = requestAnimationFrame(loop);
  }

  function draw() {
    const W = canvas.width, H = canvas.height;
    const t = performance.now() / 1000;
    // gentle disco shimmer (not beat-locked anymore — she sets the beat)
    const wobble = (Math.sin(t * 2) + 1) * 0.5;
    const hue = (beatPhase * 18 + t * 8) % 360;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `hsl(${hue}, 68%, ${62 + wobble * 8}%)`);
    grad.addColorStop(1, `hsl(${(hue + 140) % 360}, 68%, 56%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const move = currentMove();
    if (move) {
      const info = MOVE_INFO[move];
      const cx = W / 2, cy = H / 2 - 10;
      const pulse = (Math.sin(t * 3) + 1) * 0.5;
      const r = 86 * (1 + pulse * 0.07) * (cueFlash > 0 ? 1.2 : 1);
      ctx.save();
      ctx.globalAlpha = 0.55 + pulse * 0.25;
      ctx.fillStyle = info.color;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = cueFlash > 0 ? '#FFFFFF' : 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.font = `${Math.round(r * 0.9)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(info.glyph, cx, cy + 4);
      ctx.font = 'bold 28px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#2A1810';
      ctx.fillText(cueFlash > 0 ? 'YAY! 🎶' : info.label, cx, cy + r + 26);
    }

    // progress dots: how far through the song she's conducted
    if (phrases.length) {
      const dotR = 5, gap = 18, total = phrases.length;
      const startX = W / 2 - (total - 1) * gap / 2;
      for (let i = 0; i < total; i++) {
        ctx.beginPath();
        ctx.fillStyle = i < cueIdx ? '#FFFFFF' : 'rgba(255,255,255,0.35)';
        ctx.arc(startX + i * gap, 48, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // LIVE direction indicator — shows which way the Cardputer is pointing
    // right now, so she can see the game agreeing with her. The arrow she's
    // pointing lights up; it turns GREEN when it matches the current cue.
    if (haveLive) drawLiveCompass(W, H, move);

    // Hazy boogies; bobs a bit more right after a move (beatPhase bumped)
    const sway = Math.sin(t * 2.2) * 14;
    const bob = (cueFlash > 0) ? -14 : (Math.sin(t * 4) > 0 ? 0 : -6);
    SPRITES.drawSprite(ctx, SPRITES.SPRITE_HAZY, W / 2 - 16 * 2 + sway, H - 150 + bob, 2.4);

    ctx.font = 'bold 20px "Comic Sans MS", sans-serif';
    ctx.fillStyle = 'rgba(42,24,16,0.78)';
    ctx.textAlign = 'center';
    const hint = CARDPUTER.connected() ? 'Point the Cardputer to play!' : 'Point or tap to play the music!';
    ctx.fillText(hint, W / 2, 26);
  }

  // Draws a small "you are pointing →" compass so the live read-out of the
  // Cardputer's tilt is always visible. Arrow lit = current direction; green
  // when it matches the cue (move), white otherwise. Shake meter underneath.
  function drawLiveCompass(W, H, move) {
    const cx = 86, cy = H - 96, R = 52;
    // panel
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(42,24,16,0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, R + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const dirs = [
      { d: 'up',    x: cx,       y: cy - R, g: '⬆️' },
      { d: 'down',  x: cx,       y: cy + R, g: '⬇️' },
      { d: 'left',  x: cx - R,   y: cy,     g: '⬅️' },
      { d: 'right', x: cx + R,   y: cy,     g: '➡️' },
    ];
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const a of dirs) {
      const lit = (liveDir === a.d);
      const isCue = (move === a.d);
      // halo when lit
      if (lit) {
        ctx.beginPath();
        ctx.fillStyle = isCue ? 'rgba(120,230,120,0.95)' : 'rgba(255,255,255,0.92)';
        ctx.arc(a.x, a.y, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = lit ? 1 : 0.55;
      ctx.font = lit ? '30px sans-serif' : '22px sans-serif';
      ctx.fillText(a.g, a.x, a.y + 1);
      ctx.globalAlpha = 1;
    }
    // center dot — green when centered (no direction), so she sees "neutral"
    ctx.beginPath();
    ctx.fillStyle = liveDir == null ? 'rgba(120,230,120,0.95)' : 'rgba(255,255,255,0.6)';
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();

    // shake meter ring — fills up as she shakes; full = SHAKE registers
    const shakeFrac = Math.max(0, Math.min(1, liveShake / 1.6));
    ctx.beginPath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = (move === 'shake')
      ? `rgba(120,230,120,${0.4 + shakeFrac * 0.6})`
      : `rgba(199,184,232,${0.4 + shakeFrac * 0.6})`;
    ctx.arc(cx, cy, R + 9, -Math.PI / 2, -Math.PI / 2 + shakeFrac * Math.PI * 2);
    ctx.stroke();

    // label
    ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
    ctx.fillStyle = '#FFF6E0';
    ctx.fillText('you', cx, cy + R + 26);
  }

  return { init, start, stop };
})();
window.DANCE = DANCE;
