# Cover Up: why it is designed this way

A duel where every card helps both players, and both can see what is coming. The rules are in [RULES.md](RULES.md) and the goals in [design-goals.md](../../docs/design-goals.md).

## The main idea

You need a row that survives one turn, and you can see the card your opponent will place. So the question is always: **can I make a row that their card can't break?** They see your card too, and try to stop you before you get there.

## How it meets each goal

| Goal | How |
|---|---|
| Halves cover halves | It is the only action in the game. |
| Players affect each other | Every card places a half for each player, and any symbol on the table can be covered. |
| Planning feels smart | Both next cards are open. Choosing what to show is also a decision: it is your threat and your defense. |
| The ending is exciting | There are no points. The game ends on a row that couldn't be broken. |
| Luck can be managed | Every card has both colors, there are only nine kinds, and you choose from three. |
| Always a way back | Nothing is banked. One row wins, however badly the game went before. |
| A lead is worth having | More open rows mean more threats. A symbol with no empty space beside it can't be covered, so you can build safe cells. |
| Simple, and readable from outside | Four in a row and rock, paper, scissors are already familiar. Two colors, three symbols. |
| Short | About 15 cards per game. We guess 10 to 15 minutes, or best of three in half an hour. |
| Worth replaying | Mostly from depth between players, plus one variant so far. |

## Simulated games

Measured on 2027-01-02 with bots, which can show that the rules work but not that they are fun. "Strong" looks at the next three placements. "Greedy" takes the best-looking board right now.

| Question | Result | Games |
|---|---|---|
| Does either seat have an edge? | The first player wins 48.5% | 266, strong against strong |
| Does good play win? | Strong beats greedy 91% | 336 |
| Does the shown card matter? | Strong beats the same bot without that information 87% | 328 |
| Is a lead worth something, but not everything? | The player ahead wins 61% at halfway, and 70% at three quarters. With the largest leads at halfway, 73% | 266 |
| Are there dramatic moments? | 2.4 rows per game that win unless broken, and the lead changes 5 times | 266 |
| How long is it? | Usually 10 to 21 cards, 15 in the middle | 266 |
| Draws and skipped turns? | None | 266 |

- "Ahead" means the bot's own rating of the board, so people may see it differently.
- The **row or square** variant gave similar results in 133 games. A square-only goal was dropped: the second player won 58%, and 7.5% were draws.

## What could go wrong

- **Long thinking.** Both next cards are open, so some people will calculate everything.
- **Too little luck to react to.** The only surprise is which card gets shown next.
- **Who is ahead may be hard to see**, because there is no score.
- **Replayability** depends on that depth holding up with people.

## To try later

- Different goals or starting tables, drawn at random each game, as Santorini does with its powers.
- One "change of plan" per game: swap the card you showed.
- Best of three, where the loser of a round starts the next.

## The bot

It sees only what a player sees. It places a card by checking every placement against every answer with the opponent's shown card, then looks at its own next card for the best few. It always takes a row that can't be broken. It uses search instead of MCTS because the next placements are fully known, and it shares the board code with the rules.
