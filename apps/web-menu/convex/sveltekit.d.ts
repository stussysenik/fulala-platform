// Ambient declarations so Convex's tsconfig can resolve SvelteKit virtual
// modules that shared domain code (src/lib/domain/*) transitively imports.
// These modules are never executed in the Convex runtime — they only need
// to type-check.
declare module '$app/environment' {
  export const browser: boolean;
  export const dev: boolean;
  export const building: boolean;
  export const version: string;
}

declare module '$app/navigation' {
  export interface BeforeNavigate {
    from: URL | null;
    to: URL | null;
    type: 'enter' | 'leave' | 'link' | 'goto' | 'popstate';
    willUnload: boolean;
    cancel: () => void;
  }
  export interface AfterNavigate {
    from: URL | null;
    to: URL | null;
    type: 'enter' | 'leave' | 'link' | 'goto' | 'popstate';
    willUnload: boolean;
  }
  export interface OnNavigate {
    from: URL | null;
    to: URL | null;
    type: 'enter' | 'leave' | 'link' | 'goto' | 'popstate';
    willUnload: boolean;
    cancel: () => void;
  }
}

declare module '$app/stores' {
  import type { Readable } from 'svelte/store';
  export const page: Readable<{
    url: URL;
    params: Record<string, string>;
    route: { id: string | null };
    status: number;
    error: Error | null;
    data: Record<string, unknown>;
    form: unknown;
  }>;
  export const navigating: Readable<{
    from: URL | null;
    to: URL | null;
    type: 'enter' | 'leave' | 'link' | 'goto' | 'popstate';
  }>;
  export const updated: Readable<boolean>;
}

declare module '$app/paths' {
  export const base: string;
  export const assets: string;
  export const relative: boolean;
}

declare module '$env/dynamic/public' {
  export const env: Record<string, string | undefined>;
}

declare module '$env/dynamic/private' {
  export const env: Record<string, string | undefined>;
}

declare module '$env/static/public' {
  export const env: Record<string, string | undefined>;
}

declare module '$env/static/private' {
  export const env: Record<string, string | undefined>;
}
