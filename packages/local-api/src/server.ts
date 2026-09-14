import { serve } from "@hono/node-server";
import { app } from "./app.ts";

const port = Number(process.env.LOCAL_API_PORT ?? 3210);

serve({ fetch: app.fetch, port }, () => {
  console.log(`🚀 Local API running on http://localhost:${port}`);
  console.log(`   Backend: Drizzle + SQLite (@fulala/local-db)`);
  console.log(`   Health:  http://localhost:${port}/health`);
});
