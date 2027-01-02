# BoardGameSpawner

Quick prototypes of turn-based board games, playable online. Plain HTML and JavaScript, with [PeerJS](https://peerjs.com) connecting the players' browsers. Nothing to install or build.

## Play

Open `index.html` in a browser, pick a game and click **Create match**. The other player opens the invite link, or enters the match code in their own copy of the page.

In Protonnect and Cover Up you can also click **Play against bot**. [BOT.md](games/protonnect/BOT.md) explains how it plays.

The host's browser runs the match, so it ends if the host closes or refreshes the page. Other players can refresh and get their seat back.

Protonnect has several decks: choose one before creating the match. The ideas behind our games are in [docs/design-goals.md](docs/design-goals.md) ([en español](docs/objetivos-de-diseno.md)), and Cover Up is explained in [games/coverup/RULES.md](games/coverup/RULES.md) and [DESIGN.md](games/coverup/DESIGN.md).

The rules and decks of Protonnect are in [games/protonnect/RULES.md](games/protonnect/RULES.md).

## Add a game

1. Copy `games/tictactoe` to a new folder.
2. Write the rules in `rules.js` and the drawing in `ui.js`. The comment at the top of `core/match.js` describes what each needs.
3. Link it from `index.html`.

A game can also offer variants to choose from before the match, such as decks: see `variants` in `core/match.js`.

A game can also offer a bot: pass it to `startGame`, as `games/protonnect/ui.js` does.

For hidden information, such as cards in hand (see `games/protonnect`), remove whatever a player shouldn't see in `view(state, player)`. Only the host's browser holds the full state.
