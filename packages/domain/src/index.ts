/**
 * @fulala/domain — the headless commerce core. Pure TypeScript: zero svelte,
 * DOM, or Convex imports. The web apps, the Convex backend, and any future
 * native client all import these same money rules and lifecycle maps, so the
 * business logic can never drift between client and server.
 */
export * from "./money";
export * from "./vat";
export * from "./pricing";
export * from "./order";
export * from "./payment";
export * from "./table-session";
export * from "./bill-split";
export * from "./day-key";
