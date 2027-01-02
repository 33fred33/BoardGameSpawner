// A player that looks a few turns ahead. Both next cards are open, so it can
// work out the opponent's best answer without guessing any hidden card.

// Self-contained, like createBoard: both run from source text in the thread.
function createBot(createBoard, shapes, symbolsOf) {
  const WIN = 1e6;
  const WEIGHTS = [0, 1, 6, 30, 120]; // by how much of a shape is there
  const ANSWERS = 8; // positions looked at in depth, per step

  const boardOf = (view) => {
    const board = createBoard(shapes);
    board.load(view.placed, symbolsOf);
    return board;
  };

  // How good the board looks for a player: shapes on the way, minus the
  // opponent's. One cell of the other color can still be covered.
  function rate(board, me) {
    const { SIZE, grid, cells, offsets } = board;
    let [left, right, top, bottom] = [SIZE, 0, SIZE, 0];
    for (const cell of cells) {
      const x = cell % SIZE;
      const y = (cell - x) / SIZE;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    let total = 0;
    for (let y = top - 3; y <= bottom + 3; y++) {
      for (let start = y * SIZE + left - 3; start <= y * SIZE + right; start++) {
        for (const shape of offsets) {
          let a = 0;
          let b = 0;
          for (const offset of shape) {
            const value = grid[start + offset];
            if (value > 3) b++;
            else if (value) a++;
          }
          if (b === 0) total += WEIGHTS[a];
          else if (a === 0) total -= WEIGHTS[b];
          else if (b === 1) total += WEIGHTS[a] / 3;
          else if (a === 1) total -= WEIGHTS[b] / 3;
        }
      }
    }
    return me ? -total : total;
  }

  // The best value for me after the opponent places their shown card.
  // myNext is the card I show, or null if not decided yet.
  function afterAnswer(board, me, answer, myNext) {
    const options = answer ? board.placements(answer) : [];
    if (!options.length) return board.findShape(me) ? WIN : rate(board, me);
    const rated = options.map(([cell, rot]) => {
      const before = board.put(answer, cell, rot);
      const value = board.findShape(me) ? WIN : rate(board, me);
      board.undo(before);
      return { cell, rot, value };
    }).sort((a, b) => a.value - b.value);
    if (!myNext || rated[0].value === WIN) return rated[0].value;
    let worst = Infinity;
    for (const { cell, rot, value } of rated.slice(0, ANSWERS)) {
      if (value === WIN) break;
      const before = board.put(answer, cell, rot);
      // Then my own best placement, which must not complete their shape.
      let best = -WIN;
      for (const [c, r] of board.placements(myNext)) {
        const inner = board.put(myNext, c, r);
        if (!board.findShape(1 - me)) best = Math.max(best, rate(board, me));
        board.undo(inner);
      }
      board.undo(before);
      worst = Math.min(worst, best);
    }
    return worst;
  }

  const pickBest = (options) => {
    const top = Math.max(...options.map((option) => option.value));
    const best = options.filter((option) => option.value === top);
    return best[Math.floor(Math.random() * best.length)].move;
  };

  function chooseMove(view, me, { deep = true } = {}) {
    const board = boardOf(view);
    const shown = view.next[1 - me];
    const answer = shown && symbolsOf(shown);
    if (view.phase === "choose") {
      return pickBest(view.hand.map((id) => ({ move: { next: id }, value: afterAnswer(board, me, answer, symbolsOf(id)) })));
    }
    // If the shown card doesn't fit, any card in hand may be placed.
    const fits = (id) => board.placements(symbolsOf(id)).length > 0;
    const playable = view.next[me] && fits(view.next[me]) ? [view.next[me]] : view.hand.filter(fits);
    let options = [];
    for (const card of playable) {
      for (const [cell, rot] of board.placements(symbolsOf(card))) {
        const before = board.put(symbolsOf(card), cell, rot);
        const value = board.findShape(1 - me) ? -WIN : afterAnswer(board, me, answer, null);
        board.undo(before);
        const [x, y] = board.toXY(cell);
        options.push({ move: { card, x, y, rot }, cell, value });
      }
    }
    if (deep) {
      // Look one step further for the best ones, with the cards left in hand.
      options = options.sort((a, b) => b.value - a.value).slice(0, ANSWERS);
      for (const option of options) {
        if (Math.abs(option.value) === WIN) continue;
        const { card, rot } = option.move;
        const before = board.put(symbolsOf(card), option.cell, rot);
        const rest = view.hand.filter((id) => id !== card);
        if (rest.length) option.value = Math.max(...rest.map((id) => afterAnswer(board, me, answer, symbolsOf(id))));
        board.undo(before);
      }
    }
    return pickBest(options);
  }

  return { chooseMove, rate, boardOf };
}

// The bot for the match layer. The thread runs from source text, because
// browsers refuse worker files when the page is opened from disk.
const coverupBot = {
  worker: null,

  isTurn: (view, me) => !view.over && view.turn === me,

  chooseMove(view, me) {
    if (!this.worker) {
      const source = createBoard + "\n" + createBot + "\n" +
        "const GOALS = " + JSON.stringify(GOALS) + ", CARDS = " + JSON.stringify(CARDS_BY_ID) + ";" +
        "onmessage = ({ data: { view, me } }) => {" +
        "  const bot = createBot(createBoard, GOALS[view.goal].shapes, (id) => CARDS[id].symbols);" +
        "  postMessage(bot.chooseMove(view, me));" +
        "};";
      this.worker = new Worker(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
    }
    const { worker } = this;
    return new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => resolve(data);
      worker.onerror = () => {
        this.worker = null;
        reject(new Error("The bot stopped working."));
      };
      worker.postMessage({ view, me });
    });
  },
};
