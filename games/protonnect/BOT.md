# Protonnect bot

The bot in [bot.js](bot.js) uses Monte Carlo tree search (MCTS). This page records every design choice.

## Settings

| Setting | Value |
|---|---|
| Iterations per move | 100 |
| Playouts per simulation | 20 |
| Exploration constant C | 0.02 |
| Score difference worth a reward of 1 | 20 points |

They are in `DEFAULTS` at the top of `createBot`. The bot is kept minimal on purpose while the cards and rules are still changing, so 100 x 20 stays even though other splits scored a little better.

## Where it runs

- In the browser of the player who starts the match, in a background thread, so the page keeps responding and no server is needed.
- The thread runs from source text instead of its own file, because browsers refuse worker files when the page is opened from disk.
- A match against the bot never leaves the browser, so it doesn't use PeerJS.
- The bot receives only `rules.view()` for its own seat, like any player. It can't see the opponent's hand or the deck.
- It knows which deck is being played, and guesses hidden cards from that deck.
- It uses its own fast copy of the rules. If `rules.js` changes, `bot.js` must change too.
- The match layer waits at least 0.7 seconds before showing a bot move, so people can follow it.

## One iteration

1. **Guess the hidden cards.** Shuffle the cards the bot can't see and deal the opponent's hand and the deck order from them. This is done again in every iteration. Once the deck is empty, the opponent's hand is known exactly.
2. **Selection.** Follow the action with the highest UCB1 value, `value + C * sqrt(ln(available) / visits)`. On the opponent's turns the value changes sign.
3. **Expansion.** If the current node has actions that are legal with the guessed hands and were never tried, add one of them at random.
4. **Simulation.** Play 20 random games to the end, dealing the hidden cards again for each one. The average reward counts as one visit. If the game is already over, its real result is used once.
5. **Backpropagation.** Add the reward to everything on the path.

The bot then plays the most visited action. Ties go to the higher value.

## Details

**Reward.** The final score difference, bot minus opponent, divided by 20 and limited to between -1 and 1.

**Actions.** An action is a card type, a cell and a rotation. It never depends on the guessed hand, so the same play from different guessed hands is one node. In the original deck five pairs of cards are identical, which leaves 27 types from 32 cards, so playing either card of a pair is also one node.

**Actions that are not always available.** On the opponent's turns, only actions possible with the guessed hand take part. `available` counts how often an action could have been chosen, and replaces the parent's visits in UCB1, as in information set MCTS. For the bot's own actions both numbers are the same.

**Random nodes.** They represent the card the bot draws.

- They come just before the bot's next decision, not right after its move. The opponent can't see the card, so their nodes are not split by it.
- The outcome is the card drawn from the shuffled deck, so outcomes are sampled with their real chances.
- Revealing a card doesn't count as an expansion. When a new action leads to a random node, its outcome is recorded in the same iteration.
- The chance of a type is its share of the cards the bot can't see at that point: the drawn card, the deck and the opponent's hand. This ignores anything the opponent's plays might suggest about their hand.
- Value of a random node: `sum(p * Q) / sum(p)` over the outcomes seen so far, where `Q` is the average reward of an outcome. Without the division, values would shrink towards 0 while outcomes are missing.
- Selection reads that value for the action just above the random node. Rewards are passed up unweighted, so actions higher in the tree use plain averages. Weighting them again would count the chances twice, because sampling already follows them.
- The opponent's draws have no random nodes. They are part of the guess in step 1.

**Skipped turns.** The same action can lead to different players moving next, depending on hidden cards. Each case has its own node below the action.

**Playouts.** Each of the 20 playouts gets its own opponent's hand and deck order, so that one guessed hand doesn't decide the reward of the whole simulation. The guess from step 1 is only used to move through the tree. If the bot has a drawn card that no random node has revealed yet, it is dealt again too; a card revealed by a random node stays. If the new cards leave the player to move without a legal move, that player is skipped. Moves are uniformly random over the cards in hand, cells and rotations.

**No reuse.** Every move starts with an empty tree.

## Test results

Measured on 2026-12-29 on a desktop PC, with the original deck. Every shuffle was played twice with the seats swapped. Score rate counts a draw as half a win, and the margin is the average score difference with its 95% interval. "Greedy" always plays the card that scores most right away.

| Match | Games | Wins / draws / losses | Score rate | Margin |
|---|---|---|---|---|
| Bot vs greedy | 1284 | 746 / 61 / 477 | 60% | +2.2 ± 0.4 |
| Bot vs earlier version | 720 | 364 / 46 / 310 | 54% | +0.5 ± 0.5 |

The earlier version shared one guessed opponent's hand between the 20 playouts of a simulation. Dealing again for each playout looks slightly better, but the difference is within the margin of error.

These comparisons were made with the earlier version:

| Match | Games | Wins / draws / losses | Score rate | Margin |
|---|---|---|---|---|
| Bot vs random | 258 | 258 / 0 / 0 | 100% | +17.8 ± 0.4 |
| Bot vs greedy | 516 | 307 / 15 / 194 | 61% | +2.3 ± 0.7 |
| 400 iterations x 5 playouts vs 100 x 20 | 254 | 144 / 9 / 101 | 59% | +1.0 ± 0.9 |
| 2000 x 1 vs 100 x 20 | 148 | 80 / 14 / 54 | 59% | +1.4 ± 1.0 |
| 1000 x 20 vs 100 x 20 | 56 | 29 / 4 / 23 | 55% | +1.5 ± 1.6 |
| Normalised weighting vs plain average, both 400 x 5 | 232 | 107 / 17 / 108 | 50% | -0.2 ± 0.8 |

- **Speed:** about 12 ms per move, 62 ms at most, in both versions.
- **Depth:** 100 iterations look 2 moves ahead on average, because most of them try each first move once.
- **Exploration constant:** 0, 0.02, 0.05, 0.15 and 0.5 won between 57% and 61% against greedy in about 500 games each. The margin was larger for 0 (+2.5) and 0.02 (+2.0) than for the rest (+1.0 to +1.5). The value 0.02 keeps some exploration.
- **Fast rules:** they matched `rules.js` in every one of 37,950 random moves, and from the position in [RULES.md](RULES.md) where a player is stuck.

### Long deck

Measured on 2026-12-30, with the same settings.

| Match | Games | Wins / draws / losses | Score rate | Margin |
|---|---|---|---|---|
| Bot vs greedy | 320 | 134 / 6 / 180 | 43% | -20.2 ± 4.2 |
| Reward scale 100 vs 20 | 88 | 42 / 0 / 46 | 48% | +5.4 ± 6.3 |
| Reward scale 200 vs 20 | 88 | 42 / 1 / 45 | 48% | +10.0 ± 7.1 |

- **Weaker than greedy:** with the original deck it is the other way round.
- **Bigger scores:** two greedy players score 408 points per game between them, against 48 with the original deck. A lead of 20 points already gives the highest reward, but a larger scale did not win more games, so it stays at 20.
- **Speed:** about 45 ms per move, 246 ms at most, with 10 to 12 games running at once.
- **Fast rules:** they matched `rules.js` in all 4,620 random moves.
