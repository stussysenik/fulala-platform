/**
 * VAT — one rate, expressed in basis points (1200 = 12 %) to keep money math
 * integer-only. Czech menu prices are VAT-inclusive, so the default mode is
 * 'inclusive': the gross price already contains the tax and we report the
 * contained portion. The rate lives in exactly one config value (the
 * `vatConfig` singleton), never hardcoded at a call site.
 */
import type { Cents } from "./money";
import { cents } from "./money";

/** Basis points: hundredths of a percent. `1200 = 12.00 %`. */
export type BasisPoints = number;

export type VatMode = "inclusive" | "exclusive";

export interface VatConfig {
  /** Tax rate in basis points (1200 = 12 %). */
  rateBps: BasisPoints;
  mode: VatMode;
}

/** Canonical Czech food rate: 12 %, inclusive. The single default. */
export const DEFAULT_VAT: VatConfig = { rateBps: 1200, mode: "inclusive" };

/**
 * VAT contained inside a gross (tax-inclusive) amount:
 * `gross − round(gross / (1 + rate))`, kept integer by dividing by
 * `(10000 + bps)`.
 */
export function includedVat(gross: Cents, rateBps: BasisPoints): Cents {
  const net = Math.round((gross * 10000) / (10000 + rateBps));
  return cents(gross - net);
}

/** VAT added on top of a net (tax-exclusive) amount. */
export function addedVat(net: Cents, rateBps: BasisPoints): Cents {
  return cents(Math.round((net * rateBps) / 10000));
}
