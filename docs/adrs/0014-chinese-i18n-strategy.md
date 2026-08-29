---
status: accepted
date: 2026-08-15
decision-makers: user
consulted: Claude
informed: staff
implemented: 2026-08-15
---

# Chinese: full for public-facing, English fallback for staff-facing

## Context and Problem Statement

The consolidated app serves a trilingual audience (Czech, English, Chinese). The original `web-menu` supported cs/en only; `web-site` added zh. The merged app needs a strategy for which surfaces get full Chinese translations and which don't. Staff-facing surfaces (admin, order management, TV signage) are used by Czech/English-speaking staff; public-facing surfaces (storefront, common chrome) serve all three languages.

## Decision Drivers

- Chinese-speaking guests need full storefront + common chrome in Chinese
- Staff-facing surfaces are used by Czech/English staff — Chinese translation is not urgent
- The type system requires `translations.zh` to be complete (symmetric with en/cs)
- Translation effort should focus on guest-facing value first

## Considered Options

1. **Translate everything to Chinese** — most complete, but staff surfaces have low guest-facing value
2. **Full Chinese for public surfaces, English fallback for staff surfaces** — pragmatic, focuses effort where it matters
3. **Chinese for public surfaces only, remove from type system** — would break the guest toggle

## Decision Outcome

Chosen option 2: Full Chinese translations for `common.ts` (shared chrome) and `marketing.ts` (storefront). Staff-facing surfaces (`admin`, `order`, `menu`, `tv` strings) fall back to English when `zh` is selected. The fallback is implemented by spreading `*.en` into the `zh` dictionary in `translations.ts`, which satisfies the type system without duplicating translations.

## Consequences

- Good: Chinese guests get a fully translated storefront
- Good: Type system stays satisfied (no `zh` key missing)
- Good: Translation effort focused on guest-facing value
- Neutral: A Chinese-speaking admin user sees English on staff surfaces (acceptable — staff are Czech/English)
- Bad: Asymmetry in the translation files (zh borrows from en for some surfaces)

## Confidence

0.8 — the approach is sound; expanding Chinese to staff surfaces is a future translation effort, not an architecture change.
