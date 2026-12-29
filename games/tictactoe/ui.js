const MARKS = ["X", "O"];

startGame(rules, (root, view, me, sendMove) => {
  let message = view.turn === me ? "Your turn" : "Opponent's turn";
  if (view.draw) message = "Draw";
  if (view.winner !== null) message = view.winner === me ? "You win!" : "You lose";

  const cells = view.board.map((owner, i) => el("button", {
    textContent: owner === null ? "" : MARKS[owner],
    className: view.line.includes(i) ? "win" : "",
    ariaLabel: "Cell " + (i + 1) + (owner === null ? "" : ", " + MARKS[owner]),
    onclick: () => sendMove(i),
  }));

  root.append(
    el("p", { id: "message", textContent: "You are " + MARKS[me] + ". " + message }),
    el("div", { className: "board" }, ...cells)
  );
});
