// My Words mode — type any word; we celebrate known ones, encourage unknown.
const MYWORDS = (() => {
  let canvas, ctx, inputEl, countEl;
  let discovered = new Set();
  let rafId = null;
  let lastWord = null;
  let lastWordTime = 0;

  function load() {
    try {
      const raw = localStorage.getItem('hazy-daisy-discovered');
      if (raw) discovered = new Set(JSON.parse(raw));
    } catch (e) { discovered = new Set(); }
  }

  function save() {
    try {
      localStorage.setItem('hazy-daisy-discovered', JSON.stringify([...discovered]));
    } catch (e) {}
  }

  function init() {
    canvas = document.getElementById('words-canvas');
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    inputEl = document.getElementById('words-input');
    countEl = document.getElementById('discovered-count');
    inputEl.addEventListener('keydown', onKey);
    inputEl.addEventListener('input', onInput);
    load();
    countEl.textContent = discovered.size;
  }

  function start() {
    inputEl.value = '';
    inputEl.focus();
    countEl.textContent = discovered.size;
    loop();
  }

  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function loop() {
    const scene = {
      bg: '#FFF6E0', ground: '#A8D88A',
      clouds: [{ x: 60, y: 30, s: 3 }, { x: 460, y: 50, s: 3 }],
      hazy: { x: 180, y: 150, s: 4 },
      pickles: { x: 380, y: 220, s: 4 },
    };
    // Echo of last word: extra sparkles for a moment
    const t = performance.now();
    if (lastWord && t - lastWordTime < 1500) {
      scene.sparkles = [];
      const n = Math.min(12, lastWord.length * 2);
      for (let i = 0; i < n; i++) {
        scene.sparkles.push({
          x: 60 + (i * 47) % 540,
          y: 40 + (i * 31) % 200,
        });
      }
    }
    SPRITES.drawScene(ctx, scene);
    rafId = requestAnimationFrame(loop);
  }

  let matchTimer = null;

  function onInput(e) {
    SFX.letterCorrect();
    // Auto-submit as soon as the typed text is a known word.
    // Wait a beat (250ms) so a kid typing 'cat' on the way to 'castle'
    // doesn't fire 'cat' before they've finished.
    if (matchTimer) clearTimeout(matchTimer);
    const raw = inputEl.value.trim();
    if (!raw) return;
    const meta = WORDS.lookupWord(raw);
    if (meta) {
      matchTimer = setTimeout(() => {
        // Re-check in case more letters were typed in the meantime.
        const cur = inputEl.value.trim();
        if (cur === raw && WORDS.lookupWord(cur)) submit();
      }, 250);
    }
  }

  function onKey(e) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (matchTimer) { clearTimeout(matchTimer); matchTimer = null; }
      submit();
    }
  }

  function submit() {
    const raw = inputEl.value.trim();
    if (!raw) return;
    const meta = WORDS.lookupWord(raw);
    if (meta) {
      const word = raw.toLowerCase();
      const newWord = !discovered.has(word);
      discovered.add(word);
      save();
      countEl.textContent = discovered.size;
      lastWord = word;
      lastWordTime = performance.now();
      FX.celebrateWord(word, meta.isProperNoun);
      if (meta.isProperNoun) SFX.properNoun();
      else if (word.length >= 8) SFX.bigWord();
      else if (word.length >= 5) SFX.bigWord();
      else SFX.wordDone();
      if (newWord) {
        setTimeout(() => {
          FX.banner('NEW WORD!', { rainbow: true });
        }, 800);
      }
    } else {
      // Gentle nudge — no banner, just a soft cue
      FX.spawnParticle('🤔', window.innerWidth / 2, window.innerHeight / 2);
      SFX.letterCorrect();
    }
    inputEl.value = '';
  }

  return { init, start, stop };
})();
