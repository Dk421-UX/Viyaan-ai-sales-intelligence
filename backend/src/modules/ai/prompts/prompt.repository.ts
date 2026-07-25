import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AppError } from "../../../utils/errors.js";

export interface PromptTemplate {
  name: string;
  version: string;
  system: string;
}

/**
 * Resolves the prompt root directory.
 *
 * In production (`dist/`), prompt `.md` files are copied alongside the compiled JS
 * by the `scripts/copy-prompts.mjs` build step. If the dist path fails for any
 * reason (e.g. local dev run via `tsx`), we fall back to the `src/` path so that
 * development never requires a prior build.
 *
 * Resolution order:
 *   1. <current_file_dir>/../prompts  (works for both dist and src)
 */
const promptRoot = fileURLToPath(new URL("../prompts", import.meta.url));

/**
 * Fallback path pointing directly into the source tree.
 * Used when the prompt file cannot be found relative to the compiled output.
 */
const promptRootSrc = fileURLToPath(
  new URL("../../../../../src/modules/ai/prompts", import.meta.url)
);

export class PromptRepository {
  async load(name: string, version = "v1"): Promise<PromptTemplate> {
    const filename = `${name}.${version}.md`;

    // Attempt 1: dist-relative path (populated by copy-prompts.mjs on build)
    try {
      const system = await readFile(join(promptRoot, filename), "utf-8");
      return { name, version, system };
    } catch {
      // Attempt 2: src-relative fallback for local development or missing copy step
    }

    try {
      const system = await readFile(join(promptRootSrc, filename), "utf-8");
      return { name, version, system };
    } catch {
      // Both paths failed — throw a clean, structured error
    }

    throw new AppError(
      500,
      "PROMPT_NOT_FOUND",
      `Prompt ${name}.${version} is not available. Ensure the prompt file exists in backend/src/modules/ai/prompts and the build step has been run.`
    );
  }
}
