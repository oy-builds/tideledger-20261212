// enemies.js — the drowned coast's inhabitants: toll-keepers who never
// stopped collecting, reef beasts, and the thing that rings the last bell.
// Each enemy is data: a silhouette kind for render.js, an HP band, and a
// repeating intent pattern the player can read and plan around.

// Intent kinds: attack (amt damage, hits times), defend (amt block),
// buff (gain amt Strength), debuff (apply status to the player),
// poison (stacks on the player), summon (call a minion), charge (telegraph).
export const ENEMY_POOL = [
  { id: "tollkeeper", name: "Drowned Toll-Keeper", kind: "keeper", tier: "normal", hp: [28, 34],
    blurb: "Still collecting. The coins are barnacles now.",
    pattern: [
      { kind: "attack", amt: 6, label: "Toll Strike" },
      { kind: "defend", amt: 8, label: "Ledger Shield" },
      { kind: "attack", amt: 9, label: "Exact Change" },
    ] },
  { id: "reefcrab", name: "Reefback Crab", kind: "crab", tier: "normal", hp: [20, 26],
    blurb: "Its shell is a drowned chapel roof.",
    pattern: [
      { kind: "defend", amt: 9, label: "Shell Up" },
      { kind: "attack", amt: 5, hits: 2, label: "Twin Claws" },
      { kind: "attack", amt: 8, label: "Crush" },
    ] },
  { id: "gullwraith", name: "Gull Wraith", kind: "gull", tier: "normal", hp: [24, 30],
    blurb: "It screams in a dead harbourmaster's voice.",
    pattern: [
      { kind: "debuff", status: "weak", amt: 1, label: "Screech" },
      { kind: "attack", amt: 7, label: "Dive Peck" },
      { kind: "attack", amt: 4, hits: 2, label: "Flurry" },
    ] },
  { id: "jellypriest", name: "Jellyfish Priest", kind: "jelly", tier: "normal", hp: [24, 30],
    blurb: "It blesses the tide. The blessing stings.",
    pattern: [
      { kind: "poison", amt: 3, label: "Stinging Blessing" },
      { kind: "attack", amt: 6, label: "Tentacle Lash" },
      { kind: "buff", amt: 2, label: "Deep Prayer" },
    ] },
  { id: "hullghoul", name: "Hull Ghoul", kind: "ghoul", tier: "normal", hp: [30, 38],
    blurb: "It lives in the ribs of a wreck and wears the crew.",
    pattern: [
      { kind: "attack", amt: 9, label: "Rib Rake" },
      { kind: "debuff", status: "vuln", amt: 1, label: "Splinter Curse" },
      { kind: "attack", amt: 7, label: "Gnaw" },
    ] },
  { id: "lanternfish", name: "Lantern Angler", kind: "angler", tier: "normal", hp: [22, 28],
    blurb: "Follow the light, it whispers. Don't.",
    pattern: [
      { kind: "attack", amt: 6, label: "Snap" },
      { kind: "charge", label: "Luring Glow" },
      { kind: "attack", amt: 14, label: "Devour" },
    ] },
  { id: "siren", name: "Silt Siren", kind: "siren", tier: "elite", hp: [62, 72],
    blurb: "Her song is a shipping forecast for your death.",
    pattern: [
      { kind: "debuff", status: "weak", amt: 2, label: "Drowning Song" },
      { kind: "attack", amt: 9, hits: 2, label: "Riptide Claws" },
      { kind: "buff", amt: 3, label: "High Tide" },
      { kind: "attack", amt: 14, label: "Maelstrom" },
    ] },
  { id: "bellwarden", name: "Warden of Bells", kind: "warden", tier: "elite", hp: [72, 82],
    blurb: "Every bell it rings is a ship that didn't come home.",
    pattern: [
      { kind: "attack", amt: 12, label: "Bell Toll" },
      { kind: "defend", amt: 14, label: "Bronze Mantle" },
      { kind: "summon", summon: "gullwraith", label: "Call the Gulls" },
      { kind: "attack", amt: 8, hits: 3, label: "Peal of Ruin" },
    ] },
  { id: "leviathanspawn", name: "Leviathan Spawn", kind: "leviathan", tier: "elite", hp: [66, 76],
    blurb: "A calf. Its mother is the weather.",
    pattern: [
      { kind: "charge", label: "Inhale the Sea" },
      { kind: "attack", amt: 18, label: "Tidal Slam" },
      { kind: "attack", amt: 10, label: "Tail Sweep" },
      { kind: "poison", amt: 4, label: "Brackish Spume" },
    ] },
  { id: "admiral", name: "The Drowned Admiral", kind: "admiral", tier: "boss", hp: [118, 118],
    blurb: "He went down with his fleet. The fleet reports for duty still.",
    pattern: [
      { kind: "attack", amt: 12, label: "Broadside Order" },
      { kind: "summon", summon: "tollkeeper", label: "Muster the Drowned" },
      { kind: "debuff", status: "vuln", amt: 2, label: "Marked for Salvage" },
      { kind: "attack", amt: 8, hits: 3, label: "Cannonade" },
      { kind: "buff", amt: 3, label: "Raise the Colours" },
      { kind: "attack", amt: 20, label: "Final Broadside" },
    ] },
];

export const enemyById = (id) => ENEMY_POOL.find((e) => e.id === id);

// Balance note: normal foes are tuned so a starter deck wins early rooms
// while bleeding a little; elites and the Admiral demand a built deck,
// potions and relics. A crude greedy bot wins roughly 1 run in 20.
//
// Which encounters can appear, by node type and how deep the run has gone.
export function rollEncounter(rng, nodeType, floor) {
  const normals = ENEMY_POOL.filter((e) => e.tier === "normal");
  const elites = ENEMY_POOL.filter((e) => e.tier === "elite");
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  if (nodeType === "boss") return ["admiral"];
  if (nodeType === "elite") return [pick(elites).id];
  // Ordinary rooms grow teeth as the coast deepens.
  const count = floor <= 1 ? 1 + Math.floor(rng() * 2) : 2 + (rng() < 0.35 ? 1 : 0);
  return Array.from({ length: count }, () => pick(normals).id);
}

// Instantiate a living enemy: rolled HP, pattern offset so packs desync.
export function spawnEnemy(rng, id, uid) {
  const def = enemyById(id);
  const hp = def.hp[0] + Math.floor(rng() * (def.hp[1] - def.hp[0] + 1));
  return {
    uid, defId: id, name: def.name, kind: def.kind, tier: def.tier, blurb: def.blurb,
    hp, maxHp: hp, block: 0,
    status: { poison: 0, vuln: 0, weak: 0, str: 0 },
    patternIndex: Math.floor(rng() * def.pattern.length),
    intent: null,
  };
}

// The move an enemy will make when its turn comes — shown to the player.
export function currentIntent(enemy) {
  const def = enemyById(enemy.defId);
  return def.pattern[enemy.patternIndex % def.pattern.length];
}

export function advanceIntent(enemy) {
  enemy.patternIndex += 1;
  enemy.intent = currentIntent(enemy);
}

// Human-readable intent badge: icon, verb and the number that matters.
export function describeIntent(enemy) {
  const move = enemy.intent ?? currentIntent(enemy);
  const str = enemy.status.str;
  switch (move.kind) {
    case "attack": {
      const per = Math.max(0, move.amt + str);
      const shown = enemy.status.weak > 0 ? Math.floor(per * 0.75) : per;
      return { icon: "⚔", text: move.hits > 1 ? `${shown}×${move.hits}` : `${shown}`, label: move.label, danger: shown * (move.hits ?? 1) };
    }
    case "defend": return { icon: "🛡", text: `${move.amt}`, label: move.label, danger: 0 };
    case "buff": return { icon: "⬆", text: `+${move.amt} STR`, label: move.label, danger: 0 };
    case "debuff": return { icon: "⬇", text: move.status === "weak" ? `Weak ${move.amt}` : `Vuln ${move.amt}`, label: move.label, danger: 0 };
    case "poison": return { icon: "☠", text: `Poison ${move.amt}`, label: move.label, danger: 0 };
    case "summon": return { icon: "✦", text: "Summon", label: move.label, danger: 0 };
    case "charge": return { icon: "◉", text: "Charging…", label: move.label, danger: 0 };
    default: return { icon: "?", text: "", label: move.label ?? "", danger: 0 };
  }
}
