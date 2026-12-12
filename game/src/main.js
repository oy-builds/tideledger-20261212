// main.js — boot and input. Owns the single run state, translates clicks
// and keys into engine calls (state.js), re-renders (render.js), and plays
// whatever sounds the engine queued (audio.js).

import {
  newRun, chooseRoom, playCard, endTurn, usePotion, claimRewardCard,
  returnToMap, buyShopItem, removeCardAtShop, restHeal, restUpgrade,
  chooseEventOption, claimTreasure,
} from "./state.js";
import { renderGame } from "./render.js";
import { applyShotState } from "./shots.js";
import { sfx, toggleMute, isMuted, startAmbient, stopAmbient } from "./audio.js";

// The stage is a fixed 1280×720 canvas of DOM, letterbox-scaled to fit.
const root = document.getElementById("stage");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");
let state = newRun(shot ? 121226 : undefined);
if (shot) applyShotState(state, shot);

let floaterTimer = null;
function refresh() {
  // Drain engine-queued sounds (skipped for screenshot states).
  const sounds = state.events.splice(0);
  if (!shot) for (const name of sounds) sfx[name]?.();
  renderGame(state, root, isMuted());
  // Floating numbers are one-shot: clear them once their animation ends
  // so a later re-render does not replay them.
  if (state.floaters.length) {
    clearTimeout(floaterTimer);
    floaterTimer = setTimeout(() => {
      state.floaters = [];
      state.hitUid = null;
      state.playerHit = false;
      root.querySelectorAll(".floater").forEach((el) => el.remove());
    }, 1250);
  }
  if (state.message) {
    const shown = state.message;
    setTimeout(() => { if (state.message === shown) { state.message = ""; refresh(); } }, 2600);
  }
}

function freshRun(toTitle = false) {
  const seed = state.seed;
  state = newRun(toTitle ? seed : undefined);
  if (!toTitle) state.screen = "map";
  refresh();
}

// Clicking a hand card: targeted attacks arm a target prompt first
// (unless only one foe remains, then they just land).
function clickHandCard(index) {
  const combat = state.combat;
  if (!combat) return;
  if (combat.selected === index) { combat.selected = null; refresh(); return; }
  const armedBefore = combat.selected;
  playCard(state, index, null);
  if (combat.selected !== null && combat.selected !== armedBefore) sfx.selectCard();
  refresh();
}

const ACTIONS = {
  "start-run": () => { state.screen = "map"; startAmbient(); sfx.bell(); refresh(); },
  "new-run": () => freshRun(false),
  "reroll-seed": () => { state = newRun(); refresh(); },
  "show-help": () => { state.overlay = "help"; refresh(); },
  "close-overlay": () => { state.overlay = null; refresh(); },
  "show-deck": () => { state.overlay = "deck"; refresh(); },
  "show-draw": () => { state.overlay = "draw"; refresh(); },
  "show-discard": () => { state.overlay = "discard"; refresh(); },
  "show-upgrade": () => { state.overlay = "upgrade"; refresh(); },
  "show-remove": () => { state.overlay = "remove"; refresh(); },
  "mute": () => { toggleMute(); if (!isMuted()) startAmbient(); else stopAmbient(); refresh(); },
  "choose-room": (el) => { chooseRoom(state, Number(el.dataset.index)); refresh(); },
  "play-card": (el) => clickHandCard(Number(el.dataset.index)),
  "target-enemy": (el) => {
    const combat = state.combat;
    if (combat && combat.selected !== null) {
      playCard(state, combat.selected, Number(el.dataset.index));
      refresh();
    }
  },
  "end-turn": () => { endTurn(state); refresh(); },
  "potion": (el) => { usePotion(state, Number(el.dataset.index)); refresh(); },
  "claim-card": (el) => { claimRewardCard(state, state.reward.cards[Number(el.dataset.index)]); refresh(); },
  "skip-card": () => { claimRewardCard(state, null); refresh(); },
  "buy-card": (el) => { buyShopItem(state, "card", Number(el.dataset.index)); refresh(); },
  "buy-relic": () => { buyShopItem(state, "relic"); refresh(); },
  "buy-potion": () => { buyShopItem(state, "potion"); refresh(); },
  "pick-remove": (el) => { removeCardAtShop(state, Number(el.dataset.index)); refresh(); },
  "leave-shop": () => { returnToMap(state); refresh(); },
  "rest-heal": () => { restHeal(state); refresh(); },
  "pick-upgrade": (el) => { restUpgrade(state, Number(el.dataset.index)); refresh(); },
  "event-choice": (el) => { chooseEventOption(state, Number(el.dataset.index)); refresh(); },
  "leave-event": () => { returnToMap(state); refresh(); },
  "claim-treasure": () => { claimTreasure(state); refresh(); },
};

root.addEventListener("click", (event) => {
  const el = event.target.closest("[data-action]");
  if (!el || el.disabled) return;
  ACTIONS[el.dataset.action]?.(el);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "m" || event.key === "M") { ACTIONS.mute(); return; }
  if (event.key === "Escape") { state.overlay = null; if (state.combat) state.combat.selected = null; refresh(); return; }
  if (state.screen !== "combat" || state.overlay) return;
  if (event.key === "e" || event.key === "E" || event.key === "Enter") {
    endTurn(state); refresh();
  } else if (/^[1-9]$/.test(event.key)) {
    const index = Number(event.key) - 1;
    if (state.combat?.hand[index]) clickHandCard(index);
  }
});

// Keep the 1280×720 stage fully visible on any window, letterboxed.
function fitStageToWindow() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  root.style.transform = `scale(${scale})`;
}
window.addEventListener("resize", fitStageToWindow);
fitStageToWindow();
refresh();
