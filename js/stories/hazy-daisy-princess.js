// Story 1 — Hazy Daisy and Pickles the Unicorn
// Each page: { sentence, targets, scene }
// `targets` are the words she has to type (all lowercase, in order).
// `sentence` is the full text shown; non-target words are read-only.

window.STORY_HAZY = {
  title: 'Hazy Daisy and Pickles',
  pages: [
    {
      sentence: 'This is Hazy Daisy.',
      targets: ['hazy', 'daisy'],
      scene: {
        bg: '#C9E7FF', ground: '#A8D88A',
        clouds: [{ x: 60, y: 30, s: 3 }, { x: 380, y: 50, s: 3 }],
        trees: [{ x: 30, y: 200, s: 3 }, { x: 540, y: 200, s: 3 }],
        hazy: { x: 270, y: 130, s: 4 },
      },
    },
    {
      sentence: 'Hazy has a dog named Pickles.',
      targets: ['hazy', 'has', 'a', 'dog', 'pickles'],
      scene: {
        bg: '#C9E7FF', ground: '#A8D88A',
        clouds: [{ x: 100, y: 40, s: 3 }],
        hazy: { x: 180, y: 130, s: 4 },
        pickles: { x: 380, y: 200, s: 4 },
      },
    },
    {
      sentence: 'They like to play in the sun.',
      targets: ['they', 'like', 'to', 'play', 'in', 'the', 'sun'],
      scene: {
        bg: '#FCE57A', ground: '#A8D88A',
        clouds: [{ x: 420, y: 30, s: 3 }],
        hazy: { x: 200, y: 140, s: 4 },
        pickles: { x: 380, y: 200, s: 4 },
        sparkles: [{ x: 100, y: 80 }, { x: 500, y: 100 }],
      },
    },
    {
      sentence: 'One day Hazy finds a shiny tiara.',
      targets: ['hazy', 'finds', 'a', 'shiny', 'tiara'],
      scene: {
        bg: '#C7B8E8', ground: '#A8D88A',
        hazy: { x: 230, y: 130, s: 4 },
        sparkles: [{ x: 280, y: 90 }, { x: 380, y: 70 }, { x: 180, y: 100 }, { x: 480, y: 120 }],
      },
    },
    {
      sentence: 'The tiara fits! Hazy is a princess!',
      targets: ['the', 'tiara', 'fits', 'hazy', 'is', 'a', 'princess'],
      scene: {
        bg: '#F58CA0', ground: '#A8D88A',
        hazy: { x: 270, y: 130, s: 4, crown: true },
        sparkles: [{ x: 100, y: 60 }, { x: 200, y: 100 }, { x: 460, y: 80 }, { x: 540, y: 110 }, { x: 360, y: 70 }],
      },
    },
    {
      sentence: 'Pickles starts to glow with magic.',
      targets: ['pickles', 'starts', 'to', 'glow', 'with', 'magic'],
      scene: {
        bg: '#C7B8E8', ground: '#A8D88A',
        pickles: { x: 280, y: 200, s: 4 },
        sparkles: [{ x: 220, y: 200 }, { x: 420, y: 200 }, { x: 320, y: 160 }, { x: 380, y: 240 }],
      },
    },
    {
      sentence: 'A horn grows on Pickles. He is a unicorn!',
      targets: ['a', 'horn', 'grows', 'on', 'pickles', 'he', 'is', 'a', 'unicorn'],
      scene: {
        bg: '#C7B8E8', ground: '#A8D88A',
        pickles: { x: 270, y: 180, s: 5, unicorn: true },
        sparkles: [{ x: 100, y: 80 }, { x: 540, y: 100 }, { x: 330, y: 60 }, { x: 200, y: 120 }, { x: 460, y: 140 }],
      },
    },
    {
      sentence: 'Hazy and Pickles fly to the castle.',
      targets: ['hazy', 'and', 'pickles', 'fly', 'to', 'the', 'castle'],
      scene: {
        bg: '#FCE57A', ground: '#A8D88A',
        clouds: [{ x: 60, y: 30, s: 3 }, { x: 460, y: 60, s: 3 }],
        castle: { x: 200, y: 80, s: 5 },
        hazy: { x: 130, y: 200, s: 4, crown: true },
        pickles: { x: 420, y: 220, s: 4, unicorn: true },
        sparkles: [{ x: 250, y: 50 }, { x: 400, y: 90 }, { x: 100, y: 120 }],
      },
    },
    {
      sentence: 'Hazy is the princess and Pickles is her unicorn. The end!',
      targets: ['hazy', 'is', 'the', 'princess', 'and', 'pickles', 'is', 'her', 'unicorn', 'the', 'end'],
      scene: {
        bg: '#F58CA0', ground: '#A8D88A',
        castle: { x: 100, y: 70, s: 6 },
        hazy: { x: 180, y: 200, s: 5, crown: true },
        pickles: { x: 380, y: 200, s: 5, unicorn: true },
        sparkles: [
          { x: 60, y: 60 }, { x: 160, y: 40 }, { x: 280, y: 30 }, { x: 380, y: 50 },
          { x: 480, y: 40 }, { x: 560, y: 80 }, { x: 100, y: 140 }, { x: 540, y: 160 },
        ],
      },
    },
  ],
};
