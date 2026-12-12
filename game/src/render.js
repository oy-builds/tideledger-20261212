// render.js — turns run state into the visible drowned coast: HUD, combat
// scene, hand of ledger-cards, branching chart, shops and endings.
// Pure string building; main.js owns input via data-action delegation.

import { resolveCard, relicById, potionById } from "./cards.js";
import { describeIntent } from "./enemies.js";
import { NODE_META, reachableRooms } from "./map.js";
import { currentFloor, scoreRun } from "./state.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ------------------------------------------------------------- creatures
// Original inline-SVG silhouettes, one per enemy kind, drawn from simple
// shapes so each foe reads at a glance across the water.
export function creatureSvg(kind) {
  const eye = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd76a"/><circle cx="${x}" cy="${y}" r="${r / 2}" fill="#10131f"/>`;
  const bodies = {
    keeper: `<path d="M60 118 L52 58 Q60 40 72 58 L78 118 Z" fill="#2e4a5a"/><circle cx="65" cy="42" r="17" fill="#7fa3a8"/><path d="M44 34 Q65 18 86 34 L82 42 L48 42 Z" fill="#17303d"/>${eye(59, 42)}${eye(72, 42)}<rect x="86" y="62" width="26" height="34" rx="3" fill="#8a6b3a"/><rect x="90" y="68" width="18" height="4" fill="#e8d9ae"/><rect x="90" y="76" width="18" height="4" fill="#e8d9ae"/><path d="M52 118 Q40 130 30 124 M78 118 Q90 130 100 124" stroke="#2e4a5a" stroke-width="7" fill="none" stroke-linecap="round"/>`,
    crab: `<ellipse cx="70" cy="88" rx="46" ry="30" fill="#8a4632"/><path d="M30 78 Q70 48 110 78 Q70 66 30 78Z" fill="#a85a3e"/><circle cx="34" cy="52" r="17" fill="#b4653f"/><circle cx="106" cy="52" r="17" fill="#b4653f"/><path d="M24 44 L44 60 M116 44 L96 60" stroke="#6e3524" stroke-width="5"/>${eye(58, 74, 5)}${eye(82, 74, 5)}<path d="M30 108 L14 124 M48 114 L38 130 M92 114 L102 130 M110 108 L126 124" stroke="#8a4632" stroke-width="7" stroke-linecap="round"/>`,
    gull: `<path d="M70 70 Q30 30 8 44 Q34 58 44 82 Z" fill="#b9c8cc"/><path d="M74 70 Q114 30 136 44 Q110 58 100 82 Z" fill="#9fb4ba"/><ellipse cx="72" cy="88" rx="24" ry="30" fill="#d7e2e4"/><circle cx="72" cy="52" r="15" fill="#e8f0f1"/><path d="M84 54 L108 60 L84 66Z" fill="#e0a83c"/>${eye(76, 50, 4)}<path d="M62 116 L58 132 M82 116 L86 132" stroke="#e0a83c" stroke-width="4"/>`,
    jelly: `<path d="M34 66 Q36 26 72 24 Q108 26 110 66 Q92 56 72 66 Q52 56 34 66Z" fill="#7d6bb0" opacity="0.92"/><path d="M44 66 Q40 96 48 122 M62 68 Q60 100 66 128 M82 68 Q84 100 78 128 M100 66 Q104 96 96 122" stroke="#a48fd0" stroke-width="6" fill="none" stroke-linecap="round"/>${eye(60, 48)}${eye(84, 48)}<circle cx="72" cy="38" r="7" fill="#c9b8ec"/>`,
    ghoul: `<path d="M48 122 L54 62 Q72 44 90 62 L96 122 L84 104 L72 124 L60 104Z" fill="#3d4a3a"/><circle cx="72" cy="44" r="18" fill="#93a487"/><path d="M54 40 Q72 22 90 40 L86 30 Q72 20 58 30Z" fill="#2c362a"/>${eye(65, 44, 4)}${eye(79, 44, 4)}<path d="M62 56 Q72 62 82 56" stroke="#22301f" stroke-width="3" fill="none"/><path d="M54 74 L30 96 M90 74 L114 96" stroke="#3d4a3a" stroke-width="9" stroke-linecap="round"/><path d="M26 96 l-6 12 M30 98 l0 13 M118 96 l6 12 M114 98 l0 13" stroke="#cfe0c2" stroke-width="3"/>`,
    angler: `<path d="M26 92 Q30 52 78 50 Q122 54 124 92 Q120 124 74 126 Q32 124 26 92Z" fill="#274b5e"/><path d="M96 84 Q124 88 124 92 Q124 98 96 102 Q108 92 96 84Z" fill="#0e2431"/><path d="M100 86 l5 8 5-8 M110 87 l4 7 4-7" fill="#e8f2f2"/><path d="M66 52 Q70 26 96 20" stroke="#274b5e" stroke-width="5" fill="none"/><circle cx="99" cy="20" r="9" fill="#ffd76a"/><circle cx="99" cy="20" r="15" fill="#ffd76a" opacity="0.25"/>${eye(84, 72, 5)}<path d="M30 92 L8 74 M30 100 L10 116" stroke="#274b5e" stroke-width="8" stroke-linecap="round"/>`,
    siren: `<path d="M58 122 Q50 84 62 62 Q72 50 82 62 Q94 84 86 122 Q72 108 58 122Z" fill="#2f6f6a"/><circle cx="72" cy="42" r="16" fill="#a8c8b8"/><path d="M56 40 Q54 14 72 12 Q92 14 88 44 Q96 70 88 84 Q90 52 80 40 Q66 34 60 52 Q54 72 58 86 Q50 64 56 40Z" fill="#1d4a4e"/>${eye(66, 42)}${eye(78, 42)}<path d="M60 70 L34 88 M84 70 L110 88" stroke="#2f6f6a" stroke-width="8" stroke-linecap="round"/><path d="M52 122 Q72 134 92 122 L84 134 L60 134Z" fill="#3f9186"/>`,
    warden: `<path d="M48 124 L54 60 Q72 44 90 60 L96 124Z" fill="#5a4632"/><circle cx="72" cy="42" r="17" fill="#c8a86a"/><path d="M50 34 Q72 12 94 34 L88 42 L56 42Z" fill="#8a6b3a"/>${eye(65, 42)}${eye(79, 42)}<path d="M38 58 q-12 20 0 34 q12-14 0-34Z" fill="#c8a86a"/><path d="M106 58 q12 20 0 34 q-12-14 0-34Z" fill="#c8a86a"/><circle cx="72" cy="78" r="14" fill="#d9b878"/><circle cx="72" cy="78" r="6" fill="#8a6b3a"/>`,
    leviathan: `<path d="M20 108 Q24 58 74 48 Q126 56 128 104 Q100 88 74 100 Q44 90 20 108Z" fill="#31556e"/><path d="M40 62 L52 38 L62 60 M72 54 L86 30 L94 56" fill="#4a7d9c"/><circle cx="104" cy="80" r="6" fill="#ffd76a"/><circle cx="104" cy="80" r="3" fill="#10131f"/><path d="M96 98 Q114 104 126 96" stroke="#16283a" stroke-width="4" fill="none"/><path d="M100 100 l4 9 5-8 M112 101 l4 8 5-7" fill="#e8f2f2"/><path d="M24 108 Q8 122 16 134 M124 104 Q140 118 132 132" stroke="#31556e" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    admiral: `<path d="M46 128 L52 58 Q72 42 92 58 L98 128 L84 112 L72 130 L60 112Z" fill="#24344e"/><circle cx="72" cy="40" r="18" fill="#9db4b0"/><path d="M44 32 Q72 8 100 32 L94 40 L50 40Z" fill="#16223a"/><rect x="60" y="14" width="24" height="7" rx="3" fill="#c8a86a"/>${eye(65, 40, 4)}${eye(79, 40, 4)}<path d="M58 54 Q72 66 86 54 L82 74 Q72 80 62 74Z" fill="#5f7a76"/><rect x="62" y="84" width="20" height="5" fill="#c8a86a"/><circle cx="72" cy="100" r="6" fill="#ffd76a"/><path d="M52 66 L26 92 M92 66 L122 84" stroke="#24344e" stroke-width="10" stroke-linecap="round"/><path d="M122 84 L138 66" stroke="#c8d4d8" stroke-width="5" stroke-linecap="round"/>`,
    clerk: `<path d="M52 126 L58 64 Q72 50 86 64 L92 126Z" fill="#6b4a2f"/><circle cx="72" cy="44" r="17" fill="#e0b48c"/><path d="M50 38 Q72 16 94 38 L88 44 L56 44Z" fill="#3a5a6e"/><circle cx="65" cy="44" r="3.4" fill="#20242e"/><circle cx="79" cy="44" r="3.4" fill="#20242e"/><path d="M64 56 Q72 60 80 56" stroke="#8a5a3a" stroke-width="3" fill="none"/><rect x="84" y="70" width="30" height="38" rx="3" fill="#7a3b2e" transform="rotate(8 99 89)"/><rect x="89" y="76" width="20" height="4" fill="#f2e3bc" transform="rotate(8 99 89)"/><rect x="89" y="84" width="20" height="4" fill="#f2e3bc" transform="rotate(8 99 89)"/><path d="M58 72 L38 94" stroke="#6b4a2f" stroke-width="9" stroke-linecap="round"/><circle cx="36" cy="98" r="7" fill="#ffd76a"/><circle cx="36" cy="98" r="13" fill="#ffd76a" opacity="0.22"/>`,
  };
  return `<svg viewBox="0 0 144 140" class="creature-svg" aria-hidden="true">${bodies[kind] ?? bodies.keeper}</svg>`;
}

// ------------------------------------------------------------------- cards
// One card renderer for hand, rewards, shop and overlays — a card always
// looks like itself, wherever the clerk meets it.
export function cardHtml(instance, { action = "", index = 0, playable = true, selected = false, extra = "" } = {}) {
  const card = resolveCard(instance);
  const typeLabel = { attack: "Attack", skill: "Skill", power: "Power" }[card.type];
  const targetHint = card.target === "enemy" ? "🎯 single foe" : card.target === "all" ? "💥 all foes" : "✦ self";
  return `<button class="card rarity-${card.rarity} type-${card.type} ${playable ? "" : "unplayable"} ${selected ? "selected" : ""}"
      ${action ? `data-action="${action}" data-index="${index}"` : ""} ${extra}>
    <span class="card-cost" title="Energy cost">${card.cost}</span>
    <span class="card-name">${esc(card.name)}</span>
    <span class="card-art">${card.icon}</span>
    <span class="card-type">${typeLabel} · ${card.rarity}</span>
    <span class="card-text">${esc(card.text)}</span>
    <span class="card-target">${targetHint}</span>
  </button>`;
}

function statusChips(status, powers = null) {
  const chips = [];
  if (status.poison > 0) chips.push(`<span class="chip poison">☠ Poison ${status.poison}</span>`);
  if (status.vuln > 0) chips.push(`<span class="chip vuln">💢 Vulnerable ${status.vuln}</span>`);
  if (status.weak > 0) chips.push(`<span class="chip weak">🪶 Weak ${status.weak}</span>`);
  const str = powers ? powers.str : status.str;
  if (str > 0) chips.push(`<span class="chip str">💪 Strength ${str}</span>`);
  if (powers?.thorns) chips.push(`<span class="chip thorns">🦔 Thorns ${powers.thorns}</span>`);
  if (powers?.regen) chips.push(`<span class="chip regen">🌿 Regen ${powers.regen}</span>`);
  if (powers?.retainBlock) chips.push(`<span class="chip retain">⚓ Block kept</span>`);
  if (powers?.drawPerExhaust) chips.push(`<span class="chip engine">⛈ Exhaust→Draw</span>`);
  if (powers?.energyPerExhaust) chips.push(`<span class="chip engine">🔥 Exhaust→⚡</span>`);
  return chips.length ? `<div class="chips">${chips.join("")}</div>` : "";
}

function floatersFor(state, target) {
  return state.floaters
    .filter((f) => String(f.target) === String(target))
    .map((f, i) => `<span class="floater ${f.cls}" style="left:${38 + i * 14}%">${esc(f.text)}</span>`)
    .join("");
}

function hpBar(hp, maxHp, block = 0) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="hpbar"><div class="hpfill" style="width:${pct}%"></div>
    <span class="hptext">${hp} / ${maxHp}${block > 0 ? ` &nbsp;🛡 ${block}` : ""}</span></div>`;
}

// --------------------------------------------------------------------- HUD
export function hudHtml(state, muted) {
  const relics = state.relics.map((id) => {
    const r = relicById(id);
    return `<span class="relic" title="${esc(r.name)} — ${esc(r.text)}">${r.icon}</span>`;
  }).join("");
  const potions = state.potions.map((id, i) => {
    const p = potionById(id);
    return `<button class="potion" data-action="potion" data-index="${i}" title="${esc(p.name)} — ${esc(p.text)} (click in combat)">${p.icon}</button>`;
  }).join("");
  return `<header class="hud">
    <span class="hud-title">🌊 TIDELEDGER</span>
    <span class="hud-stat hp">❤ ${state.hp}/${state.maxHp}</span>
    <span class="hud-stat gold">🪙 ${state.gold}</span>
    <span class="hud-stat">🧭 Floor ${currentFloor(state) || "—"}/9</span>
    <button class="hud-btn" data-action="show-deck" title="View your deck">📚 Deck ${state.deck.length}</button>
    <span class="hud-relics">${relics || '<span class="hud-dim">no relics yet</span>'}</span>
    <span class="hud-potions">${potions}</span>
    <span class="hud-spacer"></span>
    <button class="hud-btn" data-action="show-help">? Help</button>
    <button class="hud-btn" data-action="mute">${muted ? "🔇 Muted" : "🔊 Sound"}</button>
  </header>`;
}

function backdropHtml() {
  return `<div class="backdrop" aria-hidden="true">
    <div class="moon"></div>
    <svg class="wrecks" viewBox="0 0 1280 300" preserveAspectRatio="none">
      <path d="M0 300 L0 240 Q200 210 420 238 Q700 268 980 236 Q1150 218 1280 244 L1280 300Z" fill="#0a2233"/>
      <path d="M120 244 l14-86 6 0 4 60 44-34 5 6-46 40 2 22Z" fill="#061826"/>
      <path d="M1030 240 l10-70 6 0 6 46 38-28 5 6-40 34 2 18Z" fill="#061826"/>
      <path d="M560 256 l8-48 5 0 4 34 30-22 4 5-32 28 1 12Z" fill="#081c2c"/>
    </svg>
    <div class="waves wave-a"></div><div class="waves wave-b"></div>
  </div>`;
}

// ------------------------------------------------------------------ combat
export function combatHtml(state) {
  const combat = state.combat;
  const enemies = combat.enemies.map((enemy) => {
    if (enemy.hp <= 0) return `<div class="enemy dead"><div class="sunk">〰 sunk 〰</div></div>`;
    const intent = describeIntent(enemy);
    const danger = intent.danger >= 12 ? "intent-danger" : intent.danger > 0 ? "intent-attack" : "intent-calm";
    return `<div class="enemy tier-${enemy.tier} ${state.hitUid === enemy.uid ? "just-hit" : ""} ${combat.selected !== null ? "targetable" : ""}"
        data-action="target-enemy" data-index="${enemy.uid}" title="${esc(enemy.blurb)}">
      <div class="intent ${danger}"><span class="intent-icon">${intent.icon}</span> ${esc(intent.text)}
        <span class="intent-label">${esc(intent.label)}</span></div>
      <div class="enemy-art">${creatureSvg(enemy.kind)}${floatersFor(state, enemy.uid)}</div>
      <div class="enemy-name">${esc(enemy.name)}${enemy.tier !== "normal" ? ` <span class="tier-tag">${enemy.tier}</span>` : ""}</div>
      ${hpBar(enemy.hp, enemy.maxHp, enemy.block)}
      ${statusChips(enemy.status)}
    </div>`;
  }).join("");

  const orbs = Array.from({ length: Math.max(combat.maxEnergy, combat.energy) }, (_, i) =>
    `<span class="orb ${i < combat.energy ? "full" : "empty"}">⚡</span>`).join("");
  const hand = combat.hand.map((instance, i) => {
    const card = resolveCard(instance);
    return cardHtml(instance, {
      action: "play-card", index: i,
      playable: card.cost <= combat.energy,
      selected: combat.selected === i,
      extra: `style="--tilt:${(i - (combat.hand.length - 1) / 2) * 2.2}deg" title="Press ${i + 1} or click"`,
    });
  }).join("");

  return `<section class="scene combat-scene">
    ${backdropHtml()}
    <div class="combat-top">
      <div class="player-side ${state.playerHit ? "just-hit" : ""}">
        <div class="player-art">${creatureSvg("clerk")}${floatersFor(state, "player")}</div>
        <div class="enemy-name">You — the Tide-Clerk</div>
        ${hpBar(state.hp, state.maxHp, combat.block)}
        ${statusChips(combat.status, combat.powers)}
      </div>
      <div class="versus">⚔<span>Turn ${combat.turn}</span></div>
      <div class="enemy-row">${enemies}</div>
    </div>
    <div class="combat-log">${combat.log.map((l) => `<div>${esc(l)}</div>`).join("")}</div>
    ${combat.selected !== null ? `<div class="target-prompt">🎯 Choose a target for ${esc(resolveCard(combat.hand[combat.selected]).name)} — or click the card again to cancel</div>` : ""}
    <div class="hand-zone">
      <div class="pile-box">
        <button class="pile" data-action="show-draw" title="View draw pile">📖<b>${combat.drawPile.length}</b><small>Draw</small></button>
        <div class="energy-box"><div class="orbs">${orbs}</div><b>${combat.energy}/${combat.maxEnergy} Energy</b></div>
      </div>
      <div class="hand">${hand || '<div class="empty-hand">Hand empty — end the turn.</div>'}</div>
      <div class="pile-box">
        <button class="pile" data-action="show-discard" title="View discard pile">♻<b>${combat.discardPile.length}</b><small>Discard</small></button>
        <div class="pile exhaust-pile" title="Exhausted this fight">🔥<b>${combat.exhaustPile.length}</b><small>Exhaust</small></div>
        <button class="end-turn" data-action="end-turn">End Turn ⏎<small>key E</small></button>
      </div>
    </div>
  </section>`;
}

// --------------------------------------------------------------------- map
export function mapHtml(state) {
  const map = state.map;
  const reachable = new Set(reachableRooms(map, state.currentUid));
  const W = 880, H = 540;
  const pos = (node) => ({
    x: ((node.col + 0.5) / node.width) * W,
    y: H - 34 - (node.row / (map.rows.length - 1)) * (H - 78),
  });
  const pathEdges = new Set();
  for (let i = 0; i + 1 < state.path.length; i++) pathEdges.add(`${state.path[i]}>${state.path[i + 1]}`);
  let edges = "";
  for (const node of map.rows.flat()) {
    for (const nextUid of node.next) {
      const a = pos(node), b = pos(map.byUid.get(nextUid));
      const cls = pathEdges.has(`${node.uid}>${nextUid}`) ? "edge taken"
        : node.uid === state.currentUid || state.currentUid === null ? "edge open" : "edge";
      edges += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${cls}"/>`;
    }
  }
  const nodes = map.rows.flat().map((node) => {
    const p = pos(node);
    const meta = NODE_META[node.type];
    const cls = ["map-node", `node-${node.type}`,
      node.uid === state.currentUid ? "current" : "",
      node.visited ? "visited" : "",
      reachable.has(node.uid) ? "reachable" : ""].join(" ");
    return `<button class="${cls}" style="left:${p.x}px;top:${p.y}px"
      ${reachable.has(node.uid) ? `data-action="choose-room" data-index="${node.uid}"` : "disabled"}
      title="${meta.label} — ${meta.hint}">${meta.icon}<small>${node.type === "boss" ? "BOSS" : meta.label}</small></button>`;
  }).join("");
  const legend = Object.entries(NODE_META).map(([, m]) =>
    `<div class="legend-row"><span>${m.icon}</span><b>${m.label}</b><small>${m.hint}</small></div>`).join("");
  return `<section class="scene map-scene">
    ${backdropHtml()}
    <div class="map-wrap">
      <div class="map-board">
        <h2>🧭 Chart of the Drowned Coast</h2>
        <p class="map-sub">${state.currentUid === null ? "Choose your first harbour. Every road ends at the Admiral." : "The tide is rising — choose the next room."}</p>
        <div class="map-canvas" style="width:${W}px;height:${H}px">
          <svg class="map-edges" width="${W}" height="${H}">${edges}</svg>${nodes}
        </div>
      </div>
      <aside class="map-legend"><h3>Legend</h3>${legend}
        <div class="legend-note">Glowing rooms are reachable now. Your wake marks the road taken. HP, gold and deck ride in the top bar.</div>
      </aside>
    </div>
  </section>`;
}

// ------------------------------------------------------------ other screens
export function titleHtml(state) {
  return `<section class="scene title-scene">
    ${backdropHtml()}
    <div class="title-card">
      <div class="title-kicker">A ROGUELIKE DECKBUILDER OF THE FLOODED COAST</div>
      <h1>🌊 TIDELEDGER</h1>
      <div class="title-sub">Deck of the Drowned Coast</div>
      <p class="title-blurb">You are the last tide-clerk. Sail a branching chart of drowned rooms,
      write attacks and salvage into your ledger-deck, read every enemy's intent,
      and settle accounts with the Drowned Admiral. Death closes the book.</p>
      <div class="title-actions">
        <button class="big-btn primary" data-action="start-run">⚓ Start Run</button>
        <button class="big-btn" data-action="show-help">📖 How to Play</button>
      </div>
      <div class="seed-row">Seed <b>${state.seed}</b>
        <button class="hud-btn" data-action="reroll-seed">🎲 New seed</button>
        <span class="hud-dim">same seed = same coast, same draws</span></div>
      <div class="title-features">
        <span>🂠 30 cards</span><span>💀 elites &amp; relics</span><span>🪙 salvage shop</span>
        <span>🔥 rest sites</span><span>🧪 potions</span><span>👑 one Admiral</span>
      </div>
    </div>
  </section>`;
}

export function rewardHtml(state) {
  const reward = state.reward;
  const cards = reward.cards.map((id, i) =>
    cardHtml({ id, upgraded: false }, { action: "claim-card", index: i })).join("");
  const extras = [
    reward.relicId ? `<div class="reward-extra">✦ Relic: <b>${relicById(reward.relicId).icon} ${esc(relicById(reward.relicId).name)}</b> — ${esc(relicById(reward.relicId).text)}</div>` : "",
    reward.potionId ? `<div class="reward-extra">🧪 Potion found: <b>${potionById(reward.potionId).icon} ${esc(potionById(reward.potionId).name)}</b></div>` : "",
  ].join("");
  return `<section class="scene panel-scene">${backdropHtml()}
    <div class="panel wide">
      <h2>${reward.nodeType === "elite" ? "💀 Elite Sunk!" : "⚔ Victory at Sea"}</h2>
      <p class="panel-sub">Salvage: <b class="gold-text">🪙 +${reward.gold} gold</b> · HP ${state.hp}/${state.maxHp} · Deck ${state.deck.length} cards</p>
      ${extras}
      <h3>Choose 1 card for your deck</h3>
      <div class="card-row">${cards}</div>
      <button class="big-btn" data-action="skip-card">Skip — keep the deck lean</button>
    </div></section>`;
}

export function shopHtml(state) {
  const shop = state.shop;
  const cards = shop.cards.map((item, i) => `<div class="shop-slot">
      ${cardHtml({ id: item.id, upgraded: false }, { playable: !item.sold && state.gold >= item.price })}
      <button class="price-btn" data-action="buy-card" data-index="${i}" ${item.sold || state.gold < item.price ? "disabled" : ""}>
      ${item.sold ? "SOLD" : `🪙 ${item.price}`}</button></div>`).join("");
  const relicSlot = shop.relic ? `<div class="shop-tile">
      <div class="tile-icon">${relicById(shop.relic.id).icon}</div>
      <b>${esc(relicById(shop.relic.id).name)}</b><small>${esc(relicById(shop.relic.id).text)}</small>
      <button class="price-btn" data-action="buy-relic" ${shop.relic.sold || state.gold < shop.relic.price ? "disabled" : ""}>
      ${shop.relic.sold ? "SOLD" : `🪙 ${shop.relic.price}`}</button></div>` : "";
  const potionSlot = `<div class="shop-tile">
      <div class="tile-icon">${potionById(shop.potion.id).icon}</div>
      <b>${esc(potionById(shop.potion.id).name)}</b><small>${esc(potionById(shop.potion.id).text)}</small>
      <button class="price-btn" data-action="buy-potion" ${shop.potion.sold || state.gold < shop.potion.price || state.potions.length >= 3 ? "disabled" : ""}>
      ${shop.potion.sold ? "SOLD" : `🪙 ${shop.potion.price}`}</button></div>`;
  const removeSlot = `<div class="shop-tile">
      <div class="tile-icon">✂</div><b>Strike a Page</b>
      <small>Remove 1 card from your deck, forever.</small>
      <button class="price-btn" data-action="show-remove" ${shop.removed || state.gold < shop.removePrice ? "disabled" : ""}>
      ${shop.removed ? "DONE" : `🪙 ${shop.removePrice}`}</button></div>`;
  return `<section class="scene panel-scene">${backdropHtml()}
    <div class="panel wide">
      <h2>🪙 The Salvage Shop</h2>
      <p class="panel-sub">"Everything washed up, clerk. Everything has a price." · Your gold: <b class="gold-text">🪙 ${state.gold}</b> · Deck ${state.deck.length}</p>
      <div class="card-row">${cards}</div>
      <div class="shop-tiles">${relicSlot}${potionSlot}${removeSlot}</div>
      <button class="big-btn primary" data-action="leave-shop">⛵ Sail On</button>
    </div></section>`;
}

export function restHtml(state) {
  const healAmount = Math.floor(state.maxHp * 0.3);
  return `<section class="scene panel-scene">${backdropHtml()}
    <div class="panel">
      <h2>🔥 Rest Site — A Dry Roof</h2>
      <p class="panel-sub">Rain on tar-paper. The ledger dries by the stove. HP ${state.hp}/${state.maxHp}</p>
      <div class="choice-row">
        <button class="choice-card" data-action="rest-heal"><span class="choice-icon">🛌</span>
          <b>Sleep</b><small>Heal ${healAmount} HP (30% of max).</small></button>
        <button class="choice-card" data-action="show-upgrade"><span class="choice-icon">✒</span>
          <b>Rewrite a Page</b><small>Upgrade 1 card in your deck, permanently.</small></button>
      </div>
    </div></section>`;
}

export function eventHtml(state) {
  const event = state.event;
  const body = event.resolved
    ? `<p class="event-outcome">${esc(event.resolved)}</p>
       <button class="big-btn primary" data-action="leave-event">⛵ Sail On</button>`
    : `<div class="choice-col">${event.choices.map((choice, i) =>
        `<button class="choice-card wide-choice" data-action="event-choice" data-index="${i}">
           <b>${esc(choice.label)}</b><small>${esc(choice.detail)}</small></button>`).join("")}</div>`;
  return `<section class="scene panel-scene">${backdropHtml()}
    <div class="panel">
      <h2>${event.icon} ${esc(event.title)}</h2>
      <p class="panel-sub">${esc(event.body)}</p>${body}
    </div></section>`;
}

export function treasureHtml(state) {
  const t = state.treasure;
  return `<section class="scene panel-scene">${backdropHtml()}
    <div class="panel">
      <div class="treasure-chest">🧰</div>
      <h2>Treasure the Tide Forgot</h2>
      <p class="panel-sub">Inside: <b class="gold-text">🪙 ${t.gold} gold</b>
      ${t.relicId ? ` and the <b>${relicById(t.relicId).icon} ${esc(relicById(t.relicId).name)}</b> — ${esc(relicById(t.relicId).text)}` : ""}.</p>
      <button class="big-btn primary" data-action="claim-treasure">Claim &amp; Sail On</button>
    </div></section>`;
}

export function endingHtml(state, won) {
  const score = scoreRun(state);
  const deckList = state.deck.map((instance) => {
    const card = resolveCard(instance);
    return `<span class="deck-chip rarity-${card.rarity}">${card.icon} ${esc(card.name)} <small>${card.cost}⚡</small></span>`;
  }).join("");
  const rows = [
    ["Floors charted", score.parts.floors], ["Elites sunk", score.parts.elites],
    ["The Admiral settled", score.parts.boss], ["Health remaining", score.parts.health],
    ["Gold in purse", score.parts.gold], ["Deck size", score.parts.deck],
    ["Foes sunk", score.parts.kills],
  ].map(([label, value]) => `<tr><td>${label}</td><td>${value}</td></tr>`).join("");
  return `<section class="scene panel-scene">${backdropHtml()}
    <div class="panel wide ending">
      <h2>${won ? "👑 The Ledger Balances!" : "💀 The Book Closes…"}</h2>
      <p class="panel-sub">${won
        ? "The Drowned Admiral signs the final page and sinks, satisfied. The coast is yours, clerk."
        : `You went down on floor ${currentFloor(state)} of 9. The tide keeps your ledger — for now.`}
        Seed ${state.seed} · ${state.stats.cardsPlayed} cards played · ${state.stats.damageDealt} damage dealt</p>
      <div class="ending-cols">
        <table class="score-table">${rows}<tr class="score-total"><td>RUN SCORE</td><td>${score.total}</td></tr></table>
        <div class="ending-deck"><h3>Final Deck (${state.deck.length})</h3><div class="deck-chips">${deckList}</div>
        <h3>Relics</h3><div>${state.relics.length ? state.relics.map((id) => `${relicById(id).icon} ${esc(relicById(id).name)}`).join(" · ") : "none"}</div></div>
      </div>
      <button class="big-btn primary" data-action="new-run">⚓ New Run</button>
    </div></section>`;
}

// ----------------------------------------------------------------- overlays
export function overlayHtml(state) {
  if (!state.overlay) return "";
  if (state.overlay === "help") {
    return `<div class="overlay"><div class="overlay-panel help-panel">
      <h2>📖 How to Play Tideledger</h2>
      <div class="help-cols">
        <div><h3>The Run</h3><p>Sail the branching chart room by room: battles, elites (relics!), shops, rest sites, events and treasure — until the <b>Drowned Admiral</b> on floor 9. Die and the run ends; the seed decides the coast.</p>
        <h3>Combat</h3><p>Each turn you draw <b>5 cards</b> and gain <b>3 Energy ⚡</b>. Click a card to play it; targeted attacks then ask for a foe (keys <b>1–5</b> select, <b>E</b> ends turn, <b>M</b> mutes). Unplayed cards are discarded.</p></div>
        <div><h3>Read the Intent</h3><p>The badge over each enemy is its next move: <b>⚔ damage</b>, 🛡 block, ⬆ buff, ⬇ debuff, ☠ poison, ✦ summon. Block absorbs damage and expires each turn. <b>Vulnerable</b> = +50% damage taken, <b>Weak</b> = −25% dealt, <b>Poison</b> ticks every turn.</p>
        <h3>Build a Deck</h3><p>After each fight choose 1 of 3 cards (or skip). Exhaust engines, poison stacking, block-as-damage and multi-hit Strength all sing. Upgrade at rest sites; strike weak pages at the shop.</p></div>
      </div>
      <button class="big-btn primary" data-action="close-overlay">Back to the Coast</button>
    </div></div>`;
  }
  const titles = {
    deck: `📚 Your Deck (${state.deck.length})`,
    draw: `📖 Draw Pile (${state.combat?.drawPile.length ?? 0})`,
    discard: `♻ Discard Pile (${state.combat?.discardPile.length ?? 0})`,
    upgrade: "✒ Choose a card to upgrade",
    remove: "✂ Choose a card to remove forever",
  };
  const piles = {
    deck: state.deck,
    draw: state.combat?.drawPile ?? [],
    discard: state.combat?.discardPile ?? [],
    upgrade: state.deck,
    remove: state.deck,
  };
  const action = state.overlay === "upgrade" ? "pick-upgrade"
    : state.overlay === "remove" ? "pick-remove" : "";
  const cards = piles[state.overlay].map((instance, i) =>
    cardHtml(instance, {
      action, index: i,
      playable: state.overlay !== "upgrade" || !instance.upgraded,
    })).join("");
  return `<div class="overlay"><div class="overlay-panel">
    <h2>${titles[state.overlay]}</h2>
    <div class="overlay-cards">${cards || "<p>Empty.</p>"}</div>
    <button class="big-btn" data-action="close-overlay">Close</button>
  </div></div>`;
}

// Top-level: HUD (except on title) + the current screen + any overlay.
export function renderGame(state, root, muted) {
  const screens = {
    title: titleHtml, map: mapHtml, combat: combatHtml, reward: rewardHtml,
    shop: shopHtml, rest: restHtml, event: eventHtml, treasure: treasureHtml,
    victory: (s) => endingHtml(s, true), death: (s) => endingHtml(s, false),
  };
  root.innerHTML =
    (state.screen === "title" ? "" : hudHtml(state, muted)) +
    screens[state.screen](state) +
    (state.message ? `<div class="toast">${esc(state.message)}</div>` : "") +
    overlayHtml(state);
}
