// Tiny synth-based sound effects via WebAudio. No assets needed.
let _ctx = null;
function ctx() {
  if (!_ctx) _ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (_ctx.state === 'suspended') _ctx.resume();
  return _ctx;
}

function blip(freq, duration = 0.08, type = 'square', vol = 0.15) {
  const c = ctx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + duration);
}

function arpeggio(notes, gap = 0.06, type = 'square') {
  notes.forEach((f, i) => setTimeout(() => blip(f, 0.1, type), i * gap * 1000));
}

const NOTES = { C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988, C6: 1047, E6: 1319, G6: 1568 };

function letterCorrect() { blip(NOTES.E5, 0.05, 'square', 0.1); }
function letterWrong() { blip(180, 0.12, 'sawtooth', 0.1); }
function wordDone() { arpeggio([NOTES.C5, NOTES.E5, NOTES.G5], 0.06); }
function bigWord() { arpeggio([NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6, NOTES.E6], 0.05); }
function properNoun() { arpeggio([NOTES.G5, NOTES.C6, NOTES.E6, NOTES.G6, NOTES.E6, NOTES.C6, NOTES.G5], 0.04, 'triangle'); }
function sentenceDone() { arpeggio([NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6, NOTES.E6, NOTES.G6], 0.07, 'triangle'); }

window.SFX = { letterCorrect, letterWrong, wordDone, bigWord, properNoun, sentenceDone };
