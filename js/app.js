// App router — switches between menu / follow-along / my-words.
window.APP = (() => {
  let menuRaf = null;

  function showScreen(id) {
    for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
    document.getElementById(id).classList.remove('hidden');
  }

  function goToMenu() {
    FOLLOW.stop();
    MYWORDS.stop();
    THEREMIN.stop();
    DANCE.stop();
    WALKIE.stop();
    showScreen('menu');
    startMenuLoop();
  }

  function startMenuLoop() {
    const canvas = document.getElementById('menu-sprite');
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const t = performance.now() / 300;
      const bob = Math.sin(t) * 3;
      // Hazy is 32 wide x ~40 tall; canvas is 240x240.
      // Scale 5 -> 160x200. Center horizontally; leave headroom for the crown.
      const scale = 5;
      const hx = (canvas.width - 32 * scale) / 2;
      const hy = 80 + bob;
      SPRITES.drawSprite(ctx, SPRITES.SPRITE_HAZY, hx, hy, scale);
      // Crown sits above her hair. SPRITE_CROWN is 20 wide x 12 tall;
      // overlap the bottom band onto her hairline so it sits on her head.
      const cscale = 5;
      const cx = hx + (32 * scale - 20 * cscale) / 2;
      const cy = hy - 9 * cscale;
      SPRITES.drawSprite(ctx, SPRITES.SPRITE_CROWN, cx, cy, cscale);
      // A few sparkles around the crown so it feels royal.
      const sparkleScale = 3;
      const sparklePositions = [
        { x: cx - 16, y: cy + 4, phase: 0 },
        { x: cx + 20 * cscale + 4, y: cy + 8, phase: 1.5 },
        { x: cx + 4, y: cy - 14, phase: 0.8 },
      ];
      for (const s of sparklePositions) {
        const tw = (Math.sin(performance.now() / 200 + s.phase) + 1) * 0.5;
        if (tw > 0.4) SPRITES.drawSprite(ctx, SPRITES.SPRITE_SPARKLE, s.x, s.y, sparkleScale);
      }
      menuRaf = requestAnimationFrame(frame);
    }
    if (menuRaf) cancelAnimationFrame(menuRaf);
    frame();
  }

  function stopMenuLoop() {
    if (menuRaf) cancelAnimationFrame(menuRaf);
    menuRaf = null;
  }

  function init() {
    FOLLOW.init();
    MYWORDS.init();
    THEREMIN.init();
    DANCE.init();
    WALKIE.init();
    document.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        stopMenuLoop();
        if (mode === 'follow') {
          showScreen('follow');
          FOLLOW.start(window.STORY_HAZY);
        } else if (mode === 'mermaid') {
          showScreen('follow');
          FOLLOW.start(window.STORY_MERMAID);
        } else if (mode === 'words') {
          showScreen('words');
          MYWORDS.start();
        } else if (mode === 'theremin') {
          showScreen('theremin');
          THEREMIN.start();
        } else if (mode === 'dance') {
          showScreen('dance');
          DANCE.start();
        } else if (mode === 'walkie') {
          showScreen('walkie');
          WALKIE.start();
        }
      });
    });
    document.querySelectorAll('[data-back]').forEach(btn => {
      btn.addEventListener('click', goToMenu);
    });
    CARDPUTER.init();
    startMenuLoop();
  }

  return { init, goToMenu };
})();

document.addEventListener('DOMContentLoaded', () => window.APP.init());
