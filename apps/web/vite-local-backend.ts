import type { Plugin } from "vite";
import { spawn, type ChildProcess } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * localBackendPlugin — swaps Convex for the local Drizzle backend during dev.
 *
 * When VITE_BACKEND=local:
 *   1. Spawns packages/local-api as a child process (Hono → Drizzle → SQLite)
 *   2. Aliases convex/browser → local-backend/fake-convex-client (same
 *      useQuery/useMutation API)
 *   3. The UI code runs unchanged — only the transport layer differs.
 *
 * When VITE_BACKEND is unset or "convex", this plugin is a no-op and the real
 * Convex client is used.
 */
export function localBackendPlugin(): Plugin {
  return {
    name: "fulala-local-backend",
    enforce: "pre",

    configResolved(config) {
      const backend = process.env.VITE_BACKEND;
      if (backend !== "local") {
        config.logger.info("🔵 Backend: Convex (production cloud)");
        return;
      }

      config.logger.info("🟢 Backend: LOCAL (Drizzle + SQLite → Hono API)");
      config.logger.info("   API URL: " + (process.env.VITE_LOCAL_API_URL ?? "http://localhost:3210"));
    },

    resolveId(id) {
      if (process.env.VITE_BACKEND !== "local") return null;

      // Replace the Convex browser client with our fake that routes to local HTTP.
      // $lib/convex/index.ts imports { ConvexClient } from "convex/browser" and
      // calls .onUpdate() / .mutation() / .action() — our fake implements the same
      // interface, so the UI code runs unchanged.
      if (id === "convex/browser") {
        return resolve(here, "src/lib/local-backend/fake-convex-client.ts");
      }
      return null;
    },

    configureServer(server) {
      if (process.env.VITE_BACKEND !== "local") return;

      const apiDir = resolve(here, "../../packages/local-api");
      const port = process.env.LOCAL_API_PORT ?? "3210";

      server.httpServer?.once("listening", () => {
        const proc = spawn(
          "pnpm",
          ["--filter", "@fulala/local-api", "dev"],
          {
            cwd: apiDir,
            env: { ...process.env, LOCAL_API_PORT: port },
            stdio: ["ignore", "pipe", "pipe"],
          },
        );

        proc.stdout.on("data", (d) => {
          process.stdout.write(`[local-api] ${d}`);
        });
        proc.stderr.on("data", (d) => {
          process.stderr.write(`[local-api:err] ${d}`);
        });

        proc.on("exit", (code) => {
          console.warn(`[local-api] exited with code ${code}`);
        });

        // Clean up on shutdown.
        const shutdown = () => {
          proc.kill("SIGTERM");
          process.exit(0);
        };
        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);

        console.log(`   Local API spawning on port ${port}...`);
      });
    },

    config(userConfig, env) {
      if (process.env.VITE_BACKEND !== "local") return;

      // Ensure Vite doesn't try to optimize the local-db package.
      return {
        optimizeDeps: {
          exclude: ["@fulala/local-db", "@fulala/local-api"],
        },
        ssr: {
          noExternal: ["@fulala/local-db"],
        },
      };
    },
  };
}
