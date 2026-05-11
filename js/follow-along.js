// Follow-along mode controller.
// User types each target word in order. Letter-by-letter feedback,
// celebration on each word + sentence, page advance on completion.

const FOLLOW = (() => {
  let canvas, ctx, sentenceEl, inputEl, progressEl;
  let story = null;
  let pageIndex = 0;
  let targetIndex = 0;     // which target word in current page
  let typed = '';          // current input buffer
  let rafId = null;

  function init() {
    canvas = document.getElementById('story-canvas');
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    sentenceEl = document.getElementById('story-sentence');
    inputEl = document.getElementById('story-input');
    progressEl = document.getElementById('story-progress');
    inputEl.addEventListener('input', onInput);
    inputEl.addEventListener('keydown', onKey);
  }

  function start(s) {
    story = s;
    pageIndex = 0;
    targetIndex = 0;
    typed = '';
    inputEl.value = '';
    inputEl.focus();
    renderPage();
    loop();
  }

  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function loop() {
    const page = story.pages[pageIndex];
    SPRITES.drawScene(ctx, page.scene);
    rafId = requestAnimationFrame(loop);
  }

  function renderPage() {
    const page = story.pages[pageIndex];
    progressEl.textContent = `Page ${pageIndex + 1} of ${story.pages.length}`;
    // Build sentence display: split by words, mark targets
    const tokens = tokenize(page.sentence);
    let tIdx = 0;
    sentenceEl.innerHTML = '';
    for (const tok of tokens) {
      if (tok.type === 'word') {
        const span = document.createElement('span');
        span.className = 'word';
        const lc = tok.text.toLowerCase();
        const isTarget = tIdx < page.targets.length && page.targets[tIdx] === lc;
        if (isTarget) {
          if (tIdx < targetIndex) {
            span.classList.add('done');
            span.textContent = tok.text;
          } else if (tIdx === targetIndex) {
            span.classList.add('active');
            renderActiveWord(span, tok.text);
          } else {
            span.classList.add('target');
            span.textContent = tok.text;
          }
          tIdx++;
        } else {
          span.textContent = tok.text;
        }
        sentenceEl.appendChild(span);
      } else {
        sentenceEl.appendChild(document.createTextNode(tok.text));
      }
    }
  }

  function renderActiveWord(span, word) {
    span.innerHTML = '';
    for (let i = 0; i < word.length; i++) {
      const l = document.createElement('span');
      l.className = 'letter';
      if (i < typed.length) l.classList.add('correct');
      else l.classList.add('pending');
      l.textContent = word[i];
      span.appendChild(l);
    }
  }

  function tokenize(sentence) {
    const out = [];
    const re = /([A-Za-z']+)|(\s+)|([.,!?;:])/g;
    let m;
    while ((m = re.exec(sentence)) !== null) {
      if (m[1]) out.push({ type: 'word', text: m[1] });
      else if (m[2]) out.push({ type: 'space', text: m[2] });
      else if (m[3]) out.push({ type: 'punct', text: m[3] });
    }
    return out;
  }

  function currentTarget() {
    const page = story.pages[pageIndex];
    return page.targets[targetIndex];
  }

  function onInput(e) {
    const val = inputEl.value.toLowerCase();
    const target = currentTarget();
    if (!target) return;
    // Validate letter-by-letter
    let ok = true;
    for (let i = 0; i < val.length; i++) {
      if (val[i] !== target[i]) { ok = false; break; }
    }
    if (!ok) {
      inputEl.classList.remove('shake');
      void inputEl.offsetWidth;
      inputEl.classList.add('shake');
      SFX.letterWrong();
      // strip the bad character
      inputEl.value = val.slice(0, val.length - 1);
      return;
    }
    if (val.length > typed.length) SFX.letterCorrect();
    typed = val;
    if (val === target) {
      // Word complete
      const meta = WORDS.lookupWord(target);
      const isProper = meta && meta.isProperNoun;
      FX.celebrateWord(target, isProper);
      if (isProper) SFX.properNoun();
      else if (target.length >= 6) SFX.bigWord();
      else SFX.wordDone();
      targetIndex++;
      typed = '';
      inputEl.value = '';
      const page = story.pages[pageIndex];
      if (targetIndex >= page.targets.length) {
        // Sentence complete
        setTimeout(() => {
          FX.celebrateSentence();
          SFX.sentenceDone();
          setTimeout(nextPage, 1200);
        }, 600);
      } else {
        renderPage();
      }
    } else {
      renderPage();
    }
  }

  function onKey(e) {
    if (e.key === 'Enter') {
      // Skip ahead if word matched (already handled above) — no-op otherwise
    }
  }

  function nextPage() {
    if (pageIndex >= story.pages.length - 1) {
      // Story complete — fireworks and back to menu
      FX.banner('THE END!', { rainbow: true });
      FX.burst(['🎉', '✨', '🌈', '⭐', '👑', '🦄', '💖'], 60, { big: true });
      setTimeout(() => window.APP.goToMenu(), 3000);
      return;
    }
    pageIndex++;
    targetIndex = 0;
    typed = '';
    inputEl.value = '';
    canvas.classList.remove('page-flip');
    void canvas.offsetWidth;
    canvas.classList.add('page-flip');
    renderPage();
  }

  return { init, start, stop };
})();
