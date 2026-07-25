/**
 * copy-prompts.mjs
 *
 * Copies all `.md` prompt template files from the TypeScript source directory
 * to the compiled output directory so that the production server can load them.
 *
 * Run automatically as part of `npm run build:api`:
 *   tsc -p backend/tsconfig.json && node scripts/copy-prompts.mjs
 */

import { readdir, copyFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const SRC_DIR = join(root, "backend", "src", "modules", "ai", "prompts");
const DEST_DIR = join(root, "backend", "dist", "modules", "ai", "prompts");

async function copyPrompts() {
  // Ensure the destination directory exists
  await mkdir(DEST_DIR, { recursive: true });

  const entries = await readdir(SRC_DIR);
  const mdFiles = entries.filter((f) => f.endsWith(".md"));

  if (mdFiles.length === 0) {
    console.warn("[copy-prompts] No .md files found in", SRC_DIR);
    return;
  }

  let copied = 0;
  for (const file of mdFiles) {
    const src = join(SRC_DIR, file);
    const dest = join(DEST_DIR, file);
    await copyFile(src, dest);
    console.log(`[copy-prompts] Copied: ${file}`);
    copied++;
  }

  console.log(`[copy-prompts] Done — ${copied} prompt(s) copied to dist.`);
}

copyPrompts().catch((err) => {
  console.error("[copy-prompts] Failed:", err.message);
  process.exit(1);
});
