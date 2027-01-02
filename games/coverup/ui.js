// What this player is looking at and choosing. Never sent to anyone.
let current = null; // the latest { root, view, me, sendMove, ready }
let plan = null; // where the card would go: { card, x, y, rot }
let showDanger = true;
let lastRound = ""; // to drop the plan when the board changes

const DRAWINGS = {
  rock: '<path d="M138 57l2-11 7-7 10 2 6 9-2 10-9 3-9-1z M147 39l2 9-9 4 M149 48l8 3 4 9"/>',
  paper: '<path d="M141 37h12l7 7v19h-19z M153 37v7h7"/>',
  scissors: '<path d="M143 58L159 37 M157 58L141 37"/><circle cx="140.5" cy="61.5" r="4.2"/><circle cx="159.5" cy="61.5" r="4.2"/>',
};

startGame(rules, (root, view, me, sendMove, ready) => {
  current = { root, view, me, sendMove, ready };
  const round = view.placed.length + "," + view.turn + "," + view.phase + "," + view.placed[0].card;
  if (round !== lastRound) plan = null;
  lastRound = round;
  draw();
}, coverupBot);

const myTurn = (phase) => current.ready && !current.view.over && current.view.turn === current.me && current.view.phase === phase;

// The cards I may place now, from what I can see.
const myPlayable = () => playableCards({ ...current.view, hands: { [current.me]: current.view.hand } }, current.me);

function draw() {
  const { root, view, me } = current;
  const board = boardOf(view.goal, plan ? [...view.placed, plan] : view.placed);
  const { text, alarm } = message(view, me, board);
  const actions = el("div", { className: "actions" },
    el("button", { id: "turn", textContent: "Turn card (R)", disabled: !plan, onclick: turnPlan }),
    el("button", { id: "place", textContent: "Place card", disabled: !plan, onclick: () => current.sendMove(plan) }),
    dangerToggle());
  const hand = el("div", { className: "hand" },
    el("span", { textContent: "Your hand:" }),
    ...view.hand.filter((id) => id !== view.next[me]).map(handCard));
  root.replaceChildren(
    el("div", { className: "players" }, playerBox(1 - me), playerBox(me)),
    el("p", { id: "message", className: alarm ? "alarm" : "", textContent: text }),
    drawBoard(view, me, board),
    ...(view.phase === "choose" ? [hand, actions] : [actions, hand]),
    el("p", { className: "hint", textContent: "Goal: " + GOALS[view.goal].name.toLowerCase() + ". Cards left in the deck: " + view.deckCount + "." })
  );
}

function playerBox(player) {
  const { view, me } = current;
  const color = PLAYER_COLORS[player];
  const shown = view.next[player];
  return el("div", { className: "player" + (view.turn === player && !view.over ? " active" : "") },
    el("p", {}, el("strong", { className: color + "-text", textContent: (player === me ? "You" : "Opponent") + " (" + color + ")" }), " next card:"),
    shown ? cardPicture(shown) : el("span", { className: "no-card", textContent: "not shown yet" }));
}

function message(view, me, board) {
  const goal = { row: "four in a row", both: "a winning shape" }[view.goal];
  if (view.over) return { text: "Game over: " + (view.winner === null ? "nobody can place a card, so it's a draw." : view.winner === me ? "you win!" : "your opponent wins.") };
  if (!current.ready) return { text: "Waiting for the other player to join." };
  const mine = board.findShape(me);
  const theirs = board.findShape(1 - me);
  if (view.turn !== me) return { text: (view.phase === "choose" ? "Your opponent is choosing their next card." : "Your opponent is placing their card.") + (mine ? " You have " + goal + ": you win if they can't break it!" : "") };
  const skipped = view.skipped ? "Your opponent couldn't place any card. " : "";
  if (view.phase === "choose") {
    const why = mine ? " You have " + goal + ": you win if they can't break it!" : "";
    return { text: "Show the card you will place next turn: tap one in your hand." + why };
  }
  if (theirs) return { text: plan ? "With this, your opponent has " + goal + " and wins." : "Your opponent has " + goal + ". Break it or you lose!", alarm: true };
  if (!plan) return { text: skipped + "Your turn. Tap a marked symbol to cover it with your next card." };
  if (mine) return { text: "This makes " + goal + ". You win if it's still there next turn." };
  return { text: "Tap the same place again to turn the card, then place it." };
}

function drawBoard(view, me, board) {
  const spots = myTurn("place") ? allSpots() : new Map();
  // Leave room for a card next to every used cell.
  const used = boardOf(view.goal, view.placed).cells.map(board.toXY);
  const [xs, ys] = [used.map(([x]) => x), used.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs) - 1, Math.min(...ys) - 1];
  const [columns, rows] = [Math.max(...xs) + 2 - left, Math.max(...ys) + 2 - top];
  const width = Math.min(document.body.clientWidth, 760);
  const height = Math.max(300, window.innerHeight * 0.46);
  const size = Math.min(64, Math.floor(width / columns), Math.floor(height / rows));
  const at = (x, y) => ({
    left: (width - columns * size) / 2 + (x - left) * size + "px",
    top: (height - rows * size) / 2 + (y - top) * size + "px",
    width: size + "px",
    height: size + "px",
  });

  const shape = new Set(board.findShape(me) || board.findShape(1 - me) || []);
  const marked = new Set((view.placed.length > 2 ? cellsOf(view.placed[view.placed.length - 1], board) : []));
  const ghost = new Set(plan ? cellsOf(plan, board) : []);
  const danger = new Set();
  const threat = view.next[1 - me];
  if (showDanger && threat && !view.over) {
    for (const [cell, rot] of board.placements(symbolsOf(threat))) {
      danger.add(cellsOf({ ...xy(board, cell), rot }, board).find((c) => board.grid[c]));
    }
  }

  const node = el("div", { id: "board" });
  for (const cell of board.cells) {
    const [x, y] = board.toXY(cell);
    const names = ["cell", shape.has(cell) && "shape", ghost.has(cell) ? "ghost" : marked.has(cell) && "last"].filter(Boolean);
    const square = el("div", { className: names.join(" ") }, half(board.ownerAt(cell), board.symbolAt(cell)));
    if (danger.has(cell)) square.append(el("span", { className: "danger" }));
    Object.assign(square.style, at(x, y));
    node.append(square);
  }
  for (const [key, options] of spots) {
    const [x, y] = key.split(",").map(Number);
    const target = el("button", { className: "target", ariaLabel: "Cover the symbol at " + key, onclick: () => tapSpot(options) });
    Object.assign(target.style, at(x, y));
    node.append(target);
  }
  return node;
}

const xy = (board, cell) => {
  const [x, y] = board.toXY(cell);
  return { x, y };
};

// The two cells of a placed card.
function cellsOf({ x, y, rot }, board) {
  const cell = board.toCell(x, y);
  return [cell, cell + [1, board.SIZE, -1, -board.SIZE][rot]];
}

// Everything I can do now: a Map from the covered "x,y" to the placements.
function allSpots() {
  const { view } = current;
  const board = boardOf(view.goal, view.placed);
  const spots = new Map();
  for (const card of myPlayable()) {
    for (const [cell, rot] of board.placements(symbolsOf(card))) {
      const option = { card, ...xy(board, cell), rot };
      const key = board.toXY(cellsOf(option, board).find((c) => board.grid[c])).join();
      if (!spots.has(key)) spots.set(key, []);
      spots.get(key).push(option);
    }
  }
  return spots;
}

const samePlan = (a, b) => a && b && a.card === b.card && a.x === b.x && a.y === b.y && a.rot === b.rot;

// Plans the first way to cover this symbol, or the next one if already there.
function tapSpot(options) {
  plan = options[(options.findIndex((option) => samePlan(option, plan)) + 1) % options.length];
  draw();
}

function turnPlan() {
  if (!plan) return;
  tapSpot([...allSpots().values()].find((options) => options.some((option) => samePlan(option, plan))));
}

window.addEventListener("keydown", (event) => {
  if (event.target.tagName === "INPUT" || event.ctrlKey || event.metaKey) return;
  if (current && (event.key === "r" || event.key === "R")) turnPlan();
});
window.addEventListener("resize", () => { if (current) draw(); });

// ---------- Pictures ----------

function half(player, symbol) {
  const name = SYMBOLS[symbol];
  const node = el("span", { className: "half " + PLAYER_COLORS[player], title: PLAYER_COLORS[player] + " " + name });
  node.innerHTML = '<svg viewBox="130 30 40 40" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + DRAWINGS[name] + "</svg>";
  return node;
}

function cardPicture(id) {
  return el("span", { className: "card" }, ...symbolsOf(id).map((symbol, player) => half(player, symbol)));
}

function handCard(id) {
  return el("button", { disabled: !myTurn("choose"), ariaLabel: "Show this card: orange " + symbolsOf(id).map((symbol) => SYMBOLS[symbol]).join(", blue "), onclick: () => current.sendMove({ next: id }) }, cardPicture(id));
}

function dangerToggle() {
  const box = el("input", { type: "checkbox", checked: showDanger, onchange: () => { showDanger = box.checked; draw(); } });
  return el("label", {}, box, " Red dots: what their next card can cover");
}
