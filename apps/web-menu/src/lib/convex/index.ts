// web-menu's Convex client lives in the shared @fulala/convex package (a
// platform primitive — 41 app-wide importers across TV, order flow, menu, admin).
// This file is a re-export shim so none of those importers need to change.
export * from "@fulala/convex";
