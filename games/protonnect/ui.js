const CELL = 80; // pixels per cell at zoom 1
const ZOOMS = [0.25, 0.4, 1, 1.8];

// What this player is looking at and choosing. Never sent to anyone.
let current = null; // the latest { root, view, me, sendMove, ready }
let camera = { x: 1, y: 1, zoom: 2 }; // cell at the centre, and index in ZOOMS
let selected = null; // id of the chosen hand card
let ghost = null; // where it would go: { x, y, rot }
let drag = null;
let dragged = false;
let lastWheel = 0;

startGame(rules, (root, view, me, sendMove, ready) => {
  current = { root, view, me, sendMove, ready };
  if (!view.hand.includes(selected)) selected = null;
  dropIllegalGhost();
  draw();
}, protonnectBot);

function draw() {
  const { root, view, me, ready } = current;
  const opponent = 1 - me;
  root.replaceChildren(
    el("div", { id: "scores" },
      el("span", { textContent: "You: " + view.scores[me] }),
      el("span", { textContent: "Opponent: " + view.scores[opponent] }),
      el("span", { id: "last-move", textContent: lastMove(view, me) })),
    el("div", { className: "opponent" },
      el("span", { textContent: "Opponent's hand:" }),
      ...Array.from({ length: view.handCounts[opponent] }, () => el("img", { src: "cards/back.svg", alt: "Hidden card", draggable: false })),
      el("span", { id: "deck", textContent: DECKS[view.deckId].name + ": " + view.deckCount + " left" })),
    drawBoard(view),
    el("p", { id: "message", textContent: message(view, me, ready) }),
    el("div", { className: "hand" }, ...view.hand.map((id) => {
      const button = el("button", { className: id === selected ? "selected" : "", onclick: () => selectCard(id) }, cardImage(id));
      button.setAttribute("aria-pressed", id === selected);
      return button;
    })),
    el("div", { className: "actions" },
      el("button", { id: "rotate", textContent: "Rotate (R)", disabled: !ghost, onclick: rotateGhost }),
      el("button", { id: "place", textContent: "Place card", disabled: !ghost || !canPlay(), onclick: placeCard }))
  );
  applyCamera();
}

function points(n) {
  return n + (n === 1 ? " point" : " points");
}

function lastMove(view, me) {
  if (!view.last) return "";
  return (view.last.player === me ? "Your last card scored " : "Opponent's last card scored ") + points(view.last.points) + ".";
}

function message(view, me, ready) {
  if (view.over) {
    const lead = view.scores[me] - view.scores[1 - me];
    return "Game over: " + (lead > 0 ? "you win!" : lead < 0 ? "your opponent wins." : "it's a draw.");
  }
  if (!ready) return "Waiting for the other player to join. You can't place cards until then.";
  if (view.turn !== me && ghost) return "Opponent's turn. Your planned card would score " + points(ghostPoints()) + " now.";
  if (view.turn !== me) return (view.skipped ? "You had no legal move, so your turn was skipped. " : "") + "Opponent's turn. You can plan your next move.";
  if (!selected) return (view.skipped ? "Your opponent has no legal move. " : "") + "Your turn. Choose a card from your hand.";
  if (!legalTargets(view.placed, selected).length) return "This card can't be placed anywhere. Choose another one.";
  if (!ghost) return "Choose a highlighted half to cover: a blank one, or a symbol your card beats.";
  return "This scores " + points(ghostPoints()) + ". Rotate the card if you want, then place it.";
}

// The board as it would be with the planned card on it.
function plannedBoard() {
  return [...current.view.placed, { card: selected, ...ghost }];
}

function ghostPoints() {
  return connections(plannedBoard()).cards.length;
}

// A bar between the symbols of two connected cards.
function linkBar([a, b]) {
  const bar = el("div", { className: "link" });
  const length = Math.hypot(b.x - a.x, b.y - a.y) * CELL;
  Object.assign(bar.style, {
    left: (a.x + b.x + 1) / 2 * CELL + "px",
    top: (a.y + b.y + 1) / 2 * CELL + "px",
    width: length - 0.5 * CELL + "px",
    transform: "translate(-50%, -50%) rotate(" + Math.atan2(b.y - a.y, b.x - a.x) + "rad)",
  });
  return bar;
}

function drawBoard(view) {
  const world = el("div", { id: "world" });
  view.placed.forEach((p, i) => {
    const image = boardCard(p);
    if (i === view.placed.length - 1 && i > 1) image.classList.add("last");
    world.append(image);
  });
  if (ghost) {
    const image = boardCard({ card: selected, ...ghost });
    image.classList.add("ghost");
    world.append(image);
  }
  // Show what the planned card would connect to, or else what the last one did.
  if (ghost || view.last) {
    for (const link of connections(ghost ? plannedBoard() : view.placed).links) world.append(linkBar(link));
  }
  if (selected) {
    const cells = visibleCells(view.placed);
    for (const [x, y] of legalTargets(view.placed, selected)) {
      const target = el("button", { className: "target", ariaLabel: "Cover " + cells.get(x + "," + y) + " half at " + x + ", " + y, onclick: () => chooseTarget(x, y) });
      Object.assign(target.style, { left: x * CELL + "px", top: y * CELL + "px", width: CELL + "px", height: CELL + "px" });
      world.append(target);
    }
  }

  const board = el("div", { id: "board" }, world,
    el("div", { className: "zoom" },
      el("button", { id: "zoom-in", textContent: "+", ariaLabel: "Zoom in", onclick: () => zoomBy(1) }),
      el("button", { id: "zoom-out", textContent: "-", ariaLabel: "Zoom out", onclick: () => zoomBy(-1) }),
      el("button", { id: "fit", textContent: "Fit", ariaLabel: "Fit the whole board", onclick: fitBoard })));
  board.addEventListener("pointerdown", startDrag);
  board.addEventListener("wheel", onWheel, { passive: false });
  // Releasing the mouse after a drag also fires a click: ignore that one.
  // Keyboard clicks have detail 0 and always count.
  board.addEventListener("click", (event) => { if (dragged && event.detail > 0) event.stopPropagation(); }, true);
  return board;
}

function cardImage(id) {
  const { symbol, color, edges } = cardInfo(id);
  const src = "data:image/svg+xml," + encodeURIComponent(cardSvg(cardInfo(id)));
  return el("img", { src, alt: color + " " + symbol + ", lines " + edges.join(" "), draggable: false, decoding: "sync" });
}

function boardCard({ card, x, y, rot }) {
  const image = cardImage(card);
  image.className = "card";
  // The picture is two cells wide; it turns around the middle of its symbol half.
  Object.assign(image.style, {
    left: (x - 1) * CELL + "px",
    top: y * CELL + "px",
    width: 2 * CELL + "px",
    height: CELL + "px",
    transformOrigin: 1.5 * CELL + "px " + 0.5 * CELL + "px",
    transform: "rotate(" + rot * 90 + "deg)",
  });
  return image;
}

// ---------- Playing a card ----------

function canPlay() {
  return current.ready && current.view.turn === current.me && !current.view.over;
}

function selectCard(id) {
  selected = selected === id ? null : id;
  dropIllegalGhost();
  draw();
}

// A planned position may not suit a newly chosen card or a changed board.
function dropIllegalGhost() {
  if (!selected || !ghost || !legalRotations(current.view.placed, selected, ghost.x, ghost.y).includes(ghost.rot)) ghost = null;
}

function chooseTarget(x, y) {
  if (ghost && ghost.x === x && ghost.y === y) return rotateGhost();
  ghost = { x, y, rot: legalRotations(current.view.placed, selected, x, y)[0] };
  draw();
}

function rotateGhost() {
  if (!ghost) return;
  const options = legalRotations(current.view.placed, selected, ghost.x, ghost.y);
  ghost.rot = options[(options.indexOf(ghost.rot) + 1) % options.length];
  draw();
}

function placeCard() {
  if (ghost && canPlay()) current.sendMove({ card: selected, ...ghost });
}

window.addEventListener("keydown", (event) => {
  if (!current || event.target.tagName === "INPUT" || event.ctrlKey || event.metaKey) return;
  if (event.key === "r" || event.key === "R") rotateGhost();
  if (event.key === "Escape" && selected) selectCard(selected);
});

// ---------- Zoom and pan ----------

function applyCamera() {
  document.getElementById("world").style.transform =
    "scale(" + ZOOMS[camera.zoom] + ") translate(" + -camera.x * CELL + "px, " + -camera.y * CELL + "px)";
  document.getElementById("zoom-in").disabled = camera.zoom === ZOOMS.length - 1;
  document.getElementById("zoom-out").disabled = camera.zoom === 0;
}

// Zooms one level. (dx, dy) is the point that stays still, in pixels from the
// middle of the board.
function zoomBy(step, dx = 0, dy = 0) {
  const zoom = Math.max(0, Math.min(ZOOMS.length - 1, camera.zoom + step));
  const shift = 1 / (CELL * ZOOMS[camera.zoom]) - 1 / (CELL * ZOOMS[zoom]);
  camera = { x: camera.x + dx * shift, y: camera.y + dy * shift, zoom };
  applyCamera();
}

// Centres the board at the closest zoom that shows all of it.
function fitBoard() {
  const cells = [...visibleCells(current.view.placed).keys()].map((key) => key.split(",").map(Number));
  const xs = cells.map(([x]) => x);
  const ys = cells.map(([, y]) => y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs) + 1, Math.min(...ys), Math.max(...ys) + 1];
  const board = document.getElementById("board");
  const fits = (scale) => (right - left) * CELL * scale <= board.clientWidth && (bottom - top) * CELL * scale <= board.clientHeight;
  camera = { x: (left + right) / 2, y: (top + bottom) / 2, zoom: Math.max(0, ZOOMS.findLastIndex(fits)) };
  applyCamera();
}

function onWheel(event) {
  event.preventDefault();
  // Trackpads send many small wheel events: take one zoom step at a time.
  if (!event.deltaY || event.timeStamp - lastWheel < 250) return;
  lastWheel = event.timeStamp;
  const box = event.currentTarget.getBoundingClientRect();
  zoomBy(event.deltaY < 0 ? 1 : -1, event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
}

function startDrag(event) {
  if (drag || event.button !== 0) return;
  dragged = false;
  drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: camera.x, y: camera.y };
}

window.addEventListener("pointermove", (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (Math.hypot(dx, dy) > 5) dragged = true;
  if (!dragged) return;
  const scale = CELL * ZOOMS[camera.zoom];
  camera.x = drag.x - dx / scale;
  camera.y = drag.y - dy / scale;
  applyCamera();
});

for (const type of ["pointerup", "pointercancel"]) {
  window.addEventListener(type, (event) => {
    if (drag && event.pointerId === drag.id) drag = null;
  });
}
