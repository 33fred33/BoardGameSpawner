// A Monte Carlo tree search (MCTS) player. BOT.md explains every design choice.
//
// createBot is one self-contained function because its source text is also run
// inside a background thread (see protonnectBot at the end). It only gets what
// rules.view() shows to its own seat.

function createBot(cards) {
  const DEFAULTS = {
    iterations: 100, // loops of selection, expansion, simulation, backpropagation
    playouts: 20, // random games averaged into the reward of one simulation
    exploration: 0.02, // C in UCB1
    rewardScale: 20, // the score difference that counts as a reward of 1
  };

  // ---------- Card types: identical cards share one ----------

  const SYMBOLS = ["rock", "paper", "scissors"]; // each beats the one before it
  const LINES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const types = []; // { symbol, color, masks }, masks[rot] has one bit per line
  const typeOf = {}; // card id -> index in types
  const typeByLook = {};
  for (const card of cards) {
    const look = [card.symbol, card.color, ...card.edges.slice().sort()].join();
    if (!(look in typeByLook)) {
      typeByLook[look] = types.length;
      types.push({
        symbol: SYMBOLS.indexOf(card.symbol),
        color: card.color,
        masks: [0, 1, 2, 3].map((rot) => card.edges.reduce((mask, edge) => mask | (1 << ((LINES.indexOf(edge) + 2 * rot) % 8)), 0)),
      });
    }
    typeOf[card.id] = typeByLook[look];
  }

  // ---------- Fast copy of the rules ----------
  // The board is a flat grid, big enough for a game that grows in one direction:
  // each card adds one cell.

  const SIZE = 2 * (cards.length + 4);
  const CELLS = SIZE * SIZE;
  const cellAt = (x, y) => (y + SIZE / 2) * SIZE + x + SIZE / 2;
  const LINE_STEPS = [-SIZE, 1 - SIZE, 1, SIZE + 1, SIZE, SIZE - 1, -1, -SIZE - 1];
  const BLANK_STEPS = [-1, -SIZE, 1, SIZE]; // from the symbol half, by rotation
  const EMPTY = 0;
  const BLANK = 1;
  const SYMBOL = 2; // 2, 3 and 4 are the symbols

  function newGame() {
    return {
      kind: new Uint8Array(CELLS),
      type: new Uint8Array(CELLS), // of the card showing its symbol there
      mask: new Uint8Array(CELLS), // and its lines
      cells: new Uint16Array(cards.length + 2), // the used cells
      cellCount: 0,
      hands: [[], []],
      deck: [],
      scores: [0, 0],
      turn: 0,
      over: false,
    };
  }

  function copyGame(to, from) {
    to.kind.set(from.kind);
    to.type.set(from.type);
    to.mask.set(from.mask);
    to.cells.set(from.cells);
    to.cellCount = from.cellCount;
    to.hands = [from.hands[0].slice(), from.hands[1].slice()];
    to.deck = from.deck.slice();
    to.scores = from.scores.slice();
    to.turn = from.turn;
    to.over = from.over;
  }

  function putCard(game, type, cell, rot) {
    const blank = cell + BLANK_STEPS[rot];
    if (game.kind[cell] === EMPTY) game.cells[game.cellCount++] = cell;
    if (game.kind[blank] === EMPTY) game.cells[game.cellCount++] = blank;
    game.kind[cell] = SYMBOL + types[type].symbol;
    game.type[cell] = type;
    game.mask[cell] = types[type].masks[rot];
    game.kind[blank] = BLANK;
  }

  function isLegal(game, type, cell, rot) {
    const kind = game.kind[cell];
    if (kind !== BLANK && kind !== SYMBOL + ((types[type].symbol + 2) % 3)) return false;
    return game.kind[cell + BLANK_STEPS[rot]] === EMPTY;
  }

  // An action is a single number: card type, cell and rotation.
  const encode = (type, cell, rot) => (type * CELLS + cell) * 4 + rot;

  function legalActions(game) {
    const actions = [];
    for (const type of new Set(game.hands[game.turn])) {
      for (let i = 0; i < game.cellCount; i++) {
        for (let rot = 0; rot < 4; rot++) {
          if (isLegal(game, type, game.cells[i], rot)) actions.push(encode(type, game.cells[i], rot));
        }
      }
    }
    return actions;
  }

  function canMove(game, player) {
    for (const type of game.hands[player]) {
      // The newest cells are the most likely to have room.
      for (let i = game.cellCount - 1; i >= 0; i--) {
        for (let rot = 0; rot < 4; rot++) if (isLegal(game, type, game.cells[i], rot)) return true;
      }
    }
    return false;
  }

  const seen = new Uint32Array(CELLS);
  let seenMark = 0;

  // Points for the card just played on a cell.
  function pointsAt(game, start) {
    const color = types[game.type[start]].color;
    const queue = [start];
    seen[start] = ++seenMark;
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      for (let line = 0; line < 8; line++) {
        if (!(game.mask[cell] & (1 << line))) continue;
        const next = cell + LINE_STEPS[line];
        if (game.kind[next] < SYMBOL || seen[next] === seenMark) continue;
        if (types[game.type[next]].color !== color || !(game.mask[next] & (1 << ((line + 4) % 8)))) continue;
        seen[next] = seenMark;
        queue.push(next);
      }
    }
    return queue.length - 1;
  }

  // Plays an action and returns the type of the card drawn, or -1.
  function play(game, action) {
    const rot = action % 4;
    const cell = Math.floor(action / 4) % CELLS;
    const type = Math.floor(action / 4 / CELLS);
    const player = game.turn;
    const hand = game.hands[player];
    hand.splice(hand.indexOf(type), 1);
    const drawn = game.deck.length ? game.deck.pop() : -1;
    if (drawn >= 0) hand.push(drawn);
    putCard(game, type, cell, rot);
    game.scores[player] += pointsAt(game, cell);
    if (canMove(game, 1 - player)) game.turn = 1 - player;
    else if (!canMove(game, player)) {
      game.turn = 1 - player;
      game.over = true;
    }
    return drawn;
  }

  const randomInt = (n) => Math.floor(Math.random() * n);

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  // Guessing until a guess is legal is much faster than listing every legal
  // move, and equally uniform. The list is only for boards with few moves.
  function randomAction(game) {
    const hand = game.hands[game.turn];
    for (let tries = 0; tries < 200; tries++) {
      const type = hand[randomInt(hand.length)];
      const cell = game.cells[randomInt(game.cellCount)];
      const rot = randomInt(4);
      if (isLegal(game, type, cell, rot)) return encode(type, cell, rot);
    }
    const actions = legalActions(game);
    return actions[randomInt(actions.length)];
  }

  // Deals again everything the bot can't see: the opponent's hand, the deck and
  // the bot's own last draw if the tree has not revealed it (else -1).
  function redeal(game, me, hiddenDraw) {
    const opponent = 1 - me;
    const own = game.hands[me];
    const hidden = game.deck.concat(game.hands[opponent]);
    if (hiddenDraw >= 0) hidden.push(own.splice(own.indexOf(hiddenDraw), 1)[0]);
    shuffle(hidden);
    if (hiddenDraw >= 0) own.push(hidden.pop());
    game.hands[opponent] = hidden.splice(0, game.hands[opponent].length);
    game.deck = hidden;
    // The new cards may leave the player to move without a legal move.
    if (!canMove(game, game.turn)) {
      game.turn = 1 - game.turn;
      if (!canMove(game, game.turn)) game.over = true;
    }
  }

  // The game as this player sees it, and the cards they can't see.
  function readView(view, me) {
    const game = newGame();
    for (const { card, x, y, rot } of view.placed) putCard(game, typeOf[card], cellAt(x, y), rot);
    game.hands[me] = view.hand.map((id) => typeOf[id]);
    game.scores = view.scores.slice();
    game.turn = view.turn;
    game.over = view.over;
    const known = new Set([...view.hand, ...view.placed.map((p) => p.card)]);
    const unseen = cards.filter((card) => !known.has(card.id)).map((card) => typeOf[card.id]);
    return { game, unseen };
  }

  // ---------- Tree ----------
  // Rewards are always from the bot's side.
  //   decision node { edges }: edges maps an action to its edge
  //   edge { n, w, available, next, chance }: next[player] is the decision node
  //     that follows when that player moves next, with no draw to reveal
  //   chance node { n, w, outcomes }: the bot's hidden draw, revealed just
  //     before its next decision; outcomes maps a card type to
  //     { n, w, p, node }

  const newNode = () => ({ edges: new Map() });

  // Average reward of an action. Below a chance node, outcomes count by their
  // probability, normalised over the outcomes seen so far.
  function edgeValue(edge) {
    if (!edge.chance) return edge.w / edge.n;
    let weighted = 0;
    let total = 0;
    for (const { n, w, p } of edge.chance.outcomes.values()) {
      weighted += p * (w / n);
      total += p;
    }
    // The rest are iterations where the game ended or the bot was skipped.
    const rest = edge.w - edge.chance.w;
    return ((weighted / total) * edge.chance.n + rest) / edge.n;
  }

  function selectEdge(edges, sign, exploration) {
    let best = null;
    let bestValue = -Infinity;
    for (const edge of edges) {
      const value = sign * edgeValue(edge) + exploration * Math.sqrt(Math.log(edge.available) / edge.n);
      if (value > bestValue) {
        bestValue = value;
        best = edge;
      }
    }
    return best;
  }

  function search(view, me, options = {}) {
    const { iterations, playouts, exploration, rewardScale } = { ...DEFAULTS, ...options };
    const opponent = 1 - me;
    const { game: start, unseen } = readView(view, me);
    const root = newNode();
    const game = newGame();
    const trial = newGame();
    const stats = { depth: 0, chanceVisits: 0 };

    const reward = (end) => Math.max(-1, Math.min(1, (end.scores[me] - end.scores[opponent]) / rewardScale));

    function simulate(hiddenDraw) {
      if (game.over) return reward(game);
      let total = 0;
      for (let i = 0; i < playouts; i++) {
        copyGame(trial, game);
        redeal(trial, me, hiddenDraw);
        while (!trial.over) play(trial, randomAction(trial));
        total += reward(trial);
      }
      return total / playouts;
    }

    for (let i = 0; i < iterations; i++) {
      // Guess what the bot can't see: the opponent's hand and the deck's order.
      copyGame(game, start);
      shuffle(unseen);
      game.hands[opponent] = unseen.slice(0, view.handCounts[opponent]);
      game.deck = unseen.slice(view.handCounts[opponent]);

      const path = []; // everything whose n and w this iteration updates
      let hiddenDraw = -1; // drawn by the bot, but not revealed in the tree yet
      let node = root;
      let depth = 0;
      let expanded = false;
      while (node && !expanded) {
        // Only actions possible with the guessed hand take part.
        const actions = legalActions(game);
        const untried = actions.filter((action) => !node.edges.has(action));
        let action;
        if (untried.length) {
          action = untried[randomInt(untried.length)];
          node.edges.set(action, { action, n: 0, w: 0, available: 0, next: [null, null], chance: null });
          expanded = true;
        }
        const edges = actions.map((a) => node.edges.get(a)).filter(Boolean);
        for (const edge of edges) edge.available++;
        const mover = game.turn;
        const edge = expanded ? node.edges.get(action) : selectEdge(edges, mover === me ? 1 : -1, exploration);
        const drawn = play(game, edge.action);
        if (mover === me) hiddenDraw = drawn;
        path.push(edge);
        depth++;

        if (game.over) break;
        if (game.turn === me && hiddenDraw >= 0) {
          const chance = edge.chance || (edge.chance = { n: 0, w: 0, outcomes: new Map() });
          let outcome = chance.outcomes.get(hiddenDraw);
          if (!outcome) {
            const hidden = [hiddenDraw, ...game.deck, ...game.hands[opponent]];
            const p = hidden.filter((type) => type === hiddenDraw).length / hidden.length;
            outcome = { n: 0, w: 0, p, node: newNode() };
            chance.outcomes.set(hiddenDraw, outcome);
          }
          path.push(chance, outcome);
          stats.chanceVisits++;
          node = outcome.node;
          hiddenDraw = -1;
        } else {
          node = edge.next[game.turn] || (edge.next[game.turn] = newNode());
        }
      }

      const result = simulate(hiddenDraw);
      for (const item of path) {
        item.n++;
        item.w += result;
      }
      stats.depth = Math.max(stats.depth, depth);
    }
    return { root, stats };
  }

  // Returns a move like the ones rules.move() takes.
  function chooseMove(view, me, options) {
    const { root, stats } = search(view, me, options);
    let best = null;
    for (const edge of root.edges.values()) {
      if (!best || edge.n > best.n || (edge.n === best.n && edgeValue(edge) > edgeValue(best))) best = edge;
    }
    const cell = Math.floor(best.action / 4) % CELLS;
    const type = Math.floor(best.action / 4 / CELLS);
    return {
      move: {
        card: view.hand.find((id) => typeOf[id] === type),
        x: (cell % SIZE) - SIZE / 2,
        y: Math.floor(cell / SIZE) - SIZE / 2,
        rot: best.action % 4,
      },
      stats: { ...stats, actions: root.edges.size, visits: best.n, value: edgeValue(best) },
    };
  }

  // Everything but chooseMove is only for tests.
  return { chooseMove, search, readView, redeal, legalActions, play, encode, cellAt, typeOf, types };
}

// The bot for the match layer. It thinks in a background thread so the page
// keeps responding. The thread runs from source text rather than its own file,
// because browsers refuse worker files when the page is opened from disk.
const protonnectBot = {
  worker: null,
  waiting: new Map(),
  lastId: 0,

  isTurn: (view, me) => !view.over && view.turn === me,

  chooseMove(view, me) {
    if (!this.worker) {
      const source = createBot + "const DECKS = " + JSON.stringify(DECKS) + ", bots = {};" +
        "onmessage = ({ data: { id, view, me } }) => {" +
        "  const bot = bots[view.deckId] ||= createBot(DECKS[view.deckId].cards);" +
        "  postMessage({ id, move: bot.chooseMove(view, me).move });" +
        "};";
      this.worker = new Worker(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
      this.worker.onmessage = ({ data }) => {
        this.waiting.get(data.id).resolve(data.move);
        this.waiting.delete(data.id);
      };
      this.worker.onerror = () => {
        for (const { reject } of this.waiting.values()) reject(new Error("The bot stopped working."));
        this.waiting.clear();
        this.worker = null;
      };
    }
    const id = ++this.lastId;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.worker.postMessage({ id, view, me });
    });
  },
};
