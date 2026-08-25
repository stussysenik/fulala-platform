// web-menu's admin session lives in the shared @fulala/convex package (alongside
// the Convex client, since the token-attaching hooks read the token). This file
// is a re-export shim so existing importers keep working.
export * from "@fulala/convex";
