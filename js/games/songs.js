// Public-domain nursery-rhyme songs for the Dance game, plus a
// choreography track for each (a timed sequence of dance moves).
//
// Everything here is generated with the WebAudio synth — no audio files,
// no copyright concerns (these melodies are all public domain).
//
// A song is:
//   { title, bpm, notes: [{ n: 'C4', beats: 1 }, ...], moves: [{ move, atBeat }] }
// - notes play the melody; each note's length is `beats` * (60/bpm) seconds.
// - moves is the choreography: at cumulative beat `atBeat`, the dancer
//   should be pointing in `move` direction. Moves are spaced on strong
//   beats so a toddler has time to react.
//
// move ∈ 'up' | 'down' | 'left' | 'right' | 'shake'

window.SONGS = (() => {
  // Note name -> frequency (Hz). Two octaves is plenty for nursery tunes.
  const FREQ = {
    'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23, 'G4': 392.00,
    'A4': 440.00, 'B4': 493.88,
    'C5': 523.25, 'D5': 587.33, 'E5': 659.25, 'F5': 698.46, 'G5': 783.99,
    'A5': 880.00, 'B5': 987.77, 'C6': 1046.50,
    'REST': 0,
  };

  // ---- Itsy Bitsy Spider ----
  // Classic version in C. Each lyric-ish phrase gets a dance move.
  const ITSY = {
    title: 'Itsy Bitsy Spider',
    bpm: 120,
    notes: [
      { n: 'G4', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'C5', beats: 1 }, // The it-sy bit-sy
      { n: 'D5', beats: 1 }, { n: 'E5', beats: 1 }, { n: 'E5', beats: 2 },                          // spi-der
      { n: 'E5', beats: 1 }, { n: 'D5', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'D5', beats: 1 },    // climbed up the
      { n: 'E5', beats: 1 }, { n: 'C5', beats: 2 },                                                  // wa-ter spout
      { n: 'C5', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'D5', beats: 1 }, { n: 'E5', beats: 1 },    // Down came the
      { n: 'C5', beats: 1 }, { n: 'G4', beats: 2 },                                                  // rain
      { n: 'G4', beats: 1 }, { n: 'G4', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'C5', beats: 1 },    // washed the spi-der
      { n: 'C5', beats: 1 }, { n: 'D5', beats: 1 }, { n: 'E5', beats: 2 },                           // out
    ],
    // Spider climbs UP, rain comes DOWN, sun comes out (UP), etc.
    moves: [
      { move: 'up', atBeat: 0 },     // itsy bitsy spider (climbing)
      { move: 'up', atBeat: 6 },     // climbed up the spout
      { move: 'down', atBeat: 12 },  // down came the rain
      { move: 'shake', atBeat: 17 }, // washed the spider out
      { move: 'left', atBeat: 20 },  // out
    ],
  };

  // ---- Twinkle Twinkle Little Star ----
  const TWINKLE = {
    title: 'Twinkle Twinkle',
    bpm: 110,
    notes: [
      { n: 'C4', beats: 1 }, { n: 'C4', beats: 1 }, { n: 'G4', beats: 1 }, { n: 'G4', beats: 1 }, // Twin-kle twin-kle
      { n: 'A4', beats: 1 }, { n: 'A4', beats: 1 }, { n: 'G4', beats: 2 },                          // lit-tle star
      { n: 'F4', beats: 1 }, { n: 'F4', beats: 1 }, { n: 'E4', beats: 1 }, { n: 'E4', beats: 1 },   // how I won-der
      { n: 'D4', beats: 1 }, { n: 'D4', beats: 1 }, { n: 'C4', beats: 2 },                           // what you are
      { n: 'G4', beats: 1 }, { n: 'G4', beats: 1 }, { n: 'F4', beats: 1 }, { n: 'F4', beats: 1 },   // up a-bove the
      { n: 'E4', beats: 1 }, { n: 'E4', beats: 1 }, { n: 'D4', beats: 2 },                           // world so high
      { n: 'G4', beats: 1 }, { n: 'G4', beats: 1 }, { n: 'F4', beats: 1 }, { n: 'F4', beats: 1 },   // like a dia-mond
      { n: 'E4', beats: 1 }, { n: 'E4', beats: 1 }, { n: 'D4', beats: 2 },                           // in the sky
    ],
    moves: [
      { move: 'up', atBeat: 0 },      // twinkle (reach up like a star)
      { move: 'right', atBeat: 6 },   // little star
      { move: 'left', atBeat: 10 },   // how I wonder
      { move: 'up', atBeat: 16 },     // up above the world
      { move: 'shake', atBeat: 22 },  // like a diamond
      { move: 'down', atBeat: 26 },   // in the sky
    ],
  };

  // ---- Mary Had a Little Lamb ----
  const MARY = {
    title: 'Mary Had a Lamb',
    bpm: 120,
    notes: [
      { n: 'E5', beats: 1 }, { n: 'D5', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'D5', beats: 1 }, // Ma-ry had a
      { n: 'E5', beats: 1 }, { n: 'E5', beats: 1 }, { n: 'E5', beats: 2 },                          // lit-tle lamb
      { n: 'D5', beats: 1 }, { n: 'D5', beats: 1 }, { n: 'D5', beats: 2 },                           // lit-tle lamb
      { n: 'E5', beats: 1 }, { n: 'G5', beats: 1 }, { n: 'G5', beats: 2 },                           // lit-tle lamb
      { n: 'E5', beats: 1 }, { n: 'D5', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'D5', beats: 1 },   // Ma-ry had a
      { n: 'E5', beats: 1 }, { n: 'E5', beats: 1 }, { n: 'E5', beats: 1 }, { n: 'E5', beats: 1 },   // lit-tle lamb its
      { n: 'D5', beats: 1 }, { n: 'D5', beats: 1 }, { n: 'E5', beats: 1 }, { n: 'D5', beats: 1 },   // fleece was white as
      { n: 'C5', beats: 4 },                                                                          // snow
    ],
    moves: [
      { move: 'left', atBeat: 0 },
      { move: 'right', atBeat: 4 },
      { move: 'down', atBeat: 8 },
      { move: 'up', atBeat: 12 },
      { move: 'shake', atBeat: 16 },
      { move: 'down', atBeat: 24 },
    ],
  };

  // ---- The Wheels on the Bus ----
  const WHEELS = {
    title: 'Wheels on the Bus',
    bpm: 130,
    notes: [
      { n: 'C4', beats: 1 }, { n: 'F4', beats: 1 }, { n: 'F4', beats: 1 }, { n: 'F4', beats: 1 }, // The wheels on the
      { n: 'A4', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'A4', beats: 1 }, { n: 'F4', beats: 1 },  // bus go round and
      { n: 'G4', beats: 3 }, { n: 'REST', beats: 1 },                                               // round
      { n: 'G4', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'B4', beats: 1 },   // round and round
      { n: 'A4', beats: 1 }, { n: 'B4', beats: 1 }, { n: 'C5', beats: 2 },                          // round and round
      { n: 'C4', beats: 1 }, { n: 'F4', beats: 1 }, { n: 'F4', beats: 1 }, { n: 'F4', beats: 1 },   // the wheels on the
      { n: 'A4', beats: 1 }, { n: 'C5', beats: 1 }, { n: 'A4', beats: 1 }, { n: 'F4', beats: 1 },   // bus go round and
      { n: 'G4', beats: 1 }, { n: 'C4', beats: 1 }, { n: 'F4', beats: 2 },                          // round, all through the town
    ],
    moves: [
      { move: 'shake', atBeat: 0 },   // wheels go round (spin/shake)
      { move: 'shake', atBeat: 8 },   // round and round
      { move: 'left', atBeat: 12 },
      { move: 'right', atBeat: 16 },
      { move: 'shake', atBeat: 20 },  // all through the town
      { move: 'up', atBeat: 24 },
    ],
  };

  const ALL = [ITSY, TWINKLE, MARY, WHEELS];

  // Compute, for each song, the absolute start time (seconds) of every
  // note and the wall-clock time of each move, given its bpm. Returns an
  // augmented copy so the player can schedule against performance.now().
  function prepare(song) {
    const secPerBeat = 60 / song.bpm;
    let t = 0;
    const timedNotes = song.notes.map((note) => {
      const start = t;
      const dur = note.beats * secPerBeat;
      t += dur;
      return { freq: FREQ[note.n] != null ? FREQ[note.n] : 0, start, dur };
    });
    const totalSec = t;
    const timedMoves = song.moves.map((m) => ({
      move: m.move,
      at: m.atBeat * secPerBeat,
    }));
    return {
      title: song.title,
      bpm: song.bpm,
      secPerBeat,
      notes: timedNotes,
      moves: timedMoves,
      totalSec,
    };
  }

  return { ALL, prepare, FREQ };
})();
