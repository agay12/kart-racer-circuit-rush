// Circuit Rush entry program (make.fun bounty best-kart-racer-game-20261222-1600).
//
// The deliverable is this repository's game/ folder — plain static files a desktop
// browser loads offline — plus the screenshots/ folder of real browser renders.
// Running this file hands the entry in: it copies both folders to /output (or
// $MAKEFUN_OUTPUT_DIR when you run it locally) and writes /output/dossier.json,
// the judge's summary, with buildDossier from the kit's vendor/makefun-game.ts.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts   # then open http://localhost:8080 to play

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// 1. Copy the deliverable folders into /output.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// 2. The caps the sealed gate enforces (mirror them locally so a refusal
//    surfaces here, before the entry is ever uploaded).
const caps: DossierCaps = {
  text_max_bytes: 163840,          // source text in the dossier
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('dossier refused the entry — fix these before submitting:');
  console.error(err.message);
  process.exitCode = 1;
}

console.log(`entry written to ${out} (dossier cap ${DOSSIER_MAX_BYTES} bytes)`);
