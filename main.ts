// Entrypoint for Pitch Pulse (Node 22, standard library only).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output) and emits dossier.json
// using the unmodified kit library at vendor/makefun-game.ts.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const PROJECT_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectoryTree(sourcePath: string, destinationPath: string): void {
  mkdirSync(destinationPath, { recursive: true });
  if (existsSync(sourcePath)) {
    cpSync(sourcePath, destinationPath, { recursive: true });
  }
}

function packageEntry(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyDirectoryTree(join(PROJECT_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  copyDirectoryTree(join(PROJECT_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));

  try {
    const dossierBytes = buildDossier(OUTPUT_DIR, SCORER_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`Pitch Pulse packaging failed: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

packageEntry();
