// Curated word library for a 5-year-old. ~500 words.
// Sources: Dolch sight words (pre-K, K, 1st), common nouns by category, simple verbs.

const PROPER_NOUNS = new Set([
  'hazy', 'daisy', 'hazel', 'pickles', 'mommy', 'mama', 'mom', 'daddy', 'dada', 'dad',
  'matthew', 'audrey'
]);

// Tier 1 — simplest sight words & 2-3 letter words
const TIER_1 = [
  'a', 'i', 'is', 'it', 'in', 'on', 'of', 'to', 'go', 'no', 'so', 'we', 'me', 'my', 'be', 'at', 'an', 'as', 'am', 'or', 'up', 'us', 'do', 'he', 'if',
  'and', 'are', 'can', 'cat', 'dog', 'see', 'the', 'you', 'big', 'red', 'yes', 'fun', 'run', 'sun', 'top', 'hop', 'hat', 'bat', 'mat', 'sat', 'pat', 'rat',
  'bed', 'pen', 'ten', 'hen', 'bug', 'hug', 'mug', 'pig', 'wig', 'bag', 'tag', 'leg', 'log', 'fog', 'cup', 'pup', 'lip', 'tip', 'pop', 'mop', 'jet',
  'box', 'fox', 'pot', 'dot', 'got', 'hot', 'not', 'cot', 'man', 'pan', 'fan', 'van', 'tan', 'ran', 'win', 'pin', 'fin', 'bin', 'tin', 'din',
  'her', 'him', 'his', 'all', 'but', 'for', 'had', 'has', 'how', 'now', 'one', 'out', 'too', 'two', 'was', 'who', 'why', 'yet', 'let', 'get', 'wet', 'pet',
  'eat', 'ate', 'oat', 'old', 'odd', 'add', 'egg', 'end', 'elf', 'ear', 'eye', 'arm', 'ant', 'art', 'ask', 'own', 'oh', 'hi',
];

// Tier 2 — common nouns/verbs/adjectives
const TIER_2 = [
  // animals
  'bear', 'bird', 'duck', 'fish', 'frog', 'goat', 'lion', 'mole', 'mouse', 'puppy', 'kitty', 'cow', 'pig', 'hen', 'owl', 'bee', 'ant', 'bug', 'fox', 'wolf',
  'bunny', 'horse', 'sheep', 'snake', 'tiger', 'whale', 'zebra', 'turtle', 'monkey', 'panda', 'koala', 'shark', 'crab', 'duck', 'chick',
  // family & people
  'baby', 'boy', 'girl', 'kid', 'sister', 'brother', 'family', 'friend', 'people', 'kids', 'aunt', 'uncle',
  // food
  'apple', 'banana', 'bread', 'cake', 'candy', 'cheese', 'cookie', 'corn', 'egg', 'eggs', 'food', 'grape', 'honey', 'jam', 'juice', 'lemon', 'milk',
  'pizza', 'rice', 'soup', 'sugar', 'water', 'yum', 'pear', 'plum', 'peach', 'berry', 'melon', 'salad', 'snack', 'donut', 'pasta', 'taco',
  // colors
  'red', 'blue', 'green', 'yellow', 'pink', 'white', 'black', 'brown', 'gold', 'gray', 'purple', 'orange',
  // body
  'arm', 'ear', 'eye', 'face', 'foot', 'feet', 'hair', 'hand', 'head', 'leg', 'lip', 'lips', 'nose', 'toe', 'toes', 'tooth', 'teeth', 'knee', 'finger',
  // clothes
  'cap', 'coat', 'dress', 'hat', 'shirt', 'shoe', 'shoes', 'sock', 'socks', 'pants', 'glove', 'boots', 'scarf',
  // home
  'bed', 'book', 'box', 'chair', 'cup', 'door', 'floor', 'house', 'home', 'room', 'table', 'toy', 'toys', 'wall', 'window', 'pillow', 'lamp', 'rug', 'mat',
  // outside / nature
  'sun', 'moon', 'star', 'stars', 'sky', 'cloud', 'rain', 'snow', 'wind', 'tree', 'leaf', 'flower', 'rose', 'grass', 'rock', 'sand', 'beach', 'sea', 'ocean',
  'lake', 'pond', 'river', 'park', 'garden', 'farm', 'hill', 'forest', 'meadow', 'rainbow', 'sunny', 'cloudy', 'stormy',
  // verbs
  'jump', 'play', 'sing', 'walk', 'run', 'sit', 'stop', 'go', 'come', 'eat', 'drink', 'sleep', 'wake', 'look', 'see', 'find', 'love', 'like', 'hug', 'kiss',
  'help', 'read', 'write', 'draw', 'make', 'take', 'give', 'open', 'close', 'wash', 'cook', 'clean', 'dance', 'climb', 'swim', 'fly', 'ride', 'skip', 'laugh',
  'smile', 'cry', 'share', 'wave', 'say', 'said', 'does', 'did', 'will', 'went', 'have', 'show', 'tell', 'ask',
  // adjectives
  'big', 'small', 'tiny', 'huge', 'happy', 'sad', 'good', 'bad', 'nice', 'kind', 'silly', 'sweet', 'soft', 'warm', 'cold', 'hot', 'wet', 'dry', 'new', 'old',
  'fast', 'slow', 'loud', 'quiet', 'pretty', 'cute', 'fluffy', 'shiny', 'sparkly', 'magic', 'fancy', 'brave', 'smart', 'funny',
  // numbers
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  // time
  'day', 'night', 'morning', 'today', 'time', 'soon', 'now',
];

// Tier 3 — longer / fancier words (lots of payoff for typing them)
const TIER_3 = [
  'beautiful', 'wonderful', 'fantastic', 'magical', 'sparkling', 'shimmering', 'amazing', 'enormous', 'gigantic', 'twinkling',
  'butterfly', 'dragonfly', 'caterpillar', 'elephant', 'octopus', 'dinosaur', 'unicorn', 'dragon', 'fairy', 'mermaid', 'wizard',
  'princess', 'prince', 'queen', 'king', 'castle', 'kingdom', 'crown', 'tiara', 'jewel', 'treasure', 'palace', 'royal',
  'flower', 'garden', 'rainbow', 'sunshine', 'moonlight', 'starlight', 'mountain', 'adventure', 'imagine', 'pretend',
  'birthday', 'present', 'surprise', 'family', 'together', 'forever', 'always', 'special', 'favorite',
  'delicious', 'colorful', 'rainbowy', 'glittery', 'cuddly', 'snuggly', 'giggle', 'cuddle', 'whisper', 'tickle',
  'galaxy', 'planet', 'rocket', 'astronaut', 'telescope', 'volcano', 'island', 'jungle', 'ocean', 'waterfall',
  'pancake', 'cupcake', 'strawberry', 'blueberry', 'raspberry', 'watermelon', 'cinnamon', 'chocolate', 'vanilla',
];

// Build the lookup: word -> {tier, isProperNoun}
const WORD_LIB = new Map();
for (const w of TIER_1) WORD_LIB.set(w, { tier: 1, isProperNoun: false });
for (const w of TIER_2) WORD_LIB.set(w, { tier: 2, isProperNoun: false });
for (const w of TIER_3) WORD_LIB.set(w, { tier: 3, isProperNoun: false });
for (const w of PROPER_NOUNS) WORD_LIB.set(w, { tier: 4, isProperNoun: true });

function lookupWord(raw) {
  const w = raw.toLowerCase().trim();
  if (!w) return null;
  return WORD_LIB.get(w) || null;
}

window.WORDS = { WORD_LIB, lookupWord, PROPER_NOUNS };
