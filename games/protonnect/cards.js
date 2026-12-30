// The decks to choose from, and how a card is drawn.
//
// A card's picture has the blank half on the left and the symbol half on the
// right. "edges" are the compass directions in which connections leave the
// symbol half in that position (N is up). Ids are unique across all decks.

// The 32 cards of assets/prototypes/Cards_proto_v1.jpeg.
const ORIGINAL_CARDS = [
  { id: "paper-blue-1", symbol: "paper", color: "blue", edges: ["N", "E", "SW"] },
  { id: "paper-orange-1", symbol: "paper", color: "orange", edges: ["NE", "E", "S"] },
  { id: "paper-orange-2", symbol: "paper", color: "orange", edges: ["NW", "E", "S"] },
  { id: "paper-green-1", symbol: "paper", color: "green", edges: ["W", "NE", "SE"] },
  { id: "paper-green-2", symbol: "paper", color: "green", edges: ["NW", "E", "S"] },
  { id: "paper-green-3", symbol: "paper", color: "green", edges: ["NE", "E", "S"] },
  { id: "paper-pink-1", symbol: "paper", color: "pink", edges: ["N", "E", "SW"] },
  { id: "paper-pink-2", symbol: "paper", color: "pink", edges: ["NE", "E", "S"] },
  { id: "paper-pink-3", symbol: "paper", color: "pink", edges: ["W", "NE", "SE"] },
  { id: "paper-pink-4", symbol: "paper", color: "pink", edges: ["NE", "E", "S"] },
  { id: "scissors-blue-1", symbol: "scissors", color: "blue", edges: ["N", "E", "SW"] },
  { id: "scissors-blue-2", symbol: "scissors", color: "blue", edges: ["W", "NE", "SE"] },
  { id: "scissors-blue-3", symbol: "scissors", color: "blue", edges: ["NW", "E", "S"] },
  { id: "scissors-orange-1", symbol: "scissors", color: "orange", edges: ["N", "E", "SW"] },
  { id: "scissors-orange-2", symbol: "scissors", color: "orange", edges: ["N", "E", "SW"] },
  { id: "scissors-orange-3", symbol: "scissors", color: "orange", edges: ["NW", "E", "S"] },
  { id: "scissors-green-1", symbol: "scissors", color: "green", edges: ["NW", "E", "S"] },
  { id: "scissors-green-2", symbol: "scissors", color: "green", edges: ["N", "E", "SW"] },
  { id: "scissors-green-3", symbol: "scissors", color: "green", edges: ["NE", "E", "S"] },
  { id: "scissors-pink-1", symbol: "scissors", color: "pink", edges: ["W", "NE", "SE"] },
  { id: "scissors-pink-2", symbol: "scissors", color: "pink", edges: ["NW", "E", "S"] },
  { id: "scissors-pink-3", symbol: "scissors", color: "pink", edges: ["NW", "E", "S"] },
  { id: "rock-blue-1", symbol: "rock", color: "blue", edges: ["W", "NE", "SE"] },
  { id: "rock-blue-2", symbol: "rock", color: "blue", edges: ["NE", "E", "S"] },
  { id: "rock-blue-3", symbol: "rock", color: "blue", edges: ["NE", "E", "S"] },
  { id: "rock-blue-4", symbol: "rock", color: "blue", edges: ["NW", "E", "S"] },
  { id: "rock-orange-1", symbol: "rock", color: "orange", edges: ["W", "NE", "SE"] },
  { id: "rock-orange-2", symbol: "rock", color: "orange", edges: ["W", "NE", "SE"] },
  { id: "rock-orange-3", symbol: "rock", color: "orange", edges: ["NE", "E", "S"] },
  { id: "rock-green-1", symbol: "rock", color: "green", edges: ["N", "E", "SW"] },
  { id: "rock-green-2", symbol: "rock", color: "green", edges: ["W", "NE", "SE"] },
  { id: "rock-pink-1", symbol: "rock", color: "pink", edges: ["N", "E", "SW"] },
];

// The long deck: 18 connection patterns of four lines, the same in every color.
// No two are the same after turning the card. Of the 20 possible ones, the two
// missing here look the same after every quarter turn (+ and x).
const LONG_PATTERNS = {
  a: ["N", "E", "SE", "S"],
  b: ["N", "E", "SW", "W"],
  c: ["N", "S", "SW", "W"],
  d: ["E", "S", "W", "NW"],
  e: ["N", "NE", "E", "SE"],
  f: ["NE", "E", "SE", "S"],
  g: ["NE", "E", "S", "SW"],
  h: ["N", "NE", "SE", "W"],
  i: ["NE", "S", "SW", "W"],
  j: ["N", "SE", "S", "NW"],
  k: ["N", "E", "SW", "NW"],
  l: ["N", "S", "SW", "NW"],
  m: ["E", "SE", "W", "NW"],
  n: ["E", "SW", "W", "NW"],
  o: ["NE", "SE", "S", "SW"],
  p: ["N", "NE", "SE", "NW"],
  q: ["NE", "E", "SW", "NW"],
  r: ["NE", "SE", "W", "NW"],
};

// The symbol on each pattern, in the order above: rock, paper or scissors.
// Each color has six of each, and each pattern has all three across the colors.
const LONG_SYMBOLS = {
  blue: "SSPPPSRRRRRSRPPPSS",
  orange: "PPRRRPSSSSSPSRRRPP",
  green: "RRSSSRPPPPPRPSSSRR",
  pink: "RSPSSRPPRPRSPRSRPS",
};

const SYMBOL_LETTERS = { R: "rock", P: "paper", S: "scissors" };

const LONG_CARDS = Object.entries(LONG_SYMBOLS).flatMap(([color, letters]) =>
  Object.entries(LONG_PATTERNS).map(([pattern, edges], i) => (
    { id: "long-" + color + "-" + pattern, symbol: SYMBOL_LETTERS[letters[i]], color, edges })));

const DECKS = {
  original: { name: "Original deck", cards: ORIGINAL_CARDS },
  long: { name: "Long deck", cards: LONG_CARDS },
};

const CARDS_BY_ID = Object.fromEntries(Object.values(DECKS).flatMap((deck) => deck.cards).map((card) => [card.id, card]));

// ---------- Pictures ----------

const COLOR_CODES = { blue: "#1f5f9e", orange: "#f0a030", green: "#2a8a5f", pink: "#e77aa6" };
// Where a line leaves the picture, by direction.
const LINE_ENDS = { N: "150 0", NE: "200 0", E: "200 50", SE: "200 100", S: "150 100", SW: "100 100", W: "100 50", NW: "100 0" };
const SYMBOL_DRAWINGS = {
  rock: '<path d="M138 57l2-11 7-7 10 2 6 9-2 10-9 3-9-1z M147 39l2 9-9 4 M149 48l8 3 4 9"/>',
  paper: '<path d="M141 37h12l7 7v19h-19z M153 37v7h7"/>',
  scissors: '<path d="M143 58L159 37 M157 58L141 37"/><circle cx="140.5" cy="61.5" r="4.2"/><circle cx="159.5" cy="61.5" r="4.2"/>',
};

function cardSvg({ symbol, color, edges }) {
  const code = COLOR_CODES[color];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="200" height="100">
  <rect width="200" height="100" fill="#fff"/>
  <path d="${edges.map((edge) => "M150 50L" + LINE_ENDS[edge]).join(" ")}" stroke="${code}" stroke-width="8" fill="none"/>
  <circle cx="150" cy="50" r="26" fill="#fff" stroke="${code}" stroke-width="7"/>
  <g fill="none" stroke="#222" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${SYMBOL_DRAWINGS[symbol]}</g>
  <path d="M100 0V100" stroke="#999" stroke-width="1"/>
  <rect x="0.5" y="0.5" width="199" height="99" fill="none" stroke="#777" stroke-width="1"/>
</svg>
`;
}
