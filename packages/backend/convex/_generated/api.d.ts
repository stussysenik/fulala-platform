/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as helpers from "../helpers.js";
import type * as http from "../http.js";
import type * as menu from "../menu.js";
import type * as orders from "../orders.js";
import type * as paymentActions from "../paymentActions.js";
import type * as payments from "../payments.js";
import type * as payments_provider from "../payments/provider.js";
import type * as payments_stripe from "../payments/stripe.js";
import type * as payments_stub from "../payments/stub.js";
import type * as qr from "../qr.js";
import type * as seed from "../seed.js";
import type * as sessions from "../sessions.js";
import type * as stats from "../stats.js";
import type * as tables from "../tables.js";
import type * as validators from "../validators.js";
import type * as vat from "../vat.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  helpers: typeof helpers;
  http: typeof http;
  menu: typeof menu;
  orders: typeof orders;
  paymentActions: typeof paymentActions;
  payments: typeof payments;
  "payments/provider": typeof payments_provider;
  "payments/stripe": typeof payments_stripe;
  "payments/stub": typeof payments_stub;
  qr: typeof qr;
  seed: typeof seed;
  sessions: typeof sessions;
  stats: typeof stats;
  tables: typeof tables;
  validators: typeof validators;
  vat: typeof vat;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
