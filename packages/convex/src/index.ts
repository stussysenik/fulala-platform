import { ConvexClient } from "convex/browser";
import { getContext, setContext, onMount, onDestroy } from "svelte";
import { readable, type Readable } from "svelte/store";
import type {
  FunctionReference,
  FunctionReturnType,
  OptionalRestArgs,
} from "convex/server";
import { env as publicEnv } from "$env/dynamic/public";
import { getToken } from "./session";

const CONVEX_URL =
  import.meta.env.VITE_CONVEX_URL || publicEnv.PUBLIC_CONVEX_URL;

// Convex client singleton
let client: ConvexClient | null = null;

export function getConvexClient(): ConvexClient {
  if (!client) {
    if (!CONVEX_URL) {
      throw new Error(
        "Convex URL is not configured. Set VITE_CONVEX_URL or PUBLIC_CONVEX_URL.",
      );
    }
    client = new ConvexClient(CONVEX_URL);
  }
  return client;
}

// Context key for the Convex client
const CONVEX_CLIENT_KEY = Symbol("convex-client");

export function setConvexClient(convexClient: ConvexClient) {
  setContext(CONVEX_CLIENT_KEY, convexClient);
}

export function getConvexClientFromContext(): ConvexClient {
  const client = getContext<ConvexClient>(CONVEX_CLIENT_KEY);
  if (!client) {
    throw new Error(
      "Convex client not found in context. Did you wrap your app in ConvexClientProvider?",
    );
  }
  return client;
}

// Reactive query hook
export function useQuery<Query extends FunctionReference<"query">>(
  query: Query,
  ...args: OptionalRestArgs<Query>
): Readable<FunctionReturnType<Query> | undefined> {
  const client = getConvexClientFromContext();

  return readable<FunctionReturnType<Query> | undefined>(undefined, (set) => {
    const unsubscribe = client.onUpdate(
      query,
      args[0] ?? {},
      (result) => {
        set(result as FunctionReturnType<Query>);
      },
      // Without this handler a single failing subscription (e.g. the frontend
      // calling a function the deployment doesn't have yet) tears down the
      // whole websocket in a reconnect loop, taking every other query on the
      // page down with it — the TVs then hang on the loading screen. With it,
      // the bad query stays `undefined` (callers fall back to defaults) and
      // the rest of the page keeps its live data.
      (error) => {
        console.error(`Convex query failed: ${query}`, error);
        set(undefined as FunctionReturnType<Query>);
      },
    );

    return () => {
      unsubscribe();
    };
  });
}

// Admin query hook — the reading counterpart of useAdminMutation. A guarded
// query (requireRole) needs the session token in its args, and the token is
// part of the subscription key, so it is read once when the subscription opens
// rather than per update.
export function useAdminQuery<Query extends FunctionReference<"query">>(
  query: Query,
  ...args: OptionalRestArgs<Query>
): Readable<FunctionReturnType<Query> | undefined> {
  return useQuery(query, {
    ...args[0],
    token: getToken(),
  } as OptionalRestArgs<Query>[0]);
}

// Mutation hook
export function useMutation<Mutation extends FunctionReference<"mutation">>(
  mutation: Mutation,
): (
  ...args: OptionalRestArgs<Mutation>
) => Promise<FunctionReturnType<Mutation>> {
  const client = getConvexClientFromContext();

  return async (...args: OptionalRestArgs<Mutation>) => {
    return client.mutation(mutation, args[0] ?? {}) as Promise<
      FunctionReturnType<Mutation>
    >;
  };
}

// Admin mutation hook — identical to useMutation but auto-attaches the current
// admin session token so server-side requireRole guards can authorize the call.
// Use this (not useMutation) for every staff/admin mutation; the guest order
// path keeps plain useMutation since it carries no token.
export function useAdminMutation<Mutation extends FunctionReference<"mutation">>(
  mutation: Mutation,
): (
  ...args: OptionalRestArgs<Mutation>
) => Promise<FunctionReturnType<Mutation>> {
  const client = getConvexClientFromContext();

  return async (...args: OptionalRestArgs<Mutation>) => {
    return client.mutation(mutation, {
      ...(args[0] ?? {}),
      token: getToken(),
    }) as Promise<FunctionReturnType<Mutation>>;
  };
}

// Admin action hook — token-attaching counterpart for guarded actions (e.g. refunds).
export function useAdminAction<Action extends FunctionReference<"action">>(
  action: Action,
): (...args: OptionalRestArgs<Action>) => Promise<FunctionReturnType<Action>> {
  const client = getConvexClientFromContext();

  return async (...args: OptionalRestArgs<Action>) => {
    return client.action(action, {
      ...(args[0] ?? {}),
      token: getToken(),
    }) as Promise<FunctionReturnType<Action>>;
  };
}

// Action hook
export function useAction<Action extends FunctionReference<"action">>(
  action: Action,
): (...args: OptionalRestArgs<Action>) => Promise<FunctionReturnType<Action>> {
  const client = getConvexClientFromContext();

  return async (...args: OptionalRestArgs<Action>) => {
    return client.action(action, args[0] ?? {}) as Promise<
      FunctionReturnType<Action>
    >;
  };
}

// Export the provider component path
export { default as ConvexClientProvider } from "./ConvexClientProvider.svelte";

// Re-export the admin session so consumers of the barrel get both the client
// hooks and the session store/types from a single entry point.
export { adminSession, setSession, clearSession, getToken, landingFor } from "./session";
export type { Role, AdminUser, AdminSession } from "./session";

// Re-export the convex function-reference types the hooks are built on. Admin
// packages resolve `convex/server` through this workspace package (convex is
// hoisted here, not into every consumer), so types come from a single place.
export type { FunctionReference, FunctionReturnType } from "convex/server";
