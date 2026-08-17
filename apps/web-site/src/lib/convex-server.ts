/**
 * Server-side Convex client for the web-site admin. Used by server actions
 * (login) to validate credentials against Convex auth without a prior session.
 * Node-only — never imported by client code.
 */
import { ConvexHttpClient } from "convex/browser";

const CONVEX_URL =
  process.env.VITE_CONVEX_URL ||
  process.env.CONVEX_URL ||
  "http://127.0.0.1:3210";

export const serverConvex = new ConvexHttpClient(CONVEX_URL);
