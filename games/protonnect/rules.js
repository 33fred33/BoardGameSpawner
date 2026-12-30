// Rules only: no drawing or networking in this file.
//
// The board is a grid. A placed card is { card, x, y, rot }: its symbol half is
// in cell (x, y) and its blank half is in the next cell over. rot counts
// clockwise quarter turns, so the blank half is on the left (rot 0), top (1),
// right (2) or bottom (3). x grows to the right and y grows downwards.
//
// The symbol half of a new card covers either a blank half or a symbol that it
// beats. The blank half always goes on an empty cell.

const HAND_SIZE = 3;
const BLANK_OFFSETS = [[-1, 0], [0, -1], [1, 0], [0, 1]];
// Compass directions in clockwise order, as [dx, dy] steps.
const DIRECTIONS = { N: [0, -1], NE: [1, -1], E: [1, 0], SE: [1, 1], S: [0, 1], SW: [-1, 1], W: [-1, 0], NW: [-1, -1] };
const BEATS = { scissors: "paper", paper: "rock", rock: "scissors" };

const rules = {
  players: 2,
  variants: { label: "Deck", options: Object.entries(DECKS).map(([id, { name, cards }]) => ({ id, name: name + " (" + cards.length + " cards)" })) },

  setup(deckId = "original") {
    const deck = shuffle(DECKS[deckId].cards.map((c) => c.id));
    // Two upright cards side by side, blank halves at the bottom.
    const placed = [
      { card: deck.pop(), x: 0, y: 0, rot: 3 },
      { card: deck.pop(), x: 1, y: 0, rot: 3 },
    ];
    const hands = Array.from({ length: rules.players }, () => deck.splice(-HAND_SIZE));
    return { deckId, deck, hands, placed, turn: 0, skipped: false, over: false, scores: hands.map(() => 0), last: null };
  },

  // A move is { card, x, y, rot }, like a placed card.
  move(state, player, move) {
    if (state.over) throw new Error("The game is over.");
    if (player !== state.turn) throw new Error("It's not your turn.");
    const { card, x, y, rot } = move || {};
    if (!state.hands[player].includes(card)) throw new Error("That card is not in your hand.");
    if (!legalRotations(state.placed, card, x, y).includes(rot)) throw new Error("You can't place the card there.");

    const deck = state.deck.slice();
    const hands = state.hands.map((hand) => hand.slice());
    hands[player] = hands[player].filter((id) => id !== card);
    if (deck.length) hands[player].push(deck.pop());

    const placed = [...state.placed, { card, x, y, rot }];
    const points = connections(placed).cards.length;
    const scores = state.scores.map((score, p) => (p === player ? score + points : score));

    // The turn passes to the next player who can move, which may be the same
    // player again. If nobody can move, the game is over.
    const order = hands.map((_, i) => (player + 1 + i) % rules.players);
    const next = order.find((p) => hands[p].some((id) => legalTargets(placed, id).length > 0));
    const over = next === undefined;
    return { deckId: state.deckId, deck, hands, placed, turn: over ? order[0] : next, skipped: !over && next !== order[0], over, scores, last: { player, points } };
  },

  // Players see their own hand, but only how many cards the others and the
  // deck have.
  view(state, player) {
    return {
      deckId: state.deckId,
      hand: state.hands[player],
      handCounts: state.hands.map((hand) => hand.length),
      deckCount: state.deck.length,
      placed: state.placed,
      turn: state.turn,
      skipped: state.skipped,
      over: state.over,
      scores: state.scores,
      last: state.last, // who played the last card and what it scored
    };
  },
};

// What is visible in each used cell: a Map from "x,y" to "blank",
// "rock", "paper" or "scissors".
function visibleCells(placed) {
  const cells = new Map();
  for (const { card, x, y, rot } of placed) {
    const [dx, dy] = BLANK_OFFSETS[rot];
    cells.set(x + "," + y, symbolOf(card));
    cells.set((x + dx) + "," + (y + dy), "blank");
  }
  return cells;
}

function cardInfo(id) {
  return CARDS_BY_ID[id];
}

function symbolOf(card) {
  return cardInfo(card).symbol;
}

// The directions of a placed card's lines, after its rotation.
function lineDirections({ card, rot }) {
  const names = Object.keys(DIRECTIONS);
  return cardInfo(card).edges.map((edge) => names[(names.indexOf(edge) + 2 * rot) % 8]);
}

// What the last placed card reaches through full connections: neighbours of the
// same color whose lines point at each other. Returns { cards, links }: the
// placed cards reached (one point each, the last card itself not included) and
// the connected pairs.
function connections(placed) {
  const cells = visibleCells(placed);
  const showing = new Map(); // the card whose symbol shows in each cell
  for (const p of placed) {
    if (cells.get(p.x + "," + p.y) !== "blank") showing.set(p.x + "," + p.y, p);
  }
  const names = Object.keys(DIRECTIONS);
  const reached = [placed[placed.length - 1]];
  const links = [];
  // The list grows while we go through it, until nothing new is reached.
  for (const from of reached) {
    for (const direction of lineDirections(from)) {
      const [dx, dy] = DIRECTIONS[direction];
      const to = showing.get((from.x + dx) + "," + (from.y + dy));
      const back = names[(names.indexOf(direction) + 4) % 8];
      if (!to || cardInfo(to.card).color !== cardInfo(from.card).color || !lineDirections(to).includes(back)) continue;
      if (!links.some(([a, b]) => a === to && b === from)) links.push([from, to]);
      if (!reached.includes(to)) reached.push(to);
    }
  }
  return { cards: reached.slice(1), links };
}

// The rotations a card can have with its symbol half on cell (x, y). The cell
// must show a blank half or a symbol that the card beats, and the card's own
// blank half needs an empty cell.
function legalRotations(placed, card, x, y) {
  const cells = visibleCells(placed);
  if (!["blank", BEATS[symbolOf(card)]].includes(cells.get(x + "," + y))) return [];
  return [0, 1, 2, 3].filter((rot) => {
    const [dx, dy] = BLANK_OFFSETS[rot];
    return !cells.has((x + dx) + "," + (y + dy));
  });
}

// The cells that a card's symbol half can cover, as [x, y] pairs.
function legalTargets(placed, card) {
  return [...visibleCells(placed).keys()]
    .map((key) => key.split(",").map(Number))
    .filter(([x, y]) => legalRotations(placed, card, x, y).length > 0);
}

function shuffle(list) {
  const result = list.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
