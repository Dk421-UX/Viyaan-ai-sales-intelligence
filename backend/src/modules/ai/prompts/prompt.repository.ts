import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AppError } from "../../../utils/errors.js";

export interface PromptTemplate {
  name: string;
  version: string;
  system: string;
}

const promptRoot = fileURLToPath(new URL("../prompts", import.meta.url));

export class PromptRepository {
  async load(name: string, version = "v1"): Promise<PromptTemplate> {
    try {
      const system = await readFile(join(promptRoot, `${name}.${version}.md`), "utf-8");
      return { name, version, system };
    } catch {
      throw new AppError(500, "PROMPT_NOT_FOUND", `Prompt ${name}.${version} is not available`);
    }
  }
}
