// Rules only: no drawing or networking in this file.
//
// The board is a grid. A placed card is { card, x, y, rot }: its symbol half is
// in cell (x, y) and its blank half is in the next cell over. rot counts
// clockwise quarter turns, so the blank half is on the left (rot 0), top (1),
// right (2) or bottom (3). x grows to the right and y grows downwards.

const HAND_SIZE = 3;
const BLANK_OFFSETS = [[-1, 0], [0, -1], [1, 0], [0, 1]];

const rules = {
  players: 2,

  setup() {
    const deck = shuffle(CARDS.map((c) => c.id));
    // Two upright cards side by side, blank halves at the bottom.
    const placed = [
      { card: deck.pop(), x: 0, y: 0, rot: 3 },
      { card: deck.pop(), x: 1, y: 0, rot: 3 },
    ];
    const hands = Array.from({ length: rules.players }, () => deck.splice(-HAND_SIZE));
    return { deck, hands, placed, turn: 0, over: false };
  },

  // A move is { card, x, y, rot }, like a placed card.
  move(state, player, move) {
    if (state.over) throw new Error("The game is over.");
    if (player !== state.turn) throw new Error("It's not your turn.");
    const { card, x, y, rot } = move || {};
    if (!state.hands[player].includes(card)) throw new Error("That card is not in your hand.");
    if (!legalRotations(state.placed, x, y).includes(rot)) throw new Error("You can't place the card there.");

    const deck = state.deck.slice();
    const hands = state.hands.map((hand) => hand.slice());
    hands[player] = hands[player].filter((id) => id !== card);
    if (deck.length) hands[player].push(deck.pop());

    const placed = [...state.placed, { card, x, y, rot }];
    const over = hands.every((hand) => hand.length === 0) || openBlanks(placed).length === 0;
    return { deck, hands, placed, turn: (player + 1) % rules.players, over };
  },

  // Players see their own hand, but only how many cards the others and the
  // deck have.
  view(state, player) {
    return {
      hand: state.hands[player],
      handCounts: state.hands.map((hand) => hand.length),
      deckCount: state.deck.length,
      placed: state.placed,
      turn: state.turn,
      over: state.over,
    };
  },
};

// What is visible in each used cell: a Map from "x,y" to "symbol" or "blank".
function visibleCells(placed) {
  const cells = new Map();
  for (const { x, y, rot } of placed) {
    const [dx, dy] = BLANK_OFFSETS[rot];
    cells.set(x + "," + y, "symbol");
    cells.set((x + dx) + "," + (y + dy), "blank");
  }
  return cells;
}

// The rotations a card can have with its symbol half on cell (x, y). The cell
// must show a blank half, and the new card's own blank half needs an empty cell.
function legalRotations(placed, x, y) {
  const cells = visibleCells(placed);
  if (cells.get(x + "," + y) !== "blank") return [];
  return [0, 1, 2, 3].filter((rot) => {
    const [dx, dy] = BLANK_OFFSETS[rot];
    return !cells.has((x + dx) + "," + (y + dy));
  });
}

// The blank halves that can still be covered, as [x, y] pairs.
function openBlanks(placed) {
  return [...visibleCells(placed)]
    .filter(([, kind]) => kind === "blank")
    .map(([key]) => key.split(",").map(Number))
    .filter(([x, y]) => legalRotations(placed, x, y).length > 0);
}

function shuffle(list) {
  const result = list.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
