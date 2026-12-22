// Lantern Loop Grand Prix hand-in: copies the static game and its
// screenshots to the output folder and writes the judge dossier with the
// kit library, byte for byte. Deterministic: same repo, same bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyEntryTree(name: string): void {
  cpSync(join(repoRoot, name), join(outputDir, name), { recursive: true });
}

function writeLanternLoopDossier(): void {
  mkdirSync(outputDir, { recursive: true });
  copyEntryTree('game');
  copyEntryTree('screenshots');
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const shots = readdirSync(join(outputDir, 'screenshots')).filter((name) => !name.startsWith('.'));
  if (!existsSync(join(outputDir, 'game', 'index.html')) || shots.length < 3) {
    throw new Error('Lantern Loop hand-in incomplete: game/index.html or screenshots missing');
  }
  console.log(`Lantern Loop Grand Prix: game + ${shots.length} screenshots + dossier.json (${dossier.length} bytes) -> ${outputDir}`);
}

writeLanternLoopDossier();
