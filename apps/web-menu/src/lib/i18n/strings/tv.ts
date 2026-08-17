// tv surface strings. Owned by the tv-i18n sweep. Add keys in cs+en+zh (symmetric).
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
    tvValentineGreeting: "Šťastný Valentýn",
  },
  zh: {
    tvDumplingsTitle: "蒸饺",
    tvNoodlesTitle: "汤面",
    tvInfoTitle: "信息 & 饮品",
    tvTagFeatured: "推荐",
    tvTagSweet: "甜点",
    tvTagGlutenFree: "无麸质",
    tvSoldOut: "已售罄",
    tvFooterPrices: "价格为捷克克朗。所有价格均含增值税。",
    tvScheduleWeek: "周",
    tvExtraLabel: "加料",
    tvDrinksTitle: "饮品",
    tvValentineGreeting: "情人节快乐",
  },
} satisfies Record<"en" | "cs" | "zh", Record<string, string>>;
