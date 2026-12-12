// shots.js — deterministic showcase states for screenshots (?shot=cover |
// map | reward | boss). Each one builds a genuine mid-run state through the
// same engine the player uses, then arranges the moment worth photographing.

import { makeCardInstance } from "./cards.js";
import { spawnEnemy, currentIntent } from "./enemies.js";
import { startCombat } from "./state.js";

// Walk a plausible wake down the chart so floor numbers and the map agree.
function sailToRow(state, targetRow) {
  let node = state.map.rows[0][1] ?? state.map.rows[0][0];
  state.path = [];
  for (let row = 0; row <= targetRow; row++) {
    node.visited = true;
    state.path.push(node.uid);
    state.currentUid = node.uid;
    if (row < targetRow) {
      const next = node.next.map((uid) => state.map.byUid.get(uid));
      node = next[Math.min(1, next.length - 1)];
    }
  }
  return node;
}

function growDeck(state, ids) {
  for (const id of ids) state.deck.push(makeCardInstance(id));
}

export function applyShotState(state, shot) {
  state.events = [];
  if (shot === "cover") {
    sailToRow(state, 4);
    growDeck(state, ["anchorfall", "venomtide", "undertow", "stormledger", "gullstrike", "barnacle"]);
    state.hp = 54; state.gold = 137;
    state.stats.kills = 11; state.stats.cardsPlayed = 63;
    state.relics = ["brasscompass", "saltpouch", "gullfeather"];
    state.potions = ["healpot", "firepot"];
    startCombat(state, "battle");
    const combat = state.combat;
    combat.enemies = ["tollkeeper", "reefcrab", "jellypriest"].map((id, i) => {
      const enemy = spawnEnemy(state.rng, id, i + 1);
      enemy.intent = currentIntent(enemy);
      return enemy;
    });
    combat.enemies[0].hp = 27; combat.enemies[0].maxHp = 38;
    combat.enemies[0].patternIndex = 2; combat.enemies[0].intent = currentIntent(combat.enemies[0]); // ⚔ 10
    combat.enemies[0].status.poison = 3;
    combat.enemies[1].hp = 31; combat.enemies[1].maxHp = 34; combat.enemies[1].block = 9;
    combat.enemies[1].patternIndex = 1; combat.enemies[1].intent = currentIntent(combat.enemies[1]); // ⚔ 6×2
    combat.enemies[2].hp = 22; combat.enemies[2].maxHp = 35;
    combat.enemies[2].patternIndex = 0; combat.enemies[2].intent = currentIntent(combat.enemies[2]); // ☠ 3
    combat.hand = [
      makeCardInstance("anchorfall"), makeCardInstance("venomtide"),
      makeCardInstance("undertow", true), makeCardInstance("stormledger"),
      makeCardInstance("gullstrike"),
    ];
    combat.energy = 3; combat.block = 9; combat.turn = 3;
    combat.discardPile = [makeCardInstance("harpoon"), makeCardInstance("bulwark"), makeCardInstance("saltcut"), makeCardInstance("harpoon")];
    combat.exhaustPile = [makeCardInstance("ledger")];
    combat.log = ["Played Driftwood Bulwark.", "Drowned Toll-Keeper: Exact Change.", "— Turn 3 —"];
    state.screen = "combat";
  } else if (shot === "map") {
    sailToRow(state, 3);
    growDeck(state, ["anchorfall", "venomtide", "barnacle", "salvage"]);
    state.hp = 58; state.gold = 164;
    state.relics = ["brasscompass", "tidecoin"];
    state.potions = ["healpot", "energypot"];
    state.screen = "map";
  } else if (shot === "reward") {
    sailToRow(state, 5);
    growDeck(state, ["anchorfall", "barnacle", "gullstrike", "inkcloud"]);
    state.hp = 47; state.gold = 203;
    state.relics = ["brasscompass", "widowveil"];
    state.potions = ["healpot", "blockpot"];
    state.reward = {
      nodeType: "elite", gold: 71,
      cards: ["leviathan", "stormledger", "tidalwrath"],
      relicId: "stormglass", potionId: null,
    };
    state.relics.push("stormglass");
    state.screen = "reward";
  } else if (shot === "boss") {
    sailToRow(state, 8); // the Admiral's anchorage
    growDeck(state, ["leviathan", "wallofwrecks", "finalentry", "quickcurrent", "barnacle",
      "venomtide", "anchorfall", "stormledger", "salvage"]);
    state.deck[10].upgraded = true;
    state.hp = 38; state.gold = 86;
    state.relics = ["brasscompass", "stormglass", "widowveil", "ironanchor"];
    state.potions = ["healpot", "firepot", "energypot"];
    state.stats.elites = 2; state.stats.kills = 17;
    startCombat(state, "boss");
    const combat = state.combat;
    const admiral = combat.enemies[0];
    admiral.hp = 104; admiral.patternIndex = 3; admiral.intent = currentIntent(admiral); // ⚔ 9×3
    admiral.status.poison = 6; admiral.status.vuln = 2;
    const minion = spawnEnemy(state.rng, "tollkeeper", 2);
    minion.hp = 19; minion.maxHp = 39;
    minion.patternIndex = 0; minion.intent = currentIntent(minion);
    combat.enemies.push(minion);
    combat.hand = [
      makeCardInstance("leviathan", true), makeCardInstance("wallofwrecks"),
      makeCardInstance("finalentry"), makeCardInstance("quickcurrent"),
      makeCardInstance("barnacle"),
    ];
    combat.energy = 3; combat.block = 13; combat.turn = 6;
    combat.powers.str = 2;
    combat.discardPile = [makeCardInstance("harpoon"), makeCardInstance("venomtide"), makeCardInstance("bulwark")];
    combat.log = ["The Drowned Admiral: Cannonade incoming!", "Played Venom Tide.", "— Turn 6 —"];
    state.screen = "combat";
  }
  state.events = [];
  state.floaters = [];
  return state;
}
