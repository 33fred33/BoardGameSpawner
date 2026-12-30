// Shared match layer: every game uses this for connecting players and syncing.
//
// One player hosts. The host's browser holds the full game state, checks every
// move, and sends each player only rules.view(state, player). Players are
// numbered from 0, and the host is always player 0.
//
// A game calls startGame(rules, render) where rules has:
//   players              how many players the game needs
//   setup(variant)       returns the initial state (plain JSON data)
//   move(state, p, m)    returns the new state, or throws an Error if illegal
//   view(state, p)       returns what player p may see; hide secrets here
//   variants             optional { label, options: [{ id, name }] }: the host picks
//                        one before the match, and setup gets its id
// and render(root, view, me, sendMove, ready) draws the game into root. ready is
// false while a player is missing; moves are refused until it is true.
//
// A game may also pass a bot, which then can take every seat but the host's:
//   isTurn(view, p)      whether the bot should move now in seat p
//   chooseMove(view, p)  returns a Promise of a move; it gets only p's view

const PEER_PREFIX = "boardgamespawner-";
const CONNECT_TIMEOUT_MS = 20000;
const BOT_MIN_MS = 700; // so that people can follow the bot's moves

function startGame(rules, render, bot = null) {
  const bar = document.getElementById("match");
  const root = document.getElementById("game");
  const ui = { status: "", error: "", code: "", link: "" };
  const joinCode = new URLSearchParams(location.search).get("join");

  if (joinCode) joinMatch(joinCode);
  else drawMenu();

  // ---------- Host ----------

  // With bots in the other seats the match stays in this browser: no peer.
  function hostMatch(withBot) {
    const code = randomCode();
    const variant = rules.variants && document.getElementById("variant").value;
    const peer = withBot ? null : new Peer(PEER_PREFIX + code);
    // seats[p] = { conn, token, info }; the host's own seat has no connection.
    const seats = Array.from({ length: rules.players }, () => ({ conn: null, token: null, info: "" }));
    let state = rules.setup(variant);
    let thinking = null; // the state a bot is choosing a move for

    const isConnected = (p) => p === 0 || withBot || seats[p].conn !== null;
    const allConnected = () => seats.every((_, p) => isConnected(p));

    if (withBot) return refresh();

    setStatus("Creating match...");
    peer.on("open", () => {
      ui.code = code;
      ui.link = location.href.split(/[?#]/)[0] + "?join=" + code;
      refresh();
    });
    peer.on("connection", (conn) => {
      conn.on("data", (msg) => onGuestMessage(conn, msg));
      conn.on("close", () => {
        const seat = seats.find((s) => s.conn === conn);
        if (!seat) return;
        seat.conn = null;
        seat.info = "";
        refresh();
      });
    });
    keepPeerAlive(peer);
    peer.on("error", (err) => showError(describeError(err)));

    function onGuestMessage(conn, msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "join") return seatGuest(conn, msg.token);
      const p = seats.findIndex((s) => s.conn === conn);
      if (p < 1) return;
      if (msg.type === "move") {
        const error = play(p, msg.move);
        if (error) conn.send({ type: "error", message: error });
      }
      if (msg.type === "restart") restart();
    }

    function seatGuest(conn, token) {
      // A returning player gets their own seat back; otherwise use an empty one.
      let p = seats.findIndex((s, i) => i > 0 && s.token !== null && s.token === token);
      if (p < 0) p = seats.findIndex((s, i) => i > 0 && s.token === null);
      if (p < 0) p = seats.findIndex((s, i) => i > 0 && s.conn === null);
      if (p < 0) {
        conn.send({ type: "full" });
        return;
      }
      const old = seats[p].conn;
      seats[p] = { conn, token, info: "" };
      if (old && old !== conn) old.close();
      monitor(conn, (info) => {
        if (seats[p].conn !== conn) return;
        seats[p].info = info;
        drawBar();
      }, () => seats[p].conn === conn);
      refresh();
    }

    // Returns an error message, or null if the move was accepted.
    function play(p, move) {
      if (!allConnected()) return "Waiting for all players to connect.";
      try {
        state = rules.move(state, p, move);
      } catch (err) {
        return err.message;
      }
      refresh();
      return null;
    }

    function askBot() {
      const p = seats.findIndex((_, i) => i > 0 && bot.isTurn(rules.view(state, i), i));
      thinking = p < 0 ? null : state;
      if (p < 0) return;
      const asked = state;
      const pause = new Promise((resolve) => setTimeout(resolve, BOT_MIN_MS));
      Promise.all([bot.chooseMove(rules.view(state, p), p), pause]).then(([move]) => {
        if (state !== asked) return; // the game was restarted meanwhile
        const error = play(p, move);
        if (error) throw new Error(error);
      }).catch((err) => {
        if (state !== asked) return;
        thinking = null;
        ui.status = "The bot can't continue";
        showError(err.message + " Restart the game to try again.");
      });
    }

    function restart() {
      state = rules.setup(variant);
      refresh();
    }

    // Send every player their own view, then redraw the host's screen.
    function refresh() {
      if (withBot) askBot();
      const players = seats.map((_, p) => isConnected(p));
      seats.forEach((seat, p) => {
        if (seat.conn) seat.conn.send({ type: "update", you: p, players, view: rules.view(state, p) });
      });
      ui.error = "";
      ui.players = players;
      ui.me = 0;
      ui.infos = () => seats.map((s) => s.info);
      ui.restart = restart;
      if (withBot) ui.status = thinking ? "Bot is thinking..." : "Playing against the bot";
      else ui.status = !ui.code ? "Creating match..." : allConnected() ? "Connected" : "Waiting for players...";
      drawBar();
      drawGame(rules.view(state, 0), 0, (move) => {
        const error = play(0, move);
        if (error) showError(error);
      }, allConnected());
    }
  }

  // ---------- Guest ----------

  function joinMatch(code) {
    const peer = new Peer();
    let finished = false;
    let joined = false;
    let info = "";
    setStatus("Connecting...");

    const timer = setTimeout(() => {
      fail("Could not connect. Check the host still has the match open; if so, a network or VPN may be blocking the connection.");
    }, CONNECT_TIMEOUT_MS);

    function fail(message) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      root.inert = true;
      ui.restart = null;
      ui.status = "Not connected";
      showError(message);
    }

    keepPeerAlive(peer);
    peer.on("error", (err) => {
      if (joined) showError(describeError(err));
      else fail(describeError(err));
    });
    // "open" fires again after a broker reconnect, so only connect once.
    peer.once("open", () => {
      const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
      conn.on("open", () => {
        conn.send({ type: "join", token: seatToken() });
        monitor(conn, (text) => { info = text; drawBar(); }, () => conn.open);
      });
      conn.on("error", (err) => fail(describeError(err)));
      conn.on("close", () => fail("Lost connection to the host. Refresh the page to rejoin."));
      conn.on("data", (msg) => {
        if (msg.type === "full") fail("This match is already full.");
        if (msg.type === "error") showError(msg.message);
        if (msg.type !== "update" || finished) return;
        joined = true;
        clearTimeout(timer);
        ui.error = "";
        ui.players = msg.players;
        ui.me = msg.you;
        ui.infos = () => [info];
        ui.restart = () => conn.send({ type: "restart" });
        ui.status = msg.players.every(Boolean) ? "Connected" : "Waiting for players...";
        drawBar();
        drawGame(msg.view, msg.you, (move) => conn.send({ type: "move", move }), msg.players.every(Boolean));
      });
    });
  }

  // ---------- Connection helpers ----------

  function keepPeerAlive(peer) {
    // Losing the PeerJS broker doesn't end a running match, but new players
    // can't join until we are back on it.
    peer.on("disconnected", () => {
      setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000);
    });
    // Tell the other side straight away when this page closes.
    window.addEventListener("pagehide", () => peer.destroy());
  }

  // Reports e.g. "direct, 24 ms" every few seconds while isActive().
  function monitor(conn, report, isActive) {
    let route = "";
    conn.on("data", async (msg) => {
      if (msg.type === "ping") conn.send({ type: "pong", at: msg.at });
      if (msg.type === "pong") {
        const ms = Math.round(performance.now() - msg.at);
        route = route || await connectionRoute(conn);
        report((route ? route + ", " : "") + ms + " ms");
      }
    });
    const ping = () => {
      if (!isActive()) return clearInterval(interval);
      if (conn.open) conn.send({ type: "ping", at: performance.now() });
    };
    const interval = setInterval(ping, 3000);
    ping();
  }

  // "direct" between the two browsers, or "relayed" through a TURN server.
  async function connectionRoute(conn) {
    try {
      const stats = await conn.peerConnection.getStats();
      for (const s of stats.values()) {
        if (s.type !== "candidate-pair" || s.state !== "succeeded" || !s.nominated) continue;
        const ends = [stats.get(s.localCandidateId), stats.get(s.remoteCandidateId)];
        return ends.some((c) => c && c.candidateType === "relay") ? "relayed" : "direct";
      }
    } catch (err) {
      console.warn("Could not read connection stats", err);
    }
    return "";
  }

  function describeError(err) {
    if (err.type === "peer-unavailable") return "Match not found. The host may have closed it.";
    if (err.type === "negotiation-failed") return "The browsers could not reach each other. A network or VPN may be blocking the connection.";
    if (["network", "server-error", "socket-error", "socket-closed"].includes(err.type)) {
      return "Could not reach the PeerJS server. Check your internet connection or firewall.";
    }
    return "Connection error: " + err.message;
  }

  // Remembers this tab, so refreshing the page returns to the same seat.
  function seatToken() {
    let token = sessionStorage.getItem("seat-token");
    if (!token) {
      token = randomCode() + randomCode();
      sessionStorage.setItem("seat-token", token);
    }
    return token;
  }

  function randomCode() {
    const letters = "abcdefghjkmnpqrstuvwxyz23456789";
    return Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => letters[n % letters.length]).join("");
  }

  // ---------- Drawing ----------

  function drawMenu() {
    const input = el("input", { placeholder: "Match code", id: "join-code" });
    const form = el("form", {}, input, el("button", { textContent: "Join" }));
    form.onsubmit = (event) => {
      event.preventDefault();
      const code = input.value.trim().toLowerCase();
      if (code) location.search = "?join=" + encodeURIComponent(code);
    };
    const { label, options } = rules.variants || {};
    bar.replaceChildren(
      ...(options ? [el("label", { className: "variant" }, label + ": ",
        el("select", { id: "variant" }, ...options.map(({ id, name }) => el("option", { value: id, textContent: name }))))] : []),
      el("button", { id: "create", textContent: "Create match", onclick: () => hostMatch(false) }),
      ...(bot ? [el("button", { id: "play-bot", textContent: "Play against bot", onclick: () => hostMatch(true) })] : []),
      el("span", { textContent: "or" }),
      form
    );
  }

  function drawBar() {
    const parts = [el("strong", { id: "status", textContent: ui.status })];
    const infos = ui.infos ? ui.infos().filter(Boolean) : [];
    if (infos.length) parts.push(el("span", { id: "connection", textContent: "(" + infos.join(" / ") + ")" }));
    if (ui.players) parts.push(el("span", { textContent: "You are player " + (ui.me + 1) + " of " + ui.players.length }));
    if (ui.restart) parts.push(el("button", { id: "restart", textContent: "Restart game", onclick: () => ui.restart() }));
    if (ui.link && !ui.players.every(Boolean)) {
      const copy = el("button", { textContent: "Copy link" });
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(ui.link);
          copy.textContent = "Copied";
        } catch {
          copy.textContent = "Copy it by hand";
        }
      };
      parts.push(el("div", { className: "invite" },
        el("span", { textContent: "Invite: " }),
        el("a", { id: "invite", href: ui.link, target: "_blank", rel: "noopener", textContent: ui.link }), copy,
        el("div", { textContent: "Match code: " + ui.code })));
      if (location.protocol === "file:") {
        parts.push(el("div", { className: "hint", textContent: "This link only works on this computer. Someone with their own copy of the repo can join with the match code." }));
      }
    }
    if (ui.error) parts.push(el("div", { id: "error", className: "error", textContent: ui.error }));
    bar.replaceChildren(...parts);
  }

  function drawGame(view, me, sendMove, ready) {
    root.replaceChildren();
    render(root, view, me, sendMove, ready);
  }

  function setStatus(text) {
    ui.status = text;
    drawBar();
  }

  function showError(text) {
    ui.error = text;
    drawBar();
  }
}

// Small helper to create an element: el("div", { className: "x" }, child, ...)
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
