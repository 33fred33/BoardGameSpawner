// The 32 cards, copied from assets/prototypes/Cards_proto_v1.jpeg.
// Each card's picture is cards/<id>.svg, with the blank half on the left and
// the symbol half on the right. "edges" are the compass directions in which
// connections leave the symbol half in that position (N is up).

const CARDS = [
  { id: "paper-blue-1", symbol: "paper", color: "blue", edges: ["N", "E", "SW"] },
  { id: "paper-orange-1", symbol: "paper", color: "orange", edges: ["NE", "E", "S"] },
  { id: "paper-orange-2", symbol: "paper", color: "orange", edges: ["NW", "E", "S"] },
  { id: "paper-green-1", symbol: "paper", color: "green", edges: ["W", "NE", "SE"] },
  { id: "paper-green-2", symbol: "paper", color: "green", edges: ["NW", "E", "S"] },
  { id: "paper-green-3", symbol: "paper", color: "green", edges: ["NE", "E", "S"] },
  { id: "paper-pink-1", symbol: "paper", color: "pink", edges: ["N", "E", "SW"] },
  { id: "paper-pink-2", symbol: "paper", color: "pink", edges: ["NE", "E", "S"] },
  { id: "paper-pink-3", symbol: "paper", color: "pink", edges: ["W", "NE", "SE"] },
  { id: "paper-pink-4", symbol: "paper", color: "pink", edges: ["NE", "E", "S"] },
  { id: "scissors-blue-1", symbol: "scissors", color: "blue", edges: ["N", "E", "SW"] },
  { id: "scissors-blue-2", symbol: "scissors", color: "blue", edges: ["W", "NE", "SE"] },
  { id: "scissors-blue-3", symbol: "scissors", color: "blue", edges: ["NW", "E", "S"] },
  { id: "scissors-orange-1", symbol: "scissors", color: "orange", edges: ["N", "E", "SW"] },
  { id: "scissors-orange-2", symbol: "scissors", color: "orange", edges: ["N", "E", "SW"] },
  { id: "scissors-orange-3", symbol: "scissors", color: "orange", edges: ["NW", "E", "S"] },
  { id: "scissors-green-1", symbol: "scissors", color: "green", edges: ["NW", "E", "S"] },
  { id: "scissors-green-2", symbol: "scissors", color: "green", edges: ["N", "E", "SW"] },
  { id: "scissors-green-3", symbol: "scissors", color: "green", edges: ["NE", "E", "S"] },
  { id: "scissors-pink-1", symbol: "scissors", color: "pink", edges: ["W", "NE", "SE"] },
  { id: "scissors-pink-2", symbol: "scissors", color: "pink", edges: ["NW", "E", "S"] },
  { id: "scissors-pink-3", symbol: "scissors", color: "pink", edges: ["NW", "E", "S"] },
  { id: "rock-blue-1", symbol: "rock", color: "blue", edges: ["W", "NE", "SE"] },
  { id: "rock-blue-2", symbol: "rock", color: "blue", edges: ["NE", "E", "S"] },
  { id: "rock-blue-3", symbol: "rock", color: "blue", edges: ["NE", "E", "S"] },
  { id: "rock-blue-4", symbol: "rock", color: "blue", edges: ["NW", "E", "S"] },
  { id: "rock-orange-1", symbol: "rock", color: "orange", edges: ["W", "NE", "SE"] },
  { id: "rock-orange-2", symbol: "rock", color: "orange", edges: ["W", "NE", "SE"] },
  { id: "rock-orange-3", symbol: "rock", color: "orange", edges: ["NE", "E", "S"] },
  { id: "rock-green-1", symbol: "rock", color: "green", edges: ["N", "E", "SW"] },
  { id: "rock-green-2", symbol: "rock", color: "green", edges: ["W", "NE", "SE"] },
  { id: "rock-pink-1", symbol: "rock", color: "pink", edges: ["N", "E", "SW"] },
];
