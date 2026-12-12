// main.ts — Tideledger entry point for the make.fun harness.
// Copies the static game and its screenshots into the output directory and
// writes the dossier the judges read. Node stdlib only; no network.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

// Paths resolve from this file, so the harness may run it from anywhere.
const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function stageGameFiles(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(here, "game"), join(outputDir, "game"), { recursive: true });
  cpSync(join(here, "screenshots"), join(outputDir, "screenshots"), { recursive: true });
}

function writeDossier(): void {
  const dossier = buildDossier(here, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`dossier.json: ${dossier.byteLength} bytes`);
}

try {
  stageGameFiles();
  writeDossier();
  console.log(`Tideledger staged to ${outputDir} (game/, screenshots/, dossier.json)`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`Dossier refused: ${error.message}`);
    process.exit(1);
  }
  throw error;
}
