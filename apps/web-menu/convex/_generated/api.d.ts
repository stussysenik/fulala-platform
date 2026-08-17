/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as analytics from "../analytics.js";
import type * as archive from "../archive.js";
import type * as auth from "../auth.js";
import type * as blackbox from "../blackbox.js";
import type * as canvasDocs from "../canvasDocs.js";
import type * as crons from "../crons.js";
import type * as displayChannels from "../displayChannels.js";
import type * as displaySections from "../displaySections.js";
import type * as events from "../events.js";
import type * as exchangeRates from "../exchangeRates.js";
import type * as gallery from "../gallery.js";
import type * as http from "../http.js";
import type * as kds from "../kds.js";
import type * as layouts from "../layouts.js";
import type * as lib_capacity from "../lib/capacity.js";
import type * as lib_ids from "../lib/ids.js";
import type * as lib_payments from "../lib/payments.js";
import type * as media from "../media.js";
import type * as menu from "../menu.js";
import type * as migrations from "../migrations.js";
import type * as orderAnalytics from "../orderAnalytics.js";
import type * as orderLedger from "../orderLedger.js";
import type * as orders from "../orders.js";
import type * as paymentState from "../paymentState.js";
import type * as payments from "../payments.js";
import type * as presence from "../presence.js";
import type * as qrCodes from "../qrCodes.js";
import type * as reservations from "../reservations.js";
import type * as screenRegistry from "../screenRegistry.js";
import type * as seating from "../seating.js";
import type * as seed from "../seed.js";
import type * as settings from "../settings.js";
import type * as story from "../story.js";
import type * as sync from "../sync.js";
import type * as tables from "../tables.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  analytics: typeof analytics;
  archive: typeof archive;
  auth: typeof auth;
  blackbox: typeof blackbox;
  canvasDocs: typeof canvasDocs;
  crons: typeof crons;
  displayChannels: typeof displayChannels;
  displaySections: typeof displaySections;
  events: typeof events;
  exchangeRates: typeof exchangeRates;
  gallery: typeof gallery;
  http: typeof http;
  kds: typeof kds;
  layouts: typeof layouts;
  "lib/capacity": typeof lib_capacity;
  "lib/ids": typeof lib_ids;
  "lib/payments": typeof lib_payments;
  media: typeof media;
  menu: typeof menu;
  migrations: typeof migrations;
  orderAnalytics: typeof orderAnalytics;
  orderLedger: typeof orderLedger;
  orders: typeof orders;
  paymentState: typeof paymentState;
  payments: typeof payments;
  presence: typeof presence;
  qrCodes: typeof qrCodes;
  reservations: typeof reservations;
  screenRegistry: typeof screenRegistry;
  seating: typeof seating;
  seed: typeof seed;
  settings: typeof settings;
  story: typeof story;
  sync: typeof sync;
  tables: typeof tables;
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
