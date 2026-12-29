// Rules only: no drawing or networking in this file.

const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

const rules = {
  players: 2,

  setup() {
    return { board: Array(9).fill(null), turn: 0, winner: null, line: [], draw: false };
  },

  // A move is the index (0-8) of the cell to mark.
  move(state, player, cell) {
    if (state.winner !== null || state.draw) throw new Error("The game is over.");
    if (player !== state.turn) throw new Error("It's not your turn.");
    if (!Number.isInteger(cell) || cell < 0 || cell > 8) throw new Error("Invalid cell.");
    if (state.board[cell] !== null) throw new Error("That cell is taken.");

    const board = state.board.slice();
    board[cell] = player;
    const line = LINES.find((cells) => cells.every((c) => board[c] === player));
    return {
      board,
      turn: 1 - player,
      winner: line ? player : null,
      line: line || [],
      draw: !line && board.every((c) => c !== null),
    };
  },

  // Nothing is hidden in tic-tac-toe. A card game would remove the deck and
  // the other players' hands here.
  view(state, player) {
    return state;
  },
};
