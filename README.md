[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/oy-builds/tideledger-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/oy-builds/tideledger-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

# 🌊 Tideledger — Deck of the Drowned Coast

A complete roguelike deckbuilder in the browser. You are the last tide-clerk,
sailing a flooded coast where every debt comes due. Build a ledger-deck of
harpoons, salvage tricks and storms; read each drowned enemy's intent before
it lands; and settle accounts with the Drowned Admiral on floor 9. Death
closes the book — permadeath, seeded runs, no two coasts alike.

## How to play

- **The run:** sail a branching chart of rooms — ⚔ battles, 💀 elites (they pay
  relics), 🪙 salvage shops, 🔥 rest sites, ❓ strange events, 🧰 treasure —
  until the 👑 boss anchorage. Glowing rooms are reachable; your wake marks
  the road taken.
- **Combat:** draw 5 cards, gain 3 Energy ⚡ each turn. Click a card to play
  it; targeted attacks then ask you to click a foe. Unplayed cards discard.
  Block absorbs damage and expires each turn.
- **Intents:** the badge over each enemy is its next move — ⚔ damage, 🛡 block,
  ⬆ buff, ⬇ debuff, ☠ poison, ✦ summon, ◉ charging a big hit. Plan around it.
- **Statuses:** Poison ticks every turn, Vulnerable takes +50% damage, Weak
  deals −25%, Strength adds to every hit.
- **Deckbuilding:** after each fight choose 1 of 3 cards (or skip to stay
  lean). Upgrade cards at rest sites, strike weak pages at the shop, collect
  relics from elites and potions for emergencies.
- **Win / lose:** sink the Admiral for the victory ledger and run score; hit
  0 HP and the book closes on the floor where you fell.

## Controls

| Input | Action |
|---|---|
| Click card | Play it (targeted cards then prompt for a foe) |
| Click enemy | Confirm target |
| `1`–`9` | Select / play hand card |
| `E` or `Enter` | End turn |
| `M` | Mute / unmute |
| `Esc` | Close overlay / cancel targeting |
| Click pile / Deck | View draw pile, discard pile, full deck |
| Click potion (top bar) | Drink it in combat |

## Systems

- **30 cards** across attack / skill / power and common / uncommon / rare,
  every one upgradeable. Archetypes that combine: exhaust engines
  (Storm Ledger + Furnace Heart), poison stacking (Venom Tide → The Final
  Entry), block-as-damage (Wall of Wrecks → Undertow), multi-hit Strength
  (Tidal Wrath), draw/energy loops (Golden Salvage).
- **10 enemies** with readable repeating intent patterns — Drowned
  Toll-Keepers, Reefback Crabs, Gull Wraiths, Jellyfish Priests, Hull
  Ghouls, Lantern Anglers; elites Silt Siren, Warden of Bells, Leviathan
  Spawn; boss The Drowned Admiral, who summons his crew.
- **10 relics** (passive run-changers), **4 potions**, gold economy, card
  removal, rest-site upgrades, branching events with real trade-offs.
- **Seeded RNG** — the title screen shows the seed; same seed, same coast.
- Synthesized WebAudio SFX and ambient tide wash; original inline-SVG
  creatures; zero dependencies, fully offline.

## Run structure

8 choice rows (3–4 rooms each, wired so every route is reachable) + boss
row = 9 floors. Early rooms are gentle; packs grow teeth as you deepen.
Score = floors, elites, boss, HP left, gold, deck size and kills.

## Source layout

| File | Job |
|---|---|
| `game/src/cards.js` | Card pool, relics, potions (pure data) |
| `game/src/enemies.js` | Enemy pool + intent patterns |
| `game/src/map.js` | Branching coast-chart generation |
| `game/src/state.js` | Run + combat state machine, rewards, shop, events, score |
| `game/src/render.js` | All DOM rendering: HUD, combat, map, panels, overlays |
| `game/src/audio.js` | Synthesized WebAudio SFX + ambient |
| `game/src/shots.js` | Deterministic `?shot=` showcase states |
| `game/src/main.js` | Boot, click/keyboard input |
| `game/src/style.css` | The drowned-coast look |
| `main.ts` | make.fun harness entry (stages game + dossier) |
| `serve.ts` | Tiny static server for local play |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
node main.ts         # stage game/ + screenshots/ + dossier.json to $MAKEFUN_OUTPUT_DIR
```

Screenshots are real renders of the game's own `?shot=cover|map|reward|boss`
states — see `shots.json`.
