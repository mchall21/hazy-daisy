// Story 2 — Hazy Daisy and the Magical Mermaid Comb
// Same page format as Story 1: { sentence, targets, scene }.
// New characters: Matthew (daddy), Audrey (mommy). Hazy turns into a mermaid.

window.STORY_MERMAID = {
  title: 'Hazy and the Mermaid Comb',
  pages: [
    {
      sentence: 'This is daddy Matthew and mommy Audrey.',
      targets: ['daddy', 'matthew', 'and', 'mommy', 'audrey'],
      scene: {
        bg: '#C9E7FF', ground: '#F4D86A',
        clouds: [{ x: 60, y: 30, s: 3 }, { x: 420, y: 40, s: 3 }],
        matthew: { x: 150, y: 150, s: 4 },
        audrey: { x: 350, y: 150, s: 4 },
      },
    },
    {
      sentence: 'Hazy and Pickles go to the sea.',
      targets: ['hazy', 'and', 'pickles', 'go', 'to', 'the', 'sea'],
      scene: {
        bg: '#C9E7FF', ground: '#F4D86A',
        clouds: [{ x: 120, y: 40, s: 3 }],
        hazy: { x: 180, y: 150, s: 4 },
        pickles: { x: 380, y: 230, s: 4 },
      },
    },
    {
      sentence: 'They all walk on the warm sand.',
      targets: ['they', 'all', 'walk', 'on', 'the', 'warm', 'sand'],
      scene: {
        bg: '#FCE57A', ground: '#F4D86A',
        clouds: [{ x: 440, y: 30, s: 3 }],
        matthew: { x: 90, y: 150, s: 4 },
        audrey: { x: 250, y: 150, s: 4 },
        hazy: { x: 410, y: 160, s: 4 },
        sparkles: [{ x: 320, y: 280 }, { x: 120, y: 290 }],
      },
    },
    {
      sentence: 'In the waves they find a shiny comb.',
      targets: ['in', 'the', 'waves', 'they', 'find', 'a', 'shiny', 'comb'],
      scene: {
        bg: '#5FD0E0', ground: '#3FA9F5',
        comb: { x: 270, y: 130, s: 5 },
        sparkles: [{ x: 240, y: 90 }, { x: 380, y: 110 }, { x: 180, y: 120 }, { x: 460, y: 90 }],
      },
    },
    {
      sentence: 'It is a magical comb for a mermaid!',
      targets: ['it', 'is', 'a', 'magical', 'comb', 'for', 'a', 'mermaid'],
      scene: {
        bg: '#9C27B0', ground: '#3FA9F5',
        comb: { x: 250, y: 120, s: 6 },
        sparkles: [
          { x: 120, y: 70 }, { x: 240, y: 60 }, { x: 400, y: 70 },
          { x: 500, y: 100 }, { x: 180, y: 120 }, { x: 440, y: 140 },
        ],
      },
    },
    {
      sentence: 'Hazy combs her hair and starts to glow.',
      targets: ['hazy', 'combs', 'her', 'hair', 'and', 'starts', 'to', 'glow'],
      scene: {
        bg: '#C7B8E8', ground: '#3FA9F5',
        hazy: { x: 250, y: 130, s: 4 },
        comb: { x: 360, y: 150, s: 3 },
        sparkles: [{ x: 200, y: 90 }, { x: 340, y: 80 }, { x: 280, y: 110 }, { x: 420, y: 120 }],
      },
    },
    {
      sentence: 'A shiny fish tail grows. Hazy is a mermaid!',
      targets: ['a', 'shiny', 'fish', 'tail', 'grows', 'hazy', 'is', 'a', 'mermaid'],
      scene: {
        bg: '#5FD0E0', ground: '#2E7D9A',
        hazy: { x: 250, y: 110, s: 5, mermaid: true },
        sparkles: [
          { x: 120, y: 80 }, { x: 520, y: 90 }, { x: 320, y: 60 },
          { x: 180, y: 130 }, { x: 460, y: 140 }, { x: 380, y: 100 },
        ],
      },
    },
    {
      sentence: 'Mommy and daddy swim with the happy mermaid.',
      targets: ['mommy', 'and', 'daddy', 'swim', 'with', 'the', 'happy', 'mermaid'],
      scene: {
        bg: '#3FA9F5', ground: '#2E7D9A',
        audrey: { x: 80, y: 140, s: 4 },
        matthew: { x: 240, y: 150, s: 4 },
        hazy: { x: 420, y: 120, s: 4, mermaid: true },
        pickles: { x: 380, y: 250, s: 3 },
        sparkles: [{ x: 160, y: 90 }, { x: 320, y: 80 }, { x: 500, y: 100 }],
      },
    },
    {
      sentence: 'They all swim home together. The end!',
      targets: ['they', 'all', 'swim', 'home', 'together', 'the', 'end'],
      scene: {
        bg: '#9C27B0', ground: '#2E7D9A',
        audrey: { x: 60, y: 150, s: 4 },
        matthew: { x: 200, y: 150, s: 4 },
        hazy: { x: 360, y: 120, s: 5, mermaid: true },
        pickles: { x: 470, y: 250, s: 3 },
        sparkles: [
          { x: 80, y: 50 }, { x: 180, y: 40 }, { x: 300, y: 30 }, { x: 400, y: 50 },
          { x: 500, y: 40 }, { x: 560, y: 80 }, { x: 120, y: 130 }, { x: 540, y: 150 },
        ],
      },
    },
  ],
};
