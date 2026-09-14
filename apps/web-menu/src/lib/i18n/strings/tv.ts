// tv surface strings. Owned by the tv-i18n sweep. Add keys in cs+en (symmetric).
export const tv = {
  en: {
    // Page titles (browser tab / signage head)
    tvDumplingsTitle: "Steamed Dumplings",
    tvNoodlesTitle: "Noodle Soups",
    tvInfoTitle: "Info & Drinks",
    // Item tags
    tvTagFeatured: "Recommended",
    tvTagSweet: "Sweet",
    tvTagGlutenFree: "Gluten-Free",
    tvSoldOut: "SOLD OUT",
    // Footer
    tvFooterPrices: "Prices in CZK. All prices include VAT.",
    // Header / schedule
    tvScheduleWeek: "Week",
    // Info page
    tvExtraLabel: "EXTRA",
    tvDrinksTitle: "Drinks",
    // Serving style (noodle dishes)
    tvServingSoup: "In Soup",
    tvServingDry: "Tossed / Dry",
    // Valentine
    tvValentineGreeting: "Happy Valentine's Day",
  },
  cs: {
    tvDumplingsTitle: "Parní Knedlíčky",
    tvNoodlesTitle: "Polévky s Nudlemi",
    tvInfoTitle: "Info & Nápoje",
    tvTagFeatured: "Doporučujeme",
    tvTagSweet: "Sladké",
    tvTagGlutenFree: "Bezlepkové",
    tvSoldOut: "VYPRODÁNO",
    tvFooterPrices: "Ceny v Kč. Všechny ceny jsou včetně DPH.",
    tvScheduleWeek: "Týden",
    tvExtraLabel: "EXTRA",
    tvDrinksTitle: "Nápoje",
    tvServingSoup: "V polévce",
    tvServingDry: "Suché míchané",
    tvValentineGreeting: "Šťastný Valentýn",
  },
} satisfies Record<"en" | "cs", Record<string, string>>;
