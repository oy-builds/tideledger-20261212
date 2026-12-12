// state.js — the run itself: one tide-clerk, one ledger, one drowned coast.
// Owns the seeded RNG, the combat state machine (draw, play, intents,
// statuses, exhaust), rewards, shops, rest sites, events and scoring.
// Rendering lives in render.js; this file never touches the DOM.

import {
  starterDeck, resolveCard, rollCardChoices, makeCardInstance,
  RELIC_POOL, POTION_POOL, relicById, potionById,
} from "./cards.js";
import { rollEncounter, spawnEnemy, currentIntent, advanceIntent } from "./enemies.js";
import { generateCoastMap, reachableRooms } from "./map.js";

// Deterministic RNG (mulberry32) so a seed always charts the same coast.
export function seededRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleInPlace(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function newRun(seed = Math.floor(Math.random() * 900000) + 100000) {
  const rng = seededRng(seed);
  return {
    seed, rng,
    screen: "title",
    hp: 80, maxHp: 80, gold: 99,
    deck: starterDeck(),
    relics: [], potions: ["healpot"],
    map: generateCoastMap(rng),
    currentUid: null, path: [],
    combat: null, reward: null, shop: null, event: null, treasure: null,
    overlay: null, message: "", floaters: [], events: [],
    hitUid: null, playerHit: false,
    stats: { kills: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0 },
    bossDefeated: false, pendingWeak: 0,
  };
}

export const hasRelic = (state, id) => state.relics.includes(id);
export const currentFloor = (state) =>
  state.currentUid === null ? 0 : state.map.byUid.get(state.currentUid).row + 1;

function logLine(state, text) {
  if (state.combat) {
    state.combat.log.unshift(text);
    state.combat.log = state.combat.log.slice(0, 5);
  }
}
function addFloater(state, target, text, cls = "") {
  state.floaters.push({ target, text, cls });
}
function emit(state, sound) { state.events.push(sound); }

// ------------------------------------------------------------------ combat

export function startCombat(state, nodeType) {
  const rng = state.rng;
  const floor = currentFloor(state);
  const enemyIds = rollEncounter(rng, nodeType, floor);
  const enemies = enemyIds.map((id, i) => spawnEnemy(rng, id, i + 1));
  for (const enemy of enemies) {
    enemy.intent = currentIntent(enemy);
    if (hasRelic(state, "saltpouch")) enemy.status.poison += 2;
  }
  state.combat = {
    nodeType, enemies,
    drawPile: shuffleInPlace(rng, [...state.deck]),
    hand: [], discardPile: [], exhaustPile: [],
    energy: 3, maxEnergy: 3,
    block: hasRelic(state, "brasscompass") ? 6 : 0,
    turn: 1, selected: null,
    powers: {
      drawPerExhaust: 0, energyPerExhaust: 0, retainBlock: false,
      thorns: 0, regen: 0, str: hasRelic(state, "ironanchor") ? 1 : 0,
    },
    status: { poison: 0, vuln: 0, weak: state.pendingWeak ?? 0 },
    log: [],
  };
  if (hasRelic(state, "stormglass")) state.combat.energy += 1;
  state.pendingWeak = 0; // the shrine's curse is spent entering this fight
  drawCards(state, 5 + (hasRelic(state, "gullfeather") ? 1 : 0));
  state.screen = "combat";
  logLine(state, nodeType === "boss" ? "The Admiral rises from the anchorage!" : "The tide brings company…");
  emit(state, "bell");
}

export function drawCards(state, count) {
  const combat = state.combat;
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= 10) return;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = shuffleInPlace(state.rng, combat.discardPile);
      combat.discardPile = [];
      logLine(state, "Discard shuffled back into the ledger.");
    }
    combat.hand.push(combat.drawPile.pop());
    emit(state, "drawCard");
  }
}

// Damage after Strength, Weak and Vulnerable — one place, no surprises.
export function modifiedDamage(base, attackerStatus, defenderStatus) {
  let dmg = base + (attackerStatus?.str ?? 0);
  if (attackerStatus?.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defenderStatus?.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

function damageEnemy(state, enemy, rawAmount, { ignoreBlock = false } = {}) {
  if (enemy.hp <= 0) return 0;
  let amount = rawAmount;
  if (!ignoreBlock && enemy.block > 0) {
    const absorbed = Math.min(enemy.block, amount);
    enemy.block -= absorbed;
    amount -= absorbed;
    if (absorbed > 0) addFloater(state, enemy.uid, `🛡${absorbed}`, "blocked");
    if (enemy.block === 0 && absorbed > 0) emit(state, "blockShatter");
  }
  enemy.hp -= amount;
  state.stats.damageDealt += amount;
  state.hitUid = enemy.uid;
  addFloater(state, enemy.uid, `-${amount}`, amount >= 15 ? "crit" : "damage");
  emit(state, amount >= 15 ? "heavyHit" : "hitEnemy");
  if (enemy.hp <= 0) {
    state.stats.kills += 1;
    logLine(state, `${enemy.name} sinks beneath the tide.`);
  }
  return amount;
}

function damagePlayer(state, rawAmount, { ignoreBlock = false } = {}) {
  const combat = state.combat;
  let amount = rawAmount;
  if (!ignoreBlock && combat.block > 0) {
    const absorbed = Math.min(combat.block, amount);
    combat.block -= absorbed;
    amount -= absorbed;
    if (absorbed > 0) addFloater(state, "player", `🛡${absorbed}`, "blocked");
    if (combat.block === 0 && absorbed > 0) emit(state, "blockShatter");
  }
  if (amount > 0) {
    state.hp -= amount;
    state.playerHit = true;
    addFloater(state, "player", `-${amount}`, "hurt");
    emit(state, "hurt");
  }
  if (state.hp <= 0) {
    state.hp = 0;
    state.screen = "death";
    emit(state, "defeat");
  }
  return amount;
}

const livingEnemies = (state) => state.combat.enemies.filter((e) => e.hp > 0);

// Play the card at handIndex. Targeted cards need a living enemy uid;
// self/all cards ignore it. Returns true when the card was played.
export function playCard(state, handIndex, targetUid = null) {
  const combat = state.combat;
  if (!combat || state.screen !== "combat") return false;
  const instance = combat.hand[handIndex];
  if (!instance) return false;
  const card = resolveCard(instance);
  if (card.cost > combat.energy) { state.message = "Not enough Energy!"; return false; }
  const target = card.target === "enemy"
    ? livingEnemies(state).find((e) => e.uid === targetUid) ?? (livingEnemies(state).length === 1 ? livingEnemies(state)[0] : null)
    : null;
  if (card.target === "enemy" && !target) { combat.selected = handIndex; return false; }

  combat.energy -= card.cost;
  combat.hand.splice(handIndex, 1);
  combat.selected = null;
  state.stats.cardsPlayed += 1;
  emit(state, "playCard");
  applyCardEffects(state, card, target);

  if (card.type === "power") {
    combat.exhaustPile.push(instance); // powers stay in play, out of the deck
  } else if (card.fx.exhaust) {
    exhaustCard(state, instance);
  } else {
    combat.discardPile.push(instance);
  }
  checkCombatEnd(state);
  return true;
}

function exhaustCard(state, instance) {
  const combat = state.combat;
  combat.exhaustPile.push(instance);
  if (combat.powers.drawPerExhaust) drawCards(state, combat.powers.drawPerExhaust);
  if (combat.powers.energyPerExhaust) {
    combat.energy += combat.powers.energyPerExhaust;
    addFloater(state, "player", `+${combat.powers.energyPerExhaust}⚡`, "energy");
  }
}

function applyCardEffects(state, card, target) {
  const combat = state.combat;
  const fx = card.fx;
  const playerStatus = { str: combat.powers.str, weak: combat.status.weak };
  if (fx.dmg && target) {
    const hits = fx.hits ?? 1;
    for (let i = 0; i < hits && target.hp > 0; i++) {
      damageEnemy(state, target, modifiedDamage(fx.dmg, playerStatus, target.status));
    }
  }
  if (fx.blockDmg && target) {
    damageEnemy(state, target, modifiedDamage(combat.block * fx.blockDmg, { str: 0, weak: combat.status.weak }, target.status));
  }
  if (fx.dmgAll) {
    for (const enemy of livingEnemies(state)) {
      damageEnemy(state, enemy, modifiedDamage(fx.dmgAll, playerStatus, enemy.status));
    }
  }
  if (fx.doublePoison && target) target.status.poison *= 2;
  if (fx.poison && target) { target.status.poison += fx.poison; addFloater(state, target.uid, `☠${fx.poison}`, "poison"); }
  if (fx.poisonAll) for (const e of livingEnemies(state)) { e.status.poison += fx.poisonAll; addFloater(state, e.uid, `☠${fx.poisonAll}`, "poison"); }
  if (fx.vuln && target) { target.status.vuln += fx.vuln; addFloater(state, target.uid, "Vulnerable", "debuff"); }
  if (fx.weak && target) { target.status.weak += fx.weak; addFloater(state, target.uid, "Weak", "debuff"); }
  if (fx.weakAll) for (const e of livingEnemies(state)) e.status.weak += fx.weakAll;
  if (fx.block) { combat.block += fx.block; addFloater(state, "player", `+${fx.block}🛡`, "block"); emit(state, "blockGain"); }
  if (fx.draw) drawCards(state, fx.draw);
  if (fx.energy) { combat.energy += fx.energy; addFloater(state, "player", `+${fx.energy}⚡`, "energy"); }
  if (fx.heal) healPlayer(state, fx.heal);
  if (fx.selfDmg) damagePlayer(state, fx.selfDmg, { ignoreBlock: true });
  if (fx.str) { combat.powers.str += fx.str; addFloater(state, "player", `+${fx.str} STR`, "buff"); }
  if (fx.thorns) combat.powers.thorns += fx.thorns;
  if (fx.regen) combat.powers.regen += fx.regen;
  if (fx.retainBlock) combat.powers.retainBlock = true;
  if (fx.drawPerExhaust) combat.powers.drawPerExhaust += fx.drawPerExhaust;
  if (fx.energyPerExhaust) combat.powers.energyPerExhaust += fx.energyPerExhaust;
  logLine(state, `Played ${card.name}.`);
}

export function healPlayer(state, amount) {
  const healed = Math.min(amount, state.maxHp - state.hp);
  state.hp += healed;
  if (healed > 0) { addFloater(state, "player", `+${healed} HP`, "heal"); emit(state, "heal"); }
  return healed;
}

export function usePotion(state, potionIndex) {
  if (state.screen !== "combat" || !state.combat) return false;
  const id = state.potions[potionIndex];
  if (!id) return false;
  const potion = potionById(id);
  state.potions.splice(potionIndex, 1);
  if (potion.fx.heal) healPlayer(state, potion.fx.heal);
  if (potion.fx.energy) state.combat.energy += potion.fx.energy;
  if (potion.fx.block) state.combat.block += potion.fx.block;
  if (potion.fx.dmgRandom) {
    const targets = livingEnemies(state);
    if (targets.length) damageEnemy(state, targets[Math.floor(state.rng() * targets.length)], potion.fx.dmgRandom);
  }
  logLine(state, `Drank ${potion.name}.`);
  checkCombatEnd(state);
  return true;
}

// End the player's turn: discard the hand, then every living enemy acts
// on the intent it has been showing, then a fresh turn begins.
export function endTurn(state) {
  const combat = state.combat;
  if (!combat || state.screen !== "combat") return;
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  combat.selected = null;

  for (const enemy of livingEnemies(state)) {
    if (state.screen !== "combat") return; // the clerk died mid-volley
    // Poison bites at the start of the victim's turn, then fades by one.
    if (enemy.status.poison > 0) {
      damageEnemy(state, enemy, enemy.status.poison, { ignoreBlock: true });
      emit(state, "poisonTick");
      enemy.status.poison -= 1;
      if (enemy.hp <= 0) continue;
    }
    enemy.block = 0; // last turn's guard expires as it acts
    executeIntent(state, enemy);
    advanceIntent(enemy);
    if (enemy.status.vuln > 0) enemy.status.vuln -= 1;
    if (enemy.status.weak > 0) enemy.status.weak -= 1;
  }
  if (checkCombatEnd(state)) return;
  if (state.screen !== "combat") return;

  // --- new player turn ----------------------------------------------------
  combat.turn += 1;
  if (combat.status.poison > 0) {
    damagePlayer(state, combat.status.poison, { ignoreBlock: true });
    combat.status.poison -= 1;
    if (state.screen !== "combat") return;
  }
  if (!combat.powers.retainBlock) combat.block = 0;
  if (hasRelic(state, "barnaclecharm")) combat.block += 2;
  if (combat.powers.regen) healPlayer(state, combat.powers.regen);
  if (combat.status.vuln > 0) combat.status.vuln -= 1;
  if (combat.status.weak > 0) combat.status.weak -= 1;
  combat.energy = combat.maxEnergy;
  drawCards(state, 5);
  logLine(state, `— Turn ${combat.turn} —`);
}

function executeIntent(state, enemy) {
  const combat = state.combat;
  const move = enemy.intent ?? currentIntent(enemy);
  logLine(state, `${enemy.name}: ${move.label}.`);
  switch (move.kind) {
    case "attack": {
      const hits = move.hits ?? 1;
      for (let i = 0; i < hits && state.hp > 0; i++) {
        damagePlayer(state, modifiedDamage(move.amt, enemy.status, combat.status));
        if (combat.powers.thorns > 0 && enemy.hp > 0) {
          damageEnemy(state, enemy, combat.powers.thorns, { ignoreBlock: true });
        }
      }
      break;
    }
    case "defend": enemy.block += move.amt; addFloater(state, enemy.uid, `+${move.amt}🛡`, "block"); break;
    case "buff": enemy.status.str += move.amt; addFloater(state, enemy.uid, `+${move.amt} STR`, "buff"); break;
    case "debuff":
      combat.status[move.status] += move.amt;
      addFloater(state, "player", move.status === "weak" ? "Weak!" : "Vulnerable!", "debuff");
      break;
    case "poison":
      combat.status.poison += move.amt;
      addFloater(state, "player", `☠${move.amt}`, "poison");
      break;
    case "summon": {
      if (livingEnemies(state).length < 3) {
        const uid = Math.max(...combat.enemies.map((e) => e.uid)) + 1;
        const minion = spawnEnemy(state.rng, move.summon, uid);
        minion.intent = currentIntent(minion);
        combat.enemies.push(minion);
        logLine(state, `${minion.name} clambers aboard!`);
      }
      break;
    }
    case "charge": addFloater(state, enemy.uid, "◉ charging…", "debuff"); break;
  }
}

// Returns true when the fight is over (reward or victory screen shown).
export function checkCombatEnd(state) {
  if (!state.combat || state.screen !== "combat") return false;
  if (livingEnemies(state).length > 0) return false;
  const nodeType = state.combat.nodeType;
  if (nodeType === "boss") {
    state.bossDefeated = true;
    state.screen = "victory";
    emit(state, "victory");
    return true;
  }
  if (nodeType === "elite") state.stats.elites += 1;
  if (hasRelic(state, "widowveil")) healPlayer(state, 4);
  let gold = nodeType === "elite" ? 55 + Math.floor(state.rng() * 30) : 18 + Math.floor(state.rng() * 22);
  if (hasRelic(state, "tidecoin")) gold = Math.floor(gold * 1.25);
  state.gold += gold;
  state.stats.goldEarned += gold;
  const choiceCount = hasRelic(state, "drownedkey") ? 4 : 3;
  state.reward = {
    nodeType, gold,
    cards: rollCardChoices(state.rng, choiceCount, nodeType === "elite" ? 1 : 0).map((c) => c.id),
    relicId: nodeType === "elite" ? rollRelic(state) : null,
    potionId: state.rng() < 0.35 && state.potions.length < 3
      ? POTION_POOL[Math.floor(state.rng() * POTION_POOL.length)].id : null,
  };
  if (state.reward.relicId) grantRelic(state, state.reward.relicId);
  if (state.reward.potionId) state.potions.push(state.reward.potionId);
  state.combat = null;
  state.screen = "reward";
  emit(state, "coin");
  return true;
}

export function rollRelic(state) {
  const unowned = RELIC_POOL.filter((r) => !state.relics.includes(r.id));
  if (!unowned.length) return null;
  return unowned[Math.floor(state.rng() * unowned.length)].id;
}

export function grantRelic(state, relicId) {
  if (!relicId || state.relics.includes(relicId)) return;
  state.relics.push(relicId);
  if (relicId === "pearlrosary") { state.maxHp += 12; healPlayer(state, 12); }
  state.message = `Relic claimed: ${relicById(relicId).name}`;
}

// ---------------------------------------------------------------- map flow

// Sail to a reachable room and open whatever waits there.
export function chooseRoom(state, uid) {
  if (!reachableRooms(state.map, state.currentUid).includes(uid)) return false;
  const node = state.map.byUid.get(uid);
  node.visited = true;
  state.currentUid = uid;
  state.path.push(uid);
  state.message = "";
  emit(state, "selectNode");
  switch (node.type) {
    case "battle": case "elite": case "boss": startCombat(state, node.type); break;
    case "shop": openShop(state); break;
    case "rest": state.screen = "rest"; break;
    case "event": openEvent(state); break;
    case "treasure": openTreasure(state); break;
  }
  return true;
}

export function returnToMap(state) {
  state.reward = null; state.shop = null; state.event = null; state.treasure = null;
  state.overlay = null;
  state.screen = "map";
}

export function claimRewardCard(state, cardId) {
  if (cardId) {
    state.deck.push(makeCardInstance(cardId));
    state.message = `${resolveCard(makeCardInstance(cardId)).name} added to your deck.`;
  }
  returnToMap(state);
}

// -------------------------------------------------------------------- shop

const CARD_PRICE = { common: 45, uncommon: 75, rare: 135, starter: 30 };

export function openShop(state) {
  const cards = rollCardChoices(state.rng, 4, 0).map((c) => ({
    id: c.id, price: CARD_PRICE[c.rarity] + Math.floor(state.rng() * 12), sold: false,
  }));
  const relicId = rollRelic(state);
  const potion = POTION_POOL[Math.floor(state.rng() * POTION_POOL.length)];
  state.shop = {
    cards,
    relic: relicId ? { id: relicId, price: 150, sold: false } : null,
    potion: { id: potion.id, price: 42, sold: false },
    removePrice: 75, removed: false,
  };
  state.screen = "shop";
}

export function buyShopItem(state, kind, index = 0) {
  const shop = state.shop;
  if (!shop) return false;
  const spend = (price) => {
    if (state.gold < price) { state.message = "Not enough gold."; return false; }
    state.gold -= price; emit(state, "coin"); return true;
  };
  if (kind === "card") {
    const item = shop.cards[index];
    if (!item || item.sold || !spend(item.price)) return false;
    item.sold = true;
    state.deck.push(makeCardInstance(item.id));
  } else if (kind === "relic") {
    if (!shop.relic || shop.relic.sold || !spend(shop.relic.price)) return false;
    shop.relic.sold = true;
    grantRelic(state, shop.relic.id);
  } else if (kind === "potion") {
    if (shop.potion.sold || state.potions.length >= 3 || !spend(shop.potion.price)) return false;
    shop.potion.sold = true;
    state.potions.push(shop.potion.id);
  }
  return true;
}

export function removeCardAtShop(state, deckIndex) {
  const shop = state.shop;
  if (!shop || shop.removed || state.gold < shop.removePrice) return false;
  state.gold -= shop.removePrice;
  const [removed] = state.deck.splice(deckIndex, 1);
  shop.removed = true;
  state.overlay = null;
  state.message = `Struck ${resolveCard(removed).name} from the ledger.`;
  emit(state, "coin");
  return true;
}

// ------------------------------------------------------- rest / event / loot

export function restHeal(state) {
  healPlayer(state, Math.floor(state.maxHp * 0.3));
  returnToMap(state);
}

export function restUpgrade(state, deckIndex) {
  const instance = state.deck[deckIndex];
  if (!instance || instance.upgraded) return false;
  instance.upgraded = true;
  state.message = `${resolveCard(instance).name} — the ink dries stronger.`;
  returnToMap(state);
  return true;
}

export const EVENT_TABLE = [
  {
    id: "shrine", title: "Shrine of the Ninth Wave", icon: "🌊",
    body: "A shrine of ship-timber and pearl. The offering bowl holds seawater that never spills, however the deck tilts.",
    choices: [
      { label: "Offer 30 gold", detail: "Gain a random relic." },
      { label: "Drink the seawater", detail: "Heal 14 HP, but gain a curse of Weak… (start next fight Weak 1)." },
      { label: "Sail on", detail: "Nothing happens." },
    ],
  },
  {
    id: "wreck", title: "The Upside-Down Wreck", icon: "🚢",
    body: "A galleon rests keel-up on the reef, its hold dry as a library. Something glitters between the ribs — and something breathes.",
    choices: [
      { label: "Dive into the hold", detail: "Gain 80 gold. Take 8 damage." },
      { label: "Pry loose a plank", detail: "Upgrade a random card." },
      { label: "Sail on", detail: "Nothing happens." },
    ],
  },
  {
    id: "clerk", title: "The Other Clerk", icon: "📖",
    body: "A figure in your own coat rows past, ledger open, writing your name. It offers to trade pages.",
    choices: [
      { label: "Trade a page", detail: "Remove a random card, gain a rare card." },
      { label: "Buy its ink", detail: "Pay 40 gold. Gain 2 potions." },
      { label: "Sail on", detail: "Nothing happens." },
    ],
  },
];

export function openEvent(state) {
  state.event = { ...EVENT_TABLE[Math.floor(state.rng() * EVENT_TABLE.length)], resolved: null };
  state.screen = "event";
}

export function chooseEventOption(state, choiceIndex) {
  const event = state.event;
  if (!event || event.resolved) return;
  const rng = state.rng;
  let outcome = "The tide takes the moment, and gives nothing back.";
  if (event.id === "shrine" && choiceIndex === 0) {
    if (state.gold >= 30) {
      state.gold -= 30;
      const relicId = rollRelic(state);
      if (relicId) { grantRelic(state, relicId); outcome = `The bowl empties. You hold the ${relicById(relicId).name}.`; }
      else outcome = "The bowl empties. Nothing answers — you own every relic already.";
    } else outcome = "Your purse is too light. The shrine waits, patient as geology.";
  } else if (event.id === "shrine" && choiceIndex === 1) {
    healPlayer(state, 14);
    state.pendingWeak = 1;
    outcome = "It tastes of storms. Your limbs feel strangely negotiable.";
  } else if (event.id === "wreck" && choiceIndex === 0) {
    state.gold += 80; state.stats.goldEarned += 80;
    state.hp = Math.max(1, state.hp - 8);
    outcome = "Doubloons! And a splinter the size of a bookmark.";
    emit(state, "coin");
  } else if (event.id === "wreck" && choiceIndex === 1) {
    const candidates = state.deck.filter((c) => !c.upgraded);
    if (candidates.length) {
      const card = candidates[Math.floor(rng() * candidates.length)];
      card.upgraded = true;
      outcome = `The plank was a page. ${resolveCard(card).name} gleams.`;
    } else outcome = "Every page already gleams.";
  } else if (event.id === "clerk" && choiceIndex === 0) {
    const idx = Math.floor(rng() * state.deck.length);
    const [gone] = state.deck.splice(idx, 1);
    const rare = rollCardChoices(rng, 6, 3).find((c) => c.rarity === "rare") ?? rollCardChoices(rng, 1, 0)[0];
    state.deck.push(makeCardInstance(rare.id));
    outcome = `${resolveCard(gone).name} rows away. ${rare.name} takes its place.`;
  } else if (event.id === "clerk" && choiceIndex === 1) {
    if (state.gold >= 40) {
      state.gold -= 40;
      for (let i = 0; i < 2 && state.potions.length < 3; i++) {
        state.potions.push(POTION_POOL[Math.floor(rng() * POTION_POOL.length)].id);
      }
      outcome = "The ink is warm. It is probably ink.";
    } else outcome = "It shakes its head — your head — and rows on.";
  }
  event.resolved = outcome;
}

export function openTreasure(state) {
  const gold = 60 + Math.floor(state.rng() * 45);
  const relicId = state.rng() < 0.55 ? rollRelic(state) : null;
  state.treasure = { gold, relicId };
  state.screen = "treasure";
}

export function claimTreasure(state) {
  if (!state.treasure) return;
  state.gold += state.treasure.gold;
  state.stats.goldEarned += state.treasure.gold;
  if (state.treasure.relicId) grantRelic(state, state.treasure.relicId);
  emit(state, "coin");
  returnToMap(state);
}

// ------------------------------------------------------------------- score
// Shown on both endings: depth and daring pay more than hoarding.

export function scoreRun(state) {
  const floor = currentFloor(state);
  const parts = {
    floors: floor * 100,
    elites: state.stats.elites * 250,
    boss: state.bossDefeated ? 1000 : 0,
    health: state.hp * 5,
    gold: state.gold,
    deck: state.deck.length * 10,
    kills: state.stats.kills * 15,
  };
  return { parts, total: Object.values(parts).reduce((a, b) => a + b, 0) };
}
