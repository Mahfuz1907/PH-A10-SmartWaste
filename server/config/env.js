import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as dotenvConfig } from "dotenv";

/**
 * Load environment variables before any DB (or other env-dependent) module
 * is evaluated. Import this FIRST — e.g. `import "./config/env.js";` at the
 * top of api/server.js and api/config/db.js. ESM evaluates imports in order,
 * so this side-effect import runs before those modules' top-level code.
 *
 * Resolution:
 *  - `DOTENV_PATH` set  -> that file (absolute, or relative to project root)
 *  - otherwise           -> `.env` if present, else `.env.local`
 *    (this monorepo keeps its env in .env.local for Next.js)
 * Already-set process.env values always win (dotenv never overrides them).
 */
const configDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(configDir, "../..");

const explicitPath = process.env.DOTENV_PATH;
if (explicitPath) {
  dotenvConfig({
    path: path.isAbsolute(explicitPath)
      ? explicitPath
      : path.resolve(projectRoot, explicitPath),
  });
} else {
  const envPath = path.join(projectRoot, ".env");
  const envLocalPath = path.join(projectRoot, ".env.local");
  dotenvConfig({ path: existsSync(envPath) ? envPath : envLocalPath });
}
