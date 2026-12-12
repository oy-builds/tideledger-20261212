// map.js — the drowned coast as a branching chart of rooms. Eight rows of
// choices, then the Admiral's anchorage. Every route is a wager: elites pay
// in relics, rest sites mend the book, and the tide waits for no clerk.

export const NODE_META = {
  battle:   { icon: "⚔", label: "Battle",   hint: "Drowned things guard the way." },
  elite:    { icon: "💀", label: "Elite",    hint: "A hard fight. Pays a relic." },
  rest:     { icon: "🔥", label: "Rest Site", hint: "Heal, or upgrade a card." },
  shop:     { icon: "🪙", label: "Salvage Shop", hint: "Spend gold on cards and cures." },
  event:    { icon: "❓", label: "Strange Event", hint: "The coast offers a bargain." },
  treasure: { icon: "🧰", label: "Treasure", hint: "A chest the tide forgot." },
  boss:     { icon: "👑", label: "The Drowned Admiral", hint: "End the run — one way or another." },
};

export const MAP_ROWS = 8; // choice rows before the boss anchorage (floor 9)

// Weighted room type for a row; early rows stay gentle, mid rows tempt.
function rollNodeType(rng, row) {
  if (row === 0) return "battle";
  if (row === MAP_ROWS - 1) return rng() < 0.75 ? "rest" : "battle";
  if (row === 3) return rng() < 0.5 ? "treasure" : "event";
  const table = [
    ["battle", 42], ["elite", 14], ["rest", 13],
    ["shop", 12], ["event", 12], ["treasure", 7],
  ];
  let roll = rng() * 100;
  for (const [type, weight] of table) { roll -= weight; if (roll <= 0) return type; }
  return "battle";
}

// Build the chart: nodes carry grid coordinates for rendering, edges point
// from each room to the rooms reachable from it on the next row.
export function generateCoastMap(rng) {
  const rows = [];
  let uid = 0;
  for (let row = 0; row < MAP_ROWS; row++) {
    const width = row === 0 ? 3 : 3 + Math.floor(rng() * 2); // 3–4 rooms
    const nodes = [];
    for (let col = 0; col < width; col++) {
      nodes.push({
        uid: uid++, row, col, width,
        type: rollNodeType(rng, row),
        next: [], visited: false,
      });
    }
    rows.push(nodes);
  }
  const boss = { uid: uid++, row: MAP_ROWS, col: 0, width: 1, type: "boss", next: [], visited: false };
  rows.push([boss]);

  // Wire each row to the next: every room reaches 1–2 rooms ahead, and
  // every room ahead is reachable from somewhere (no orphaned harbours).
  for (let row = 0; row < rows.length - 1; row++) {
    const here = rows[row], ahead = rows[row + 1];
    const xOf = (n) => (n.col + 0.5) / n.width;
    for (const node of here) {
      const sorted = [...ahead].sort((a, b) => Math.abs(xOf(a) - xOf(node)) - Math.abs(xOf(b) - xOf(node)));
      node.next.push(sorted[0].uid);
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].uid);
    }
    for (const target of ahead) {
      if (!here.some((n) => n.next.includes(target.uid))) {
        const nearest = [...here].sort((a, b) => Math.abs(xOf(a) - xOf(target)) - Math.abs(xOf(b) - xOf(target)))[0];
        nearest.next.push(target.uid);
      }
    }
  }
  const byUid = new Map(rows.flat().map((n) => [n.uid, n]));
  return { rows, byUid, bossUid: boss.uid };
}

// Rooms the clerk may sail to next: row 0 at the start, else the current
// room's outgoing edges.
export function reachableRooms(map, currentUid) {
  if (currentUid === null) return map.rows[0].map((n) => n.uid);
  return map.byUid.get(currentUid)?.next ?? [];
}
