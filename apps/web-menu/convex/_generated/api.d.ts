/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as _test_fakeDb from "../_test/fakeDb.js";
import type * as analytics from "../analytics.js";
import type * as archive from "../archive.js";
import type * as auth from "../auth.js";
import type * as canvasDocs from "../canvasDocs.js";
import type * as crons from "../crons.js";
import type * as displayChannels from "../displayChannels.js";
import type * as displaySections from "../displaySections.js";
import type * as effect_menuSyncEffect from "../effect/menuSyncEffect.js";
import type * as effect_qrRotationEffect from "../effect/qrRotationEffect.js";
import type * as events from "../events.js";
import type * as exchangeRates from "../exchangeRates.js";
import type * as gallery from "../gallery.js";
import type * as http from "../http.js";
import type * as kds from "../kds.js";
import type * as layouts from "../layouts.js";
import type * as lib_capacity from "../lib/capacity.js";
import type * as lib_ids from "../lib/ids.js";
import type * as lib_payments from "../lib/payments.js";
import type * as lib_qerko from "../lib/qerko.js";
import type * as media from "../media.js";
import type * as menu from "../menu.js";
import type * as menuItems from "../menuItems.js";
import type * as menuSync from "../menuSync.js";
import type * as menuSyncLog from "../menuSyncLog.js";
import type * as migrations from "../migrations.js";
import type * as orderAnalytics from "../orderAnalytics.js";
import type * as orderLedger from "../orderLedger.js";
import type * as orders from "../orders.js";
import type * as paymentState from "../paymentState.js";
import type * as payments from "../payments.js";
import type * as print from "../print.js";
import type * as printDrain from "../printDrain.js";
import type * as qerko from "../qerko.js";
import type * as qrCodes from "../qrCodes.js";
import type * as reservations from "../reservations.js";
import type * as screenRegistry from "../screenRegistry.js";
import type * as seasons from "../seasons.js";
import type * as seating from "../seating.js";
import type * as seed from "../seed.js";
import type * as settings from "../settings.js";
import type * as story from "../story.js";
import type * as tables from "../tables.js";
import type * as tax from "../tax.js";
import type * as tickets from "../tickets.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "_test/fakeDb": typeof _test_fakeDb;
  analytics: typeof analytics;
  archive: typeof archive;
  auth: typeof auth;
  canvasDocs: typeof canvasDocs;
  crons: typeof crons;
  displayChannels: typeof displayChannels;
  displaySections: typeof displaySections;
  "effect/menuSyncEffect": typeof effect_menuSyncEffect;
  "effect/qrRotationEffect": typeof effect_qrRotationEffect;
  events: typeof events;
  exchangeRates: typeof exchangeRates;
  gallery: typeof gallery;
  http: typeof http;
  kds: typeof kds;
  layouts: typeof layouts;
  "lib/capacity": typeof lib_capacity;
  "lib/ids": typeof lib_ids;
  "lib/payments": typeof lib_payments;
  "lib/qerko": typeof lib_qerko;
  media: typeof media;
  menu: typeof menu;
  menuItems: typeof menuItems;
  menuSync: typeof menuSync;
  menuSyncLog: typeof menuSyncLog;
  migrations: typeof migrations;
  orderAnalytics: typeof orderAnalytics;
  orderLedger: typeof orderLedger;
  orders: typeof orders;
  paymentState: typeof paymentState;
  payments: typeof payments;
  print: typeof print;
  printDrain: typeof printDrain;
  qerko: typeof qerko;
  qrCodes: typeof qrCodes;
  reservations: typeof reservations;
  screenRegistry: typeof screenRegistry;
  seasons: typeof seasons;
  seating: typeof seating;
  seed: typeof seed;
  settings: typeof settings;
  story: typeof story;
  tables: typeof tables;
  tax: typeof tax;
  tickets: typeof tickets;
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
