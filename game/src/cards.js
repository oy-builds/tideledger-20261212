// cards.js — the Tideledger card pool: every ledger entry, salvage trick and
// storm a tide-clerk can write into the book, plus relics and potions.
// A card is pure data; state.js interprets its `fx` effect bundle.

export const RARITY_ORDER = ["starter", "common", "uncommon", "rare"];

// fx keys understood by the combat engine:
//   dmg/hits   damage per hit and how many hits land
//   block      block gained        draw     cards drawn
//   energy     energy gained       poison   poison stacks applied
//   vuln/weak  status applied      str      Strength gained (permanent, this fight)
//   heal       HP restored         exhaust  card leaves the fight after use
//   blockDmg   damage equal to current block (times this multiplier)
//   poisonAll  poison to every enemy    dmgAll   damage to every enemy
//   weakAll    Weak to every enemy      retainBlock  block survives next turn
//   thorns     reflect damage when hit  regen    heal each turn
//   drawPerExhaust / energyPerExhaust   engine payoffs for exhausting cards
export const CARD_POOL = [
  // ---- starter deck staples ---------------------------------------------
  { id: "harpoon", name: "Harpoon Jab", cost: 1, type: "attack", rarity: "starter", target: "enemy", icon: "⚓",
    text: "Deal 6 damage.", fx: { dmg: 6 }, up: { text: "Deal 9 damage.", fx: { dmg: 9 } } },
  { id: "bulwark", name: "Driftwood Bulwark", cost: 1, type: "skill", rarity: "starter", target: "self", icon: "🛡",
    text: "Gain 5 Block.", fx: { block: 5 }, up: { text: "Gain 8 Block.", fx: { block: 8 } } },
  { id: "ledger", name: "Balance the Ledger", cost: 0, type: "skill", rarity: "starter", target: "self", icon: "📖",
    text: "Draw 1 card. Exhaust.", fx: { draw: 1, exhaust: true }, up: { text: "Draw 2 cards. Exhaust.", fx: { draw: 2, exhaust: true } } },

  // ---- common attacks ----------------------------------------------------
  { id: "gullstrike", name: "Gull Strike", cost: 1, type: "attack", rarity: "common", target: "enemy", icon: "🕊",
    text: "Deal 4 damage twice.", fx: { dmg: 4, hits: 2 }, up: { text: "Deal 6 damage twice.", fx: { dmg: 6, hits: 2 } } },
  { id: "saltcut", name: "Salt Cut", cost: 1, type: "attack", rarity: "common", target: "enemy", icon: "🧂",
    text: "Deal 5 damage. Apply 2 Poison.", fx: { dmg: 5, poison: 2 }, up: { text: "Deal 7 damage. Apply 3 Poison.", fx: { dmg: 7, poison: 3 } } },
  { id: "tollbell", name: "Toll Bell", cost: 2, type: "attack", rarity: "common", target: "all", icon: "🔔",
    text: "Deal 7 damage to ALL enemies.", fx: { dmgAll: 7 }, up: { text: "Deal 10 damage to ALL enemies.", fx: { dmgAll: 10 } } },
  { id: "keelhauling", name: "Keelhauling", cost: 1, type: "attack", rarity: "common", target: "enemy", icon: "🪢",
    text: "Deal 8 damage. Take 2 damage.", fx: { dmg: 8, selfDmg: 2 }, up: { text: "Deal 12 damage. Take 2 damage.", fx: { dmg: 12, selfDmg: 2 } } },
  { id: "riptide", name: "Riptide Slash", cost: 1, type: "attack", rarity: "common", target: "enemy", icon: "💧",
    text: "Deal 6 damage. Apply 1 Weak.", fx: { dmg: 6, weak: 1 }, up: { text: "Deal 9 damage. Apply 2 Weak.", fx: { dmg: 9, weak: 2 } } },

  // ---- common skills -----------------------------------------------------
  { id: "barnacle", name: "Barnacle Shell", cost: 1, type: "skill", rarity: "common", target: "self", icon: "🐚",
    text: "Gain 7 Block.", fx: { block: 7 }, up: { text: "Gain 10 Block.", fx: { block: 10 } } },
  { id: "secondwind", name: "Second Wind", cost: 1, type: "skill", rarity: "common", target: "self", icon: "💨",
    text: "Gain 4 Block. Draw 1 card.", fx: { block: 4, draw: 1 }, up: { text: "Gain 6 Block. Draw 2 cards.", fx: { block: 6, draw: 2 } } },
  { id: "inkcloud", name: "Ink Cloud", cost: 1, type: "skill", rarity: "common", target: "all", icon: "🦑",
    text: "Apply 1 Weak to ALL enemies. Gain 3 Block.", fx: { weakAll: 1, block: 3 }, up: { text: "Apply 2 Weak to ALL enemies. Gain 4 Block.", fx: { weakAll: 2, block: 4 } } },
  { id: "brine", name: "Brine Flask", cost: 0, type: "skill", rarity: "common", target: "enemy", icon: "🧪",
    text: "Apply 4 Poison. Exhaust.", fx: { poison: 4, exhaust: true }, up: { text: "Apply 7 Poison. Exhaust.", fx: { poison: 7, exhaust: true } } },
  { id: "salvage", name: "Salvage Dive", cost: 1, type: "skill", rarity: "common", target: "self", icon: "🤿",
    text: "Draw 2 cards. Exhaust.", fx: { draw: 2, exhaust: true }, up: { cost: 0, text: "Draw 2 cards. Exhaust.", fx: { draw: 2, exhaust: true } } },

  // ---- uncommon ----------------------------------------------------------
  { id: "anchorfall", name: "Anchorfall", cost: 2, type: "attack", rarity: "uncommon", target: "enemy", icon: "⚓",
    text: "Deal 14 damage. Apply 1 Vulnerable.", fx: { dmg: 14, vuln: 1 }, up: { text: "Deal 19 damage. Apply 2 Vulnerable.", fx: { dmg: 19, vuln: 2 } } },
  { id: "wallofwrecks", name: "Wall of Wrecks", cost: 2, type: "skill", rarity: "uncommon", target: "self", icon: "🚢",
    text: "Gain 13 Block.", fx: { block: 13 }, up: { text: "Gain 17 Block.", fx: { block: 17 } } },
  { id: "undertow", name: "Undertow", cost: 1, type: "attack", rarity: "uncommon", target: "enemy", icon: "🌀",
    text: "Deal damage equal to your Block.", fx: { blockDmg: 1 }, up: { text: "Deal damage equal to your Block twice over.", fx: { blockDmg: 2 } } },
  { id: "stormledger", name: "Storm Ledger", cost: 1, type: "power", rarity: "uncommon", target: "self", icon: "⛈",
    text: "Whenever you Exhaust a card, draw 1 card.", fx: { drawPerExhaust: 1 }, up: { cost: 0, text: "Whenever you Exhaust a card, draw 1 card.", fx: { drawPerExhaust: 1 } } },
  { id: "furnaceheart", name: "Furnace Heart", cost: 1, type: "power", rarity: "uncommon", target: "self", icon: "🔥",
    text: "Whenever you Exhaust a card, gain 1 Energy.", fx: { energyPerExhaust: 1 }, up: { cost: 0, text: "Whenever you Exhaust a card, gain 1 Energy.", fx: { energyPerExhaust: 1 } } },
  { id: "venomtide", name: "Venom Tide", cost: 1, type: "skill", rarity: "uncommon", target: "all", icon: "☠",
    text: "Apply 3 Poison to ALL enemies.", fx: { poisonAll: 3 }, up: { text: "Apply 5 Poison to ALL enemies.", fx: { poisonAll: 5 } } },
  { id: "moonwater", name: "Moonwater Draught", cost: 1, type: "skill", rarity: "uncommon", target: "self", icon: "🌙",
    text: "Heal 6 HP. Exhaust.", fx: { heal: 6, exhaust: true }, up: { text: "Heal 10 HP. Exhaust.", fx: { heal: 10, exhaust: true } } },
  { id: "crowspick", name: "Crow's Pick", cost: 0, type: "attack", rarity: "uncommon", target: "enemy", icon: "🐦",
    text: "Deal 3 damage. Draw 1 card.", fx: { dmg: 3, draw: 1 }, up: { text: "Deal 5 damage. Draw 1 card.", fx: { dmg: 5, draw: 1 } } },
  { id: "ironkeel", name: "Iron Keel", cost: 1, type: "power", rarity: "uncommon", target: "self", icon: "⚙",
    text: "Your Block no longer expires at end of turn.", fx: { retainBlock: true }, up: { cost: 0, text: "Your Block no longer expires at end of turn.", fx: { retainBlock: true } } },
  { id: "spikedshell", name: "Spiked Shell", cost: 1, type: "power", rarity: "uncommon", target: "self", icon: "🦔",
    text: "Gain 3 Thorns. Attackers take 3 damage.", fx: { thorns: 3 }, up: { text: "Gain 5 Thorns. Attackers take 5 damage.", fx: { thorns: 5 } } },
  { id: "quickcurrent", name: "Quick Current", cost: 0, type: "skill", rarity: "uncommon", target: "self", icon: "🏄",
    text: "Gain 1 Energy. Exhaust.", fx: { energy: 1, exhaust: true }, up: { text: "Gain 2 Energy. Exhaust.", fx: { energy: 2, exhaust: true } } },

  // ---- rare --------------------------------------------------------------
  { id: "leviathan", name: "Leviathan's Due", cost: 3, type: "attack", rarity: "rare", target: "enemy", icon: "🐋",
    text: "Deal 24 damage. Apply 2 Vulnerable.", fx: { dmg: 24, vuln: 2 }, up: { text: "Deal 32 damage. Apply 3 Vulnerable.", fx: { dmg: 32, vuln: 3 } } },
  { id: "drownbell", name: "The Drowning Bell", cost: 2, type: "attack", rarity: "rare", target: "all", icon: "🛎",
    text: "Deal 12 damage to ALL enemies. Apply 2 Weak to ALL.", fx: { dmgAll: 12, weakAll: 2 }, up: { text: "Deal 16 damage to ALL enemies. Apply 3 Weak to ALL.", fx: { dmgAll: 16, weakAll: 3 } } },
  { id: "tidalwrath", name: "Tidal Wrath", cost: 2, type: "attack", rarity: "rare", target: "enemy", icon: "🌊",
    text: "Deal 5 damage 4 times.", fx: { dmg: 5, hits: 4 }, up: { text: "Deal 7 damage 4 times.", fx: { dmg: 7, hits: 4 } } },
  { id: "goldensalvage", name: "Golden Salvage", cost: 1, type: "skill", rarity: "rare", target: "self", icon: "👑",
    text: "Gain 2 Energy. Draw 2 cards. Exhaust.", fx: { energy: 2, draw: 2, exhaust: true }, up: { cost: 0, text: "Gain 2 Energy. Draw 2 cards. Exhaust.", fx: { energy: 2, draw: 2, exhaust: true } } },
  { id: "seawitch", name: "Sea-Witch's Bargain", cost: 1, type: "power", rarity: "rare", target: "self", icon: "🧙",
    text: "Gain 2 Strength. Attacks deal +2 damage.", fx: { str: 2 }, up: { text: "Gain 3 Strength. Attacks deal +3 damage.", fx: { str: 3 } } },
  { id: "pearlheart", name: "Pearl Heart", cost: 2, type: "power", rarity: "rare", target: "self", icon: "🦪",
    text: "Regenerate 3 HP at the start of each turn.", fx: { regen: 3 }, up: { cost: 1, text: "Regenerate 3 HP at the start of each turn.", fx: { regen: 3 } } },
  { id: "finalentry", name: "The Final Entry", cost: 2, type: "attack", rarity: "rare", target: "enemy", icon: "✍",
    text: "Deal 10 damage. Double its Poison.", fx: { dmg: 10, doublePoison: true }, up: { text: "Deal 14 damage. Double its Poison.", fx: { dmg: 14, doublePoison: true } } },
];

export const cardById = (id) => CARD_POOL.find((c) => c.id === id);

// A deck entry is a tiny instance: which card, and whether it is upgraded.
export const makeCardInstance = (id, upgraded = false) => ({ id, upgraded });

// Resolve an instance to the numbers the player actually sees and plays.
export function resolveCard(instance) {
  const base = cardById(instance.id);
  if (!instance.upgraded || !base.up) return { ...base, upgraded: false };
  return {
    ...base,
    upgraded: true,
    name: base.name + "+",
    cost: base.up.cost ?? base.cost,
    text: base.up.text ?? base.text,
    fx: base.up.fx ?? base.fx,
  };
}

export function starterDeck() {
  return [
    ...Array.from({ length: 4 }, () => makeCardInstance("harpoon")),
    ...Array.from({ length: 4 }, () => makeCardInstance("bulwark")),
    makeCardInstance("ledger"),
    makeCardInstance("saltcut"),
  ];
}

// Archetypes hiding in the pool: exhaust engines (Storm Ledger, Furnace
// Heart), poison stacking (Venom Tide into The Final Entry), block as a
// weapon (Wall of Wrecks into Undertow), multi-hit Strength (Tidal Wrath).
//
// Reward/shop draw: weighted by rarity, never starter cards, no repeats.
export function rollCardChoices(rng, count, rarityBoost = 0) {
  const pool = CARD_POOL.filter((c) => c.rarity !== "starter");
  const weight = (c) =>
    c.rarity === "rare" ? 6 + rarityBoost * 4 :
    c.rarity === "uncommon" ? 32 : 62;
  const chosen = [];
  while (chosen.length < count && pool.length) {
    let total = pool.reduce((sum, c) => sum + weight(c), 0);
    let roll = rng() * total;
    let idx = 0;
    while (idx < pool.length - 1 && roll > weight(pool[idx])) { roll -= weight(pool[idx]); idx++; }
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

export const RELIC_POOL = [
  { id: "brasscompass", name: "Brass Compass", icon: "🧭", text: "Start each combat with 6 Block." },
  { id: "gullfeather", name: "Gull Feather", icon: "🪶", text: "Draw 1 extra card on turn 1." },
  { id: "saltpouch", name: "Salt Pouch", icon: "🧂", text: "Enemies start combat with 2 Poison." },
  { id: "tidecoin", name: "Tide Coin", icon: "🪙", text: "Gain 25% more gold from combat." },
  { id: "barnaclecharm", name: "Barnacle Charm", icon: "🐚", text: "Gain 2 Block at the start of each turn." },
  { id: "stormglass", name: "Storm Glass", icon: "🔮", text: "Start each combat with 1 extra Energy." },
  { id: "widowveil", name: "Widow's Veil", icon: "🕸", text: "Heal 4 HP after each combat." },
  { id: "ironanchor", name: "Iron Anchor", icon: "⚓", text: "Start each combat with 1 Strength." },
  { id: "pearlrosary", name: "Pearl Rosary", icon: "📿", text: "Max HP +12. Heal 12 now." },
  { id: "drownedkey", name: "Drowned Key", icon: "🗝", text: "Card rewards offer 4 choices instead of 3." },
];
export const relicById = (id) => RELIC_POOL.find((r) => r.id === id);

export const POTION_POOL = [
  { id: "healpot", name: "Moonwater Potion", icon: "🧴", text: "Heal 12 HP.", fx: { heal: 12 } },
  { id: "firepot", name: "Greek Fire", icon: "🔥", text: "Deal 14 damage to a random enemy.", fx: { dmgRandom: 14 } },
  { id: "energypot", name: "Storm Draught", icon: "⚡", text: "Gain 2 Energy this turn.", fx: { energy: 2 } },
  { id: "blockpot", name: "Shellskin Tonic", icon: "🛡", text: "Gain 12 Block.", fx: { block: 12 } },
];
export const potionById = (id) => POTION_POOL.find((p) => p.id === id);
