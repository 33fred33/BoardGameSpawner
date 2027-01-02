// Rules only: no drawing or networking in this file. RULES.md explains them.
//
// The board is a grid. A placed card is { card, x, y, rot }: its orange half is
// in cell (x, y) and its blue half is in the next cell over: right (rot 0),
// down (1), left (2) or up (3). x grows to the right and y grows downwards.

const HAND_SIZE = 3;
const SYMBOLS = ["rock", "paper", "scissors"]; // each beats the one before it
const PLAYER_COLORS = ["orange", "blue"]; // player 0 and player 1

// Every mix of an orange and a blue symbol, four times each.
const COPIES = 4;
const CARDS = [];
for (let orange = 0; orange < 3; orange++) {
  for (let blue = 0; blue < 3; blue++) {
    for (let copy = 1; copy <= COPIES; copy++) {
      CARDS.push({ id: SYMBOLS[orange] + "-" + SYMBOLS[blue] + "-" + copy, symbols: [orange, blue] });
    }
  }
}
const CARDS_BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));

// The shapes that win, as lists of [x, y] cells.
const ROWS = [[1, 0], [0, 1], [1, 1], [1, -1]].map(([dx, dy]) => [0, 1, 2, 3].map((i) => [i * dx, i * dy]));
const SQUARES = [[[0, 0], [1, 0], [0, 1], [1, 1]]];
const GOALS = {
  row: { name: "Four in a row", shapes: ROWS },
  both: { name: "Row or square", shapes: [...ROWS, ...SQUARES] },
};

// Everything about the board. It is self-contained because the bot also runs
// its source text in a background thread.
function createBoard(shapes) {
  const SIZE = 90; // more than a game can grow in any direction
  const STEPS = [1, SIZE, -1, -SIZE]; // from the orange half to the blue half
  const toCell = (x, y) => (y + SIZE / 2) * SIZE + x + SIZE / 2;
  const toXY = (cell) => [(cell % SIZE) - SIZE / 2, Math.floor(cell / SIZE) - SIZE / 2];
  const offsets = shapes.map((shape) => shape.map(([x, y]) => y * SIZE + x));

  // What shows in each cell: 0 if empty, else 1 + 3 * player + symbol.
  const grid = new Uint8Array(SIZE * SIZE);
  const cells = []; // the used cells
  const symbolAt = (cell) => (grid[cell] - 1) % 3;
  const ownerAt = (cell) => (grid[cell] ? Math.floor((grid[cell] - 1) / 3) : -1);

  // symbols are a card's two symbols, cell is where its orange half goes.
  function isLegal(symbols, cell, rot) {
    const other = cell + STEPS[rot];
    if (!grid[cell] === !grid[other]) return false; // exactly one half covers
    const covering = grid[cell] ? 0 : 1;
    return symbolAt(covering ? other : cell) === (symbols[covering] + 2) % 3;
  }

  // Returns what undo needs.
  function put(symbols, cell, rot) {
    const other = cell + STEPS[rot];
    const before = [cell, grid[cell], other, grid[other]];
    if (!grid[cell]) cells.push(cell);
    if (!grid[other]) cells.push(other);
    grid[cell] = 1 + symbols[0];
    grid[other] = 4 + symbols[1];
    return before;
  }

  // Takes back the last card put on one used and one empty cell.
  function undo([cell, a, other, b]) {
    grid[cell] = a;
    grid[other] = b;
    cells.pop();
  }

  // All legal [cell, rot] pairs of a card.
  function placements(symbols) {
    const list = [];
    for (const covered of cells) {
      const symbol = symbolAt(covered);
      for (let half = 0; half < 2; half++) {
        if (symbol !== (symbols[half] + 2) % 3) continue;
        for (let rot = 0; rot < 4; rot++) {
          const cell = half ? covered - STEPS[rot] : covered;
          if (!grid[half ? cell : covered + STEPS[rot]]) list.push([cell, rot]);
        }
      }
    }
    return list;
  }

  // The cells of a complete shape of this player, or null.
  function findShape(player) {
    const low = 1 + 3 * player;
    for (const start of cells) {
      for (const shape of offsets) {
        if (shape.every((offset) => grid[start + offset] >= low && grid[start + offset] < low + 3)) return shape.map((offset) => start + offset);
      }
    }
    return null;
  }

  function load(placed, symbolsOf) {
    for (const p of placed) put(symbolsOf(p.card), toCell(p.x, p.y), p.rot);
  }

  return { SIZE, grid, cells, offsets, toCell, toXY, symbolAt, ownerAt, isLegal, put, undo, placements, findShape, load };
}

const symbolsOf = (id) => CARDS_BY_ID[id].symbols;

function boardOf(goal, placed) {
  const board = createBoard(GOALS[goal].shapes);
  board.load(placed, symbolsOf);
  return board;
}

const rules = {
  players: 2,
  variants: { label: "Goal", options: Object.entries(GOALS).map(([id, { name }]) => ({ id, name })) },

  // Both players choose their first card, then player 0 starts.
  setup(goal = "row") {
    const deck = shuffle(CARDS.map((card) => card.id));
    const placed = [{ card: deck.pop(), x: 0, y: 0, rot: 0 }, { card: deck.pop(), x: 1, y: 1, rot: 2 }];
    const hands = [deck.splice(-HAND_SIZE), deck.splice(-HAND_SIZE)];
    return { goal, deck, hands, next: [null, null], placed, turn: 0, phase: "choose", winner: null, over: false, skipped: false };
  },

  // A move is { card, x, y, rot } in the "place" phase, and { next: card } in
  // the "choose" phase, which shows the card to be placed next turn.
  move(state, player, move) {
    if (state.over) throw new Error("The game is over.");
    if (player !== state.turn) throw new Error("It's not your turn.");
    const hand = state.hands[player];

    if (state.phase === "choose") {
      if (!move || !hand.includes(move.next)) throw new Error("Choose a card from your hand.");
      const next = state.next.map((id, p) => (p === player ? move.next : id));
      const after = { ...state, next };
      return next[1 - player] === null && state.hands[1 - player].length ? { ...after, turn: 1 - player } : startTurn(after, state.placed.length > 2 ? 1 - player : 0);
    }

    const { card, x, y, rot } = move || {};
    if (!playableCards(state, player).includes(card)) throw new Error("You have to place the card you showed.");
    const board = boardOf(state.goal, state.placed);
    if (![x, y, rot].every(Number.isInteger) || !board.placements(symbolsOf(card)).some(([cell, r]) => cell === board.toCell(x, y) && r === rot)) throw new Error("You can't place the card there.");
    const deck = state.deck.slice();
    const newHand = hand.filter((id) => id !== card);
    if (deck.length) newHand.push(deck.pop());
    const after = {
      ...state,
      deck,
      hands: state.hands.map((h, p) => (p === player ? newHand : h)),
      next: state.next.map((id, p) => (p === player ? null : id)),
      placed: [...state.placed, { card, x, y, rot }],
      phase: "choose",
      skipped: false,
    };
    // Completing the opponent's shape loses at once: nothing can break it now.
    const lost = boardOf(after.goal, after.placed).findShape(1 - player);
    return newHand.length && !lost ? after : startTurn(after, 1 - player);
  },

  // Players see their own hand, and the cards both are about to place.
  view(state, player) {
    const { deck, hands, ...open } = state;
    return { ...open, hand: hands[player], handCounts: hands.map((hand) => hand.length), deckCount: deck.length };
  },
};

// A player wins when their shape is on the board at the start of their turn.
function startTurn(state, player) {
  if (boardOf(state.goal, state.placed).findShape(player)) return { ...state, turn: player, phase: "place", winner: player, over: true };
  const turn = { ...state, turn: player, phase: "place" };
  if (playableCards(turn, player).length) return turn;
  // Nothing fits: the turn is skipped, unless the other player is stuck too.
  const other = 1 - player;
  if (boardOf(state.goal, state.placed).findShape(other)) return { ...turn, turn: other, winner: other, over: true };
  if (playableCards(state, other).length) return { ...turn, turn: other, skipped: true };
  return { ...turn, over: true };
}

// The card shown last turn or, if it fits nowhere, any other card that fits.
function playableCards(state, player) {
  const board = boardOf(state.goal, state.placed);
  const fits = (id) => board.placements(symbolsOf(id)).length > 0;
  const shown = state.next[player];
  return shown && fits(shown) ? [shown] : state.hands[player].filter(fits);
}

function shuffle(list) {
  const result = list.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
