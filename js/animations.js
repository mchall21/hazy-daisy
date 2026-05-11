// Floating particle + banner effects layered above the canvas.
const FX_LAYER = (() => {
  const el = document.createElement('div');
  el.className = 'fx-layer';
  document.body.appendChild(el);
  return el;
})();

function spawnParticle(emoji, x, y, opts = {}) {
  const p = document.createElement('div');
  p.className = 'fx-particle' + (opts.big ? ' big' : '');
  p.textContent = emoji;
  const dx = (Math.random() - 0.5) * 200;
  p.style.setProperty('--dx', dx + 'px');
  p.style.left = x + 'px';
  p.style.top = y + 'px';
  FX_LAYER.appendChild(p);
  setTimeout(() => p.remove(), 2200);
}

function burst(emojis, count, opts = {}) {
  const cx = window.innerWidth / 2 + (opts.dx || 0);
  const cy = window.innerHeight / 2 + (opts.dy || 0);
  for (let i = 0; i < count; i++) {
    const e = emojis[Math.floor(Math.random() * emojis.length)];
    setTimeout(() => spawnParticle(e, cx, cy, opts), i * 30);
  }
}

function banner(text, opts = {}) {
  const b = document.createElement('div');
  b.className = 'banner' + (opts.rainbow ? ' rainbow' : '');
  b.textContent = text;
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 1700);
}

// Tier the celebration to word length / specialness
function celebrateWord(word, isProperNoun = false) {
  const len = word.length;
  if (isProperNoun) {
    burst(['👑', '⭐', '💖', '✨'], 30, { big: true });
    banner(word.toUpperCase() + '!', { rainbow: true });
    return;
  }
  if (len >= 8) {
    burst(['🌈', '✨', '⭐', '🎉'], 24, { big: true });
    banner('AMAZING!', { rainbow: true });
  } else if (len >= 6) {
    burst(['✨', '⭐', '🎉'], 18);
    banner('WOW!');
  } else if (len >= 4) {
    burst(['✨', '🌟'], 12);
    banner('YES!');
  } else {
    burst(['✨'], 6);
  }
}

function celebrateSentence() {
  burst(['🎉', '🎊', '✨', '⭐', '💖', '🌟'], 40, { big: true });
  banner('GREAT JOB!', { rainbow: true });
}

window.FX = { spawnParticle, burst, banner, celebrateWord, celebrateSentence };
