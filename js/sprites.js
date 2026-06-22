// Pixel-art sprite system. Each sprite is a string array where each char
// is a palette index (key in PAL). '.' = transparent.
const PAL = {
  '.': null,            // transparent
  '0': '#2A1810',       // ink (outline)
  '1': '#D97757',       // coral body
  '2': '#B85A3D',       // coral shadow
  '3': '#FFF6E0',       // cream
  '4': '#F58CA0',       // pink
  '5': '#FCE57A',       // yellow
  '6': '#F4C542',       // gold
  '7': '#A8D88A',       // grass
  '8': '#C9E7FF',       // sky
  '9': '#C7B8E8',       // lavender
  'a': '#6B4423',       // brown hair
  'b': '#FFB088',       // skin/highlight
  'c': '#FFFFFF',       // white
  'd': '#FFD7E0',       // pink-pale
  'e': '#7BBE5C',       // grass-dark
  'f': '#3FA9F5',       // bright blue
  'g': '#FF5252',       // red
  'h': '#9C27B0',       // purple
  'i': '#FF9800',       // orange
  'j': '#4CAF50',       // green
  'k': '#9E9E9E',       // grey
  'l': '#8B5A2B',       // tree trunk dark brown
  'm': '#E891A8',       // dress shadow / deeper pink
  'n': '#A88660',       // hair shadow
  'o': '#9B6A4A',       // dog tan shadow
  'p': '#A88BD0',       // lavender shadow
  'q': '#E0B030',       // gold shadow
  'r': '#FFE7AC',       // cream highlight
  's': '#FFC9D6',       // pink highlight
  't': '#F4D86A',       // blonde hair
  'u': '#D9B14A',       // blonde shadow
  'v': '#2E7D9A',       // teal mermaid tail
  'w': '#1F5A70',       // teal tail shadow
  'x': '#5FD0E0',       // bright aqua / water
  'y': '#3A2A6B',       // navy shirt (daddy)
  'z': '#C75B8A',       // mauve dress (mommy)
  'A': '#8E3F63',       // mauve shadow
  'B': '#4A3520',       // dark brown beard/hair
};

function drawSprite(ctx, sprite, x, y, scale = 4) {
  for (let row = 0; row < sprite.length; row++) {
    const line = sprite[row];
    for (let col = 0; col < line.length; col++) {
      const c = line[col];
      const color = PAL[c];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + col * scale, y + row * scale, scale, scale);
    }
  }
}

// 16x16 Claude-mascot inspired creature.
// Square-ish coral body, two black eye dots, big smile,
// yellow puddle/shadow underneath, small floating heart upper-left.
const SPRITE_CLAUDE = [
  '................',
  '.gg.............',
  'gggg............',
  'gggg...0000.....',
  '.gg...011110....',
  '..g..0111111110.',
  '....011111111110',
  '....011111111110',
  '....01b11111b110',
  '....011111111110',
  '....011111111110',
  '....01100110110.',
  '....01111111110.',
  '....055555555550',
  '.....0000000000.',
  '................',
];

// Hazy Daisy — 32x40, 5-year-old girl with blonde hair, pink dress.
const SPRITE_HAZY = [
  '................................',
  '............00000000............',
  '..........00tttttttt00..........',
  '.........0tttttttttttt0.........',
  '........0tttttttttttttt0........',
  '.......0tttttttttttttttt0.......',
  '......0tttttttttttttttttt0......',
  '.....0tttttttttttttttttttt0.....',
  '.....0tttt00bbbbbbbb00tttt0.....',
  '.....0ttt0bbbbbbbbbbbb0ttt0.....',
  '.....0tt0bbbbbbbbbbbbbb0tt0.....',
  '.....0tt0bbbbbbbbbbbbbb0tt0.....',
  '.....0tt0bbb00bbbb00bbb0tt0.....',
  '.....0tt0bbb00bbbb00bbb0tt0.....',
  '.....0tt0bbbbbbbbbbbbbb0tt0.....',
  '.....0tt0bbbbbbbbbbbbbb0tt0.....',
  '......0t0bbb0bbbbbb0bbb0t0......',
  '......0t0bbbb000000bbbb0t0......',
  '......0t00bbbbbbbbbbbb00t0......',
  '.......0tt00bbbbbbbb00tt0.......',
  '........00tt00000000tt00........',
  '..........0bb0....0bb0..........',
  '.........044444mmmm4440.........',
  '........044444444444440.........',
  '.......04444444mmm44444440......',
  '......04444444444444444440......',
  '......04444cc44444444cc440......',
  '.....044444cc4444444cc44440.....',
  '.....04mmmm44444444mmmm44440....',
  '.....0444444444444444444440.....',
  '.....0444444444444444444440.....',
  '.....04mmmm4444444444mmmm440....',
  '.....0444444444444444444440.....',
  '.....0bbb000000bb000000bbb0.....',
  '.....0bb0....0bb0....0bb0.......',
  '.....0bb0....0bb0....0bb0.......',
  '.....0bb0....0bb0....0bb0.......',
  '.....0bb0....0bb0....0bb0.......',
  '.....0000....0000....0000.......',
  '................................',
];

// Matthew (daddy) — 32x40. Short brown hair, beard, navy shirt.
const SPRITE_MATTHEW = [
  '................................',
  '..........00000000..............',
  '........00BBBBBBBB00............',
  '.......0BBBBBBBBBBBB0...........',
  '......0BBBBBBBBBBBBBB0..........',
  '......0BBB00bbbbbb00BB0.........',
  '......0BB0bbbbbbbbbb0B0.........',
  '......0B0bbbbbbbbbbbb0..........',
  '......0B0bbb00bbbb00bb0.........',
  '......0B0bbb00bbbb00bb0.........',
  '......0B0bbbbbbbbbbbbb0.........',
  '......0B0bbbb0bbbb0bbb0.........',
  '......0BB0bbb000000bb0..........',
  '......0BBB0bbbbbbbbb0B0.........',
  '.......0BBB00bbbb00BB0..........',
  '........00BBBBBBBBBB00..........',
  '..........0bb0..0bb0............',
  '........0yyyyyyyyyyyy0..........',
  '.......0yyyyyyyyyyyyyy0.........',
  '......0yyyyyybbbbyyyyyy0........',
  '......0yyyyybbbbbbyyyyy0........',
  '.....0bb0yyyyyyyyyy0bb0.........',
  '.....0bb0yyyyyyyyyy0bb0.........',
  '.....0bb0yyyyyyyyyy0bb0.........',
  '.....0bb00yyyyyyyy00bb0.........',
  '.....0000.0yyyyyy0.0000.........',
  '..........0yyyyy0..............',
  '..........0yy0yy0..............',
  '..........0yy0yy0..............',
  '..........0kk0kk0..............',
  '..........0kk0kk0..............',
  '..........0kk0kk0..............',
  '..........0kk0kk0..............',
  '.........0kkk0kkk0.............',
  '.........0kkk0kkk0.............',
  '.........0000.0000.............',
  '................................',
  '................................',
  '................................',
  '................................',
];

// Audrey (mommy) — 32x40. Long brown hair, mauve dress.
const SPRITE_AUDREY = [
  '................................',
  '..........00000000..............',
  '........00aaaaaaaa00............',
  '.......0aaaaaaaaaaaa0...........',
  '......0aaaaaaaaaaaaaa0..........',
  '.....0aaaaaaaaaaaaaaaa0.........',
  '.....0aaa00bbbbbb00aaa0.........',
  '.....0aa0bbbbbbbbbb0aa0.........',
  '.....0aa0bbbbbbbbbbb0a0.........',
  '.....0a0bbb00bbbb00bb0a0........',
  '.....0a0bbb00bbbb00bb0a0........',
  '.....0a0bbbbbbbbbbbbb0a0........',
  '.....0a0bbbb0bbbb0bbb0a0........',
  '.....0aa0bb0000000bb0aa0........',
  '.....0aa0bbb0mm0bbbb0aa0........',
  '.....0aaa00bbbbbb00aaa0.........',
  '.....0aaaa00bbbb00aaaa0.........',
  '......0aaa0bb00bb0aaa0..........',
  '.......0aa0bb00bb0aa0...........',
  '........0zzzzzzzzzz0............',
  '.......0zzzzzzzzzzzz0...........',
  '......0zzzzzzAAzzzzzzz0.........',
  '.....0zzzzzzAAAAzzzzzzz0........',
  '....0bb0zzzzzzzzzzzz0bb0........',
  '....0bb0zzzzzzzzzzzz0bb0........',
  '....0bb0zzzzAAAAzzzz0bb0........',
  '....000zzzzzzzzzzzzzz000........',
  '......0zzzzzzzzzzzzzz0..........',
  '.....0zzzzzzzzzzzzzzzz0.........',
  '.....0zzzzzzzzzzzzzzzz0.........',
  '.....0AAAAAAAAAAAAAAAA0.........',
  '......0bb0........0bb0..........',
  '......0bb0........0bb0..........',
  '......0kk0........0kk0..........',
  '......0kk0........0kk0..........',
  '.....0kkk0........0kkk0.........',
  '.....0000..........0000.........',
  '................................',
  '................................',
  '................................',
];

// Hazy as a mermaid — 32x40. Blonde hair, shell top, teal fish tail.
const SPRITE_HAZY_MERMAID = [
  '................................',
  '............00000000............',
  '..........00tttttttt00..........',
  '.........0tttttttttttt0.........',
  '........0tttttttttttttt0........',
  '.......0tttttttttttttttt0.......',
  '......0tttttttttttttttttt0......',
  '.....0tttttttttttttttttttt0.....',
  '.....0tttt00bbbbbbbb00tttt0.....',
  '.....0ttt0bbbbbbbbbbbb0ttt0.....',
  '.....0tt0bbbbbbbbbbbbbb0tt0.....',
  '.....0tt0bbb00bbbb00bbb0tt0.....',
  '.....0tt0bbb00bbbb00bbb0tt0.....',
  '.....0tt0bbbbbbbbbbbbbb0tt0.....',
  '......0t0bbb0bbbbbb0bbb0t0......',
  '......0t0bbbb000000bbbb0t0......',
  '......0tt00bbbbbbbbbb00tt0......',
  '.......0ttt00bbbbbb00ttt0.......',
  '........00tt00000000tt00........',
  '..........0dd0....0dd0..........',
  '.........04dd444444dd40.........',
  '........0444d4ssss4d4440........',
  '........044d4ssssss4d440........',
  '........0444d4ssss4d4440........',
  '.........044444dd444440.........',
  '..........0vvvvvvvvvv0..........',
  '.........0vvvvvvvvvvvv0.........',
  '........0vvvvwwwwwwvvvvv0.......',
  '........0vvvvvvvvvvvvvv0........',
  '.........0vvvvwwwwvvvv0.........',
  '..........0vvvvvvvvvv0..........',
  '...........0vvvwwvvv0...........',
  '............0vvvvvv0............',
  '.............0vvvv0.............',
  '............0wvvvvw0............',
  '...........0vw0..0wv0...........',
  '..........0vvw0..0wvv0..........',
  '.........0wwww0..0wwww0.........',
  '.........00000....00000.........',
  '................................',
];

// Magical comb — 20x16. Gold comb with a glowing aqua jewel.
const SPRITE_COMB = [
  '....................',
  '......0000000.......',
  '....006666660......',
  '...066xx66xx660.....',
  '..066xxxxxxxx660....',
  '..06xxxxxxxxxx60....',
  '..066qqqqqqqq660....',
  '..0666666666660.....',
  '..06qqqqqqqqq60.....',
  '..06q0q0q0q0q60.....',
  '..06q0q0q0q0q60.....',
  '..06q0q0q0q0q60.....',
  '..06q0q0q0q0q60.....',
  '..00q00q00q00q0.....',
  '...0..0..0..0.......',
  '....................',
];

// Pickles the dog — 28x20. Floppy ears, cream body, tan ear+spot, smiling.
const SPRITE_PICKLES = [
  '............................',
  '...0000.............0000....',
  '..0aaaa00.........00aaaa0...',
  '.0aaaaaaa0.......0aaaaaaa0..',
  '0aaaaaaaaa0000000aaaaaaaaa00',
  '0aaaaaaa00333333330000aaaaa0',
  '0aaaaaa033333333333330aaaaa0',
  '.0aaaa033333aaaa3333303330a0',
  '..00aa033333aaaaaa3333033330',
  '....03333aaaaaaaa33333333330',
  '....03333333333333333333330.',
  '....03333003333003333333330.',
  '....03333003333003333333330.',
  '....03333333333333333333330.',
  '....03333033333303333333330.',
  '....03333303333033333333330.',
  '....03333330000333333333330.',
  '....03330.0330.0330.033330..',
  '....0330..0330.0330..03330..',
  '....0000..0000.0000..0000...',
];

// Pickles unicorn form — gold horn, lavender mane, sparkles
const SPRITE_PICKLES_UNICORN = [
  '............06600...........',
  '...........066qq60..........',
  '...........066qq60..........',
  '...0000....0066600...0000...',
  '..0aaaa0...006660...0aaaa0..',
  '.0aaa9990...0660...0999aaa0.',
  '0aaaa9999900000000999aaaaa00',
  '0aaa999999999933330099999aa0',
  '0aaaa99990033333333330099aa0',
  '.00aa9990033333aaaa3333009a.',
  '....03333333aaaaaa3333333330',
  '....03333333333333333333333.',
  '....033330033330033333cc330.',
  '....033330033330033333cc330.',
  '....03333333333333333333330.',
  '....03333000333000333333330.',
  '....03333303333033333333330.',
  '....03333330000333333333330.',
  '....0aa0..0a0..0a0..0a0.0a0.',
  '....0000..000..000..000.000.',
];

// Tiara — 20x10. Single center peak with side curls, smaller than crown.
const SPRITE_TIARA = [
  '....................',
  '.........006........',
  '........066660......',
  '........0666f0......',
  '.....006066660600...',
  '...006666666666660..',
  '..06666f66666f66660.',
  '..06666666666666660.',
  '..00000000000000000.',
  '....................',
];

// Heart — 12x12. Two clear lobes, pointy bottom.
const SPRITE_HEART = [
  '............',
  '..00....00..',
  '.0gg00.0gg0.',
  '0sgggg0gggg0',
  '0sggggggggg0',
  '0gggggggggg0',
  '0gggggggggg0',
  '.0gggggggg0.',
  '..0gggggg0..',
  '...0gggg0...',
  '....0gg0....',
  '.....00.....',
];

// Star — 13x13, 5-pointed star
const SPRITE_STAR = [
  '.............',
  '......0......',
  '.....060.....',
  '.....060.....',
  '00...060...00',
  '060006660060.',
  '0666666666660',
  '.06666666660.',
  '..066666660..',
  '..066606660..',
  '.0660...0660.',
  '0000.....0000',
  '.............',
];

// Sparkle — 7x7, four-pointed
const SPRITE_SPARKLE = [
  '...0...',
  '..060..',
  '..060..',
  '0066600',
  '..060..',
  '..060..',
  '...0...',
];

// Castle — 32x28. Three towers with crenellations + central archway/gate.
const SPRITE_CASTLE = [
  '................................',
  '...0000......000000......0000...',
  '..0qqqq0....0qqqqqq0....0qqqq0..',
  '..0qqqq0....0qqqqqq0....0qqqq0..',
  '..0q00q0....0q0qq0q0....0q00q0..',
  '..00000000000000000000000000000.',
  '..06666660006666666006666666660.',
  '..06qrrq60006qrrrrq606qrrrrq660.',
  '..06qrrq60006qrrrrq606qrrrrq660.',
  '..06666660006666666006666666660.',
  '..00000000000000000000000000000.',
  '..06666666666666666666666666660.',
  '..06666666666666666666666666660.',
  '..06666666660066666660066666660.',
  '..06666fff6606666666606666fff60.',
  '..06666f6f660666fff66066f6f6660.',
  '..06666fff660666f6f66066fff6660.',
  '..06666666660666fff660666666660.',
  '..06666666660066qrrq60066666660.',
  '..06666666660006qrrq60006666660.',
  '..06666666660006qrrq60006666660.',
  '..06666666660006qrrq60006666660.',
  '..06666666660006qrrq60006666660.',
  '..06666666660006qrrq60006666660.',
  '..06666666660006qrrq60006666660.',
  '..06666666660006qrrq60006666660.',
  '..00000000000000000000000000000.',
  '................................',
];

// Cloud — 16x7
const SPRITE_CLOUD = [
  '....0000........',
  '..00cccc00......',
  '.0cccccccc00....',
  '0ccccccccccc0...',
  '0cccccccccccc0..',
  '0ccccccccccccc0.',
  '.000000000000000',
];

// Tree — 16x20. Round leafy crown on brown trunk.
const SPRITE_TREE = [
  '................',
  '......0000......',
  '....00eeee00....',
  '...0eeeeeeee0...',
  '..0eeeeeeeeee0..',
  '.0eeee7777eeee0.',
  '.0eee777777eee0.',
  '0eee7777777eeee0',
  '0eeeeeeeeeeeeee0',
  '0eeeeeeeeeeeeee0',
  '0eeeeee77eeeeee0',
  '.0eeeeeeeeeeee0.',
  '.0eeeeeeeeeeee0.',
  '..0eeeeeeeeee0..',
  '...0eeeeeeee0...',
  '....00ll00......',
  '.....0ll0.......',
  '.....0ll0.......',
  '.....0ll0.......',
  '.....0000.......',
];

// Crown — 20x12. 5 pointy peaks each with a jewel, gold band.
const SPRITE_CROWN = [
  '....................',
  '..0...0...0...0...0.',
  '.060.060.060.060.060',
  '0f60g660f660g660f660',
  '06600666066606660660',
  '06666666666666666660',
  '06f66g66f66g66f66g60',
  '06666666666666666660',
  '06qqqqqqqqqqqqqqqq60',
  '06qqqqqqqqqqqqqqqq60',
  '06666666666666666660',
  '00000000000000000000',
];

// Background palette helpers
function clearCanvas(ctx, color = '#C9E7FF') {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

function drawScene(ctx, scene) {
  clearCanvas(ctx, scene.bg || '#C9E7FF');
  // ground
  if (scene.ground) {
    ctx.fillStyle = scene.ground;
    ctx.fillRect(0, ctx.canvas.height - 60, ctx.canvas.width, 60);
  }
  // clouds
  if (scene.clouds) {
    for (const c of scene.clouds) {
      drawSprite(ctx, SPRITE_CLOUD, c.x, c.y, c.s || 3);
    }
  }
  // trees
  if (scene.trees) {
    for (const t of scene.trees) {
      drawSprite(ctx, SPRITE_TREE, t.x, t.y, t.s || 4);
    }
  }
  // castle
  if (scene.castle) {
    drawSprite(ctx, SPRITE_CASTLE, scene.castle.x, scene.castle.y, scene.castle.s || 5);
  }
  // characters
  const t = performance.now() / 200;
  const bob = Math.sin(t) > 0 ? 0 : -4;
  if (scene.matthew) {
    drawSprite(ctx, SPRITE_MATTHEW, scene.matthew.x, scene.matthew.y + bob, scene.matthew.s || 4);
  }
  if (scene.audrey) {
    drawSprite(ctx, SPRITE_AUDREY, scene.audrey.x, scene.audrey.y - bob, scene.audrey.s || 4);
  }
  if (scene.hazy) {
    const hazySprite = scene.hazy.mermaid ? SPRITE_HAZY_MERMAID : SPRITE_HAZY;
    drawSprite(ctx, hazySprite, scene.hazy.x, scene.hazy.y + bob, scene.hazy.s || 5);
    if (scene.hazy.crown) {
      drawSprite(ctx, SPRITE_CROWN, scene.hazy.x + 30, scene.hazy.y + bob - 30, scene.hazy.s || 5);
    }
  }
  if (scene.pickles) {
    const sprite = scene.pickles.unicorn ? SPRITE_PICKLES_UNICORN : SPRITE_PICKLES;
    drawSprite(ctx, sprite, scene.pickles.x, scene.pickles.y - bob, scene.pickles.s || 5);
  }
  if (scene.comb) {
    drawSprite(ctx, SPRITE_COMB, scene.comb.x, scene.comb.y + bob, scene.comb.s || 4);
  }
  // sparkles
  if (scene.sparkles) {
    for (const s of scene.sparkles) {
      const tw = (Math.sin(performance.now() / 150 + s.x) + 1) * 0.5;
      if (tw > 0.3) drawSprite(ctx, SPRITE_SPARKLE, s.x, s.y, s.s || 4);
    }
  }
}

window.SPRITES = {
  PAL, drawSprite, drawScene, clearCanvas,
  SPRITE_CLAUDE, SPRITE_HAZY, SPRITE_PICKLES, SPRITE_PICKLES_UNICORN,
  SPRITE_TIARA, SPRITE_HEART, SPRITE_STAR, SPRITE_SPARKLE,
  SPRITE_CASTLE, SPRITE_CLOUD, SPRITE_TREE, SPRITE_CROWN,
  SPRITE_MATTHEW, SPRITE_AUDREY, SPRITE_HAZY_MERMAID, SPRITE_COMB,
};
