/**
 * Skylancer: Aether Run — 3-Biome Flight Campaign, 4 Airframes, Cockpit ILS & Storm Dreadnought.
 * Deterministic make.fun dossier packager (Node 22 plain TypeScript, stdlib only).
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const SUBMISSION_TITLE = 'Skylancer: Aether Run — 3-Biome Flight Campaign, 4 Airframes, Cockpit ILS & Storm Dreadnought';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: Math.min(4, DOSSIER_MAX_IMAGES), max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: Math.min(1000, GAME_PATH_MAX_BYTES),
};

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function copyDirClean(src: string, dest: string): void {
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true, preserveTimestamps: false });
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  copyDirClean(join(repoRoot, 'game'), join(outputDir, 'game'));
  copyDirClean(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

  const dossierBytes = buildDossier(outputDir, GATE_CAPS);
  if (dossierBytes.byteLength > DOSSIER_MAX_BYTES) {
    throw new DossierError(
      `dossier.json is ${dossierBytes.byteLength} bytes, over ${DOSSIER_MAX_BYTES} bytes (index cap ${INDEX_HTML_MAX_BYTES})`
    );
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
  console.log(`${SUBMISSION_TITLE}: built dossier.json (${dossierBytes.byteLength} bytes) in ${outputDir}`);
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Dossier refused${err.limit ? ` (${err.limit})` : ''}: ${err.message}`);
    process.exitCode = 1;
  } else {
    console.error(err);
    process.exitCode = 1;
  }
}
