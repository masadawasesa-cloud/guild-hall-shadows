// Guild Hall Shadows — hand-in program.
//
// One guild hall at midnight in a single 1280x800 frame: the painting
// (game/hall.jpg, generated with FLUX.2 klein 4B, Apache-2.0, via
// Cloudflare Workers AI free quota) is the room, and game/bundle.js is
// the living layer above it — labelled hotspots (bookshelf, clock,
// banner, cabinet, barrel, fireplace, long table, guild door), puzzle
// panels, an eight-slot satchel, a hall log and a dawn timer.
//
// Three locks stand between the player and dawn, in a sixteen-step chain:
//   1. The silver lock — the guild ledger records that the bell last
//      tolled at 11:47; set the grandfather clock's hands to that hour
//      and its case springs open on the silver key.
//   2. The iron lock — the banners name three beasts, oldest first
//      (lion, dragon, griffin); set the cabinet safe's three beast dials
//      in that order for the iron key. The small key hidden in a goblet
//      opens the drawer above the safe, which holds the crank handle.
//   3. The bar — pry the barrel with the iron poker for the oil flask,
//      oil the bar's rusted mechanism, then crank it three turns.
// Push the guild door and walk out before dawn; if the eight-minute
// timer runs out first, the guildmaster returns.
//
// This program hands the game in: it copies game/ and screenshots/ from
// beside this file to the output directory and writes dossier.json, the
// summary the judge reads, with the kit's vendored library. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });

// The scorer's caps: at most four screenshots of 256 KiB each, a bounded
// game tree, and a dossier text budget the outline must fit inside.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
console.log("Guild Hall Shadows dossier written to", out);
