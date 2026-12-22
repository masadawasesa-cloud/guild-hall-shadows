// Guild Hall Shadows hand-in.
//
// One pixel-art guild hall in a single 1280x800 frame. The player clicks
// the quest board, desk, trophy shelf, fireplace, library, notice board,
// chandelier, painting, rug, table and vault door; every hotspot zooms
// the camera into a close-up and opens its lore panel while the four-slot
// inventory stays pinned to the bottom of the frame.
//
// The three locks, in order:
//   1. Brass letter dial on the vault — spell PAPER, the word the quest
//      board's cipher paper points at; the dial yields the brass key.
//   2. Element rotary — set flame, drop, leaf, the founding trio named
//      by the fireplace embers.
//   3. Vault keypad — 726: the chandelier's shadow glyphs (7, 2) plus
//      the parchment's "third mark is the sum" (6).
// Solving the keypad floods the hall with dawn and shows score and time.
//
// This program copies the static game and its screenshots to the output
// directory and writes the dossier the grader reads. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));

const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
console.log("Guild Hall Shadows dossier written to", out);
