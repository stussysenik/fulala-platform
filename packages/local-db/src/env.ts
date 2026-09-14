import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Load `TURSO_*` vars from the repo-root .env.local WITHOUT a dotenv dependency.
 *
 * Node's --env-file / loadEnvFile cannot be used: the shared .env.local holds
 * multi-line values (a PostHog debug URL) that break the strict KEY=VALUE parser
 * and make it load nothing. We only need the Turso credentials here, so we read
 * the file ourselves and take single-line `TURSO_*=...` entries. Real process
 * env wins over the file (so `TURSO_DATABASE_URL=... npx tsx` still overrides).
 */
const here = dirname(fileURLToPath(import.meta.url));
const rootEnv = resolve(here, "../../../.env.local");

export function tursoEnv(): Record<string, string> {
  let text = "";
  try {
    text = readFileSync(rootEnv, "utf8");
  } catch {
    return {};
  }

  const vars: Record<string, string> = {};
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const m = /^(TURSO_[A-Z_]+)=(.+)$/.exec(line);
    if (m && m[1] && m[2]) vars[m[1]] = m[2].trim();
  }
  return vars;
}
