# Protonnect rules

Two players and one deck of cards. Each card has a white half and a colored half with a symbol (rock, paper or scissors) and connection lines.

## Decks

The host picks a deck before starting. The rules are the same for all of them.

| Deck | Cards | Lines per card | Contents |
|---|---|---|---|
| Original | 32 | 3 | The [paper prototype](../../assets/prototypes/Cards_proto_v1.jpeg) |
| Long | 72 | 4 | [Picture of all cards](../../assets/long-deck.png) |

The long deck has 18 cards in each of the four colors:

- Six rocks, six papers and six scissors per color.
- 18 connection patterns, the same in every color. No two are the same after turning the card. There are 20 such patterns with four lines; the two left out look the same after every quarter turn (a + and an x).
- The symbol on a pattern changes between colors. Every pattern has all three symbols across the four colors.
- Each direction is used by 9 of the 18 patterns, except right (10) and left (8), as drawn with the white half on the left.

To add a deck, describe its cards in `DECKS` in [cards.js](cards.js). The pictures are drawn from that description.

## Setup and turns

Two cards start on the board and each player holds three. On your turn, play one card, then draw one while the deck lasts.

## Placing a card

The colored half of your card must cover one of these:

- a white half, or
- a symbol it beats: scissors beats paper, paper beats rock, rock beats scissors. The colors don't matter.

The white half of your card must go on an empty space. It can never cover another card. Only what is showing counts, so a covered symbol no longer matters.

## No legal move

If you can't place any of your cards, your turn is skipped. The game ends when neither player can place a card, which includes both hands being empty.

This is rare, but possible. There are always at least two white halves showing, but a white half can only be covered if there is an empty space next to it for the new card's own white half. In this position, reached after 8 moves, both white halves are boxed in. A player holding three rocks is stuck, because no scissors that can be covered are showing. A player holding paper can still cover a rock.

![Both white halves are surrounded by other cards](docs/no-legal-move.svg)

## Scoring

The player with more points at the end of the game wins. Equal scores are a draw.

Two cards have a **full connection** when they are the same color, sit next to each other (straight or diagonally), and each has a line pointing at the other.

When you play a card, you score one point for every other card you can reach from it through full connections, directly or through other cards. The card you played is never counted, and each card counts once. Covered cards no longer connect anything, but points already scored are kept.

In the sketches, the purple outline is the card just played, yellow marks full connections, and the numbers count the cards that score.

### Straight connection

![Straight connection, 1 point](docs/straight.svg)

### Diagonal connection

![Diagonal connection, 1 point](docs/diagonal.svg)

### Chain

The new card touches only one card, but reaches two more through it.

![Chain, 3 points](docs/chain.svg)

### Several connections at once

The new card connects directly to two cards, and reaches a third through one of them.

![Several connections, 3 points](docs/join.svg)

### Scoring by covering a symbol

The new scissors covers a paper and connects to two green cards.

![Capture that scores, 2 points](docs/capture.svg)

### No points: only one card has a line

The new card points at a card of its color, but that card has no line pointing back.

![One-sided line, 0 points](docs/one-sided.svg)

### No points: different colors

The lines meet, but the colors are different.

![Lines meet between different colors, 0 points](docs/wrong-color.svg)
