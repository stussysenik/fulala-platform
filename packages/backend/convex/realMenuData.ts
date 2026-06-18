/**
 * AUTO-GENERATED from the real prod export (cheery-setter-27) by
 * scripts/transform-prod-menu.cjs. Do not edit by hand — re-run the script.
 * Prices are in haléř (Cents). Categories referenced by slug; FK remapped on load.
 */
/* eslint-disable */

export interface RealCategory {
	name: string;
	displayName: string;
	displayNameLocal?: string;
	subtitle?: string;
	sortOrder: number;
	isActive: boolean;
}
export interface RealItem {
	categoryName: string;
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	description?: string;
	price: number;
	sortOrder: number;
	isAvailable: boolean;
	/** Legacy static path (older placeholder layer); only when no real photo. */
	imageUrl?: string;
	/** Prod storage id of the REAL uploaded photo; blob committed in seed-assets/menu. */
	imageStorageId?: string;
	itemCode?: string;
	allergenNumbers?: number[];
}
export interface RealSetting {
	key: string;
	value: unknown;
}
export const categories: RealCategory[] = [
  {
    "name": "wontons",
    "displayName": "WONTONS",
    "sortOrder": 7,
    "isActive": true,
    "displayNameLocal": "WONTONY"
  },
  {
    "name": "rice",
    "displayName": "RICE",
    "sortOrder": 6,
    "isActive": true,
    "displayNameLocal": "RÝŽE"
  },
  {
    "name": "noodle-soups",
    "displayName": "NOODLE SOUPS",
    "sortOrder": 2,
    "isActive": true,
    "displayNameLocal": "POLÉVKY S NUDLEMI",
    "subtitle": "Mains / Hlavní jídla"
  },
  {
    "name": "extras",
    "displayName": "EXTRAS",
    "sortOrder": 3,
    "isActive": true,
    "displayNameLocal": "EXTRA"
  },
  {
    "name": "baos-buns",
    "displayName": "BAOS & BUNS",
    "sortOrder": 5,
    "isActive": true,
    "displayNameLocal": "BAO BUCHTY"
  },
  {
    "name": "drinks",
    "displayName": "DRINKS",
    "sortOrder": 4,
    "isActive": true,
    "displayNameLocal": "NÁPOJE"
  },
  {
    "name": "steamed-dumplings",
    "displayName": "STEAMED DUMPLINGS",
    "sortOrder": 1,
    "isActive": true,
    "displayNameLocal": "PARNÍ KNEDLÍČKY",
    "subtitle": "Starters / Předkrmy"
  },
  {
    "name": "specials",
    "displayName": "SPECIALS",
    "displayNameLocal": "SPECIALITY",
    "sortOrder": 8,
    "isActive": true
  },
  {
    "name": "desserts",
    "displayName": "DESSERTS",
    "displayNameLocal": "DEZERTY",
    "sortOrder": 9,
    "isActive": true
  },
  {
    "name": "work-lunch",
    "displayName": "WORK LUNCH",
    "displayNameLocal": "PRACOVNÍ OBĚD",
    "subtitle": "Mon–Fri 11:00–14:00 / Po–Pá",
    "sortOrder": 10,
    "isActive": true
  }
];

export const items: RealItem[] = [
  {
    "categoryName": "extras",
    "name": "Boiled Egg",
    "price": 2900,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "+ Vařené vejce"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Rice Noodles with Minced Pork",
    "price": 28900,
    "sortOrder": 5,
    "isAvailable": true,
    "nameLocal": "Rýžové nudle s mletým vepřovým 🐖",
    "nameChinese": "猪肉米线",
    "description": "Thick rice noodles with minced pork, gluten-free",
    "imageUrl": "/images/menu/0659_MQ.webp",
    "allergenNumbers": [
      6
    ]
  },
  {
    "categoryName": "drinks",
    "name": "House-crafted cocktails",
    "price": 8900,
    "sortOrder": 2,
    "isAvailable": true,
    "nameLocal": "Domácí limonáda",
    "imageStorageId": "kg2cvqr8f7a3hf2r5j3bwhskph88js3c"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Fresh Noodles with Braised Beef Brisket",
    "price": 31900,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "Čerstvé nudle s dušeným hovězím 🐂",
    "nameChinese": "牛腩面",
    "description": "Hand-pulled noodles in rich beef broth with braised brisket",
    "imageStorageId": "kg258d8x5atve1dtyfgxtgz7rd88j4ne",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Chinese Steamed Chicken Dumplings",
    "price": 19900,
    "sortOrder": 4,
    "isAvailable": true,
    "nameLocal": "Kuřecí knedlíčky se špenátem, kukuřicí a sýrem 🐓",
    "nameChinese": "鸡肉奶酪",
    "description": "Chicken dumplings with spinach, corn and cheese",
    "imageStorageId": "kg2ffvswsce69xdsknnt7wcm1988kkq6",
    "allergenNumbers": [
      1,
      3,
      7
    ]
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Red Bean Paste Bun",
    "price": 8900,
    "sortOrder": 6,
    "isAvailable": true,
    "nameLocal": "Bao se sladkou náplní z červených fazolí 🫘",
    "nameChinese": "寿桃豆沙包",
    "description": "Sweet peach-shaped buns with red bean paste",
    "imageStorageId": "kg27eabvm7vswwxm6yxrk8d0rd88jw2c",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "drinks",
    "name": "Soft Drink",
    "price": 6500,
    "sortOrder": 5,
    "isAvailable": true,
    "nameLocal": "Kofola",
    "imageStorageId": "kg283dh8crbdy1v3zg4cm3575n88jjre"
  },
  {
    "categoryName": "drinks",
    "name": "Herbal Tea",
    "price": 8500,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "Wang Lao Ji",
    "nameChinese": "王老吉",
    "imageUrl": "/images/drinks/wanglaoji.webp"
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Steamed Beef & Onion Dumplings",
    "price": 20900,
    "sortOrder": 3,
    "isAvailable": true,
    "nameLocal": "Hovězí knedlíčky s cibulí 🐂",
    "nameChinese": "牛肉蒸饺",
    "description": "Steamed beef dumplings with onion",
    "imageStorageId": "kg2fsj6sgs92q4bqxt9vedjnss88kcmy",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "extras",
    "name": "Chicken",
    "price": 7900,
    "sortOrder": 4,
    "isAvailable": true,
    "nameLocal": "+ Kuřecí"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Fresh Noodles with Eggplant (Vegetarian)",
    "price": 26900,
    "sortOrder": 3,
    "isAvailable": true,
    "nameLocal": "Lilkové nudle (vegetariánské) 🍆",
    "nameChinese": "茄子素面",
    "description": "Fresh noodles with braised eggplant, vegetarian",
    "imageStorageId": "kg22jjpeq296xde6e1bjjn0e9x88k3h1",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "baos-buns",
    "name": "Golden Milk",
    "price": 8900,
    "sortOrder": 1,
    "isAvailable": true,
    "description": "Milk, eggs",
    "imageStorageId": "kg2bxn1y6nydynnyenem2cbyex88j9j0"
  },
  {
    "categoryName": "extras",
    "name": "Pork",
    "price": 6900,
    "sortOrder": 5,
    "isAvailable": true,
    "nameLocal": "+ Vepřové"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Diced Chicken with Red & Green Peppers Noodles",
    "price": 27900,
    "sortOrder": 4,
    "isAvailable": true,
    "nameLocal": "Kuřecí nudle s červenou a zelenou paprikou 🐓",
    "nameChinese": "青红椒炒鸡丁",
    "description": "Fresh noodles with diced chicken, red and green peppers",
    "imageUrl": "/images/menu/0723_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "extras",
    "name": "Beef",
    "price": 9900,
    "sortOrder": 6,
    "isAvailable": true,
    "nameLocal": "+ Hovězí"
  },
  {
    "categoryName": "extras",
    "name": "Over-Easy Egg",
    "price": 2900,
    "sortOrder": 2,
    "isAvailable": true,
    "nameLocal": "+ Na měkko"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Chongqing Wanza Noodles",
    "price": 30900,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "Wangza nudle 🫛",
    "nameChinese": "重庆碗杂面",
    "imageStorageId": "kg21fbb5rczayqdx8ppwptm7m988kf6j",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "wontons",
    "name": "Cantonese Wontons",
    "price": 8900,
    "sortOrder": 1,
    "isAvailable": true,
    "description": "Meat",
    "imageStorageId": "kg22wzmdwshp9kaxcnye5y0qmh88kzst"
  },
  {
    "categoryName": "drinks",
    "name": "Beer",
    "price": 7900,
    "sortOrder": 3,
    "isAvailable": true,
    "nameLocal": "Tsingtao",
    "nameChinese": "青岛啤酒",
    "imageUrl": "/images/drinks/tsingtao.webp"
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Steamed Shrimp Dumplings",
    "price": 18900,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "Krevetové knedlíčky 🦐",
    "nameChinese": "虾饺",
    "description": "Crystal shrimp dumplings",
    "imageStorageId": "kg291sakkrv2hrpbv5m249ygr188j126",
    "allergenNumbers": [
      1,
      2,
      6,
      11
    ]
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Golden Milk Bun",
    "price": 8900,
    "sortOrder": 5,
    "isAvailable": true,
    "nameLocal": "Golden Milk Bun",
    "nameChinese": "玉兔奶黄包",
    "description": "Sweet steamed bun with custard filling",
    "imageStorageId": "kg2b475791v8xt5n07n9qw02t188j7st",
    "allergenNumbers": [
      1,
      3,
      7
    ]
  },
  {
    "categoryName": "noodle-soups",
    "name": "Fresh noodles with fried tofu puffs",
    "price": 25900,
    "sortOrder": 1,
    "isAvailable": false,
    "nameLocal": "Čerstvé nudle smažené tofu pufy houby ",
    "nameChinese": "豆腐素面",
    "imageUrl": "/images/menu/0704_MQ.webp"
  },
  {
    "categoryName": "rice",
    "name": "Taiwanese Rice",
    "price": 26900,
    "sortOrder": 1,
    "isAvailable": true,
    "description": "Beef, onions"
  },
  {
    "categoryName": "drinks",
    "name": "Coffee",
    "price": 6500,
    "sortOrder": 4,
    "isAvailable": true,
    "nameLocal": "Káva",
    "imageUrl": "/images/drinks/coffee.webp"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Fresh Noodles with Minced Pork & Seasonal Vegetables",
    "price": 28900,
    "sortOrder": 2,
    "isAvailable": true,
    "nameLocal": "Tradiční čínské nudle s mletým vepřovým a zeleninkou 🐖",
    "nameChinese": "猪肉面",
    "description": "Fresh noodles topped with minced pork and seasonal vegetables",
    "imageUrl": "/images/menu/0642_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Steamed Pork & Chinese Cabbage Dumplings",
    "price": 17900,
    "sortOrder": 2,
    "isAvailable": true,
    "nameLocal": "Vepřové knedlíčky s čínským zelím 🐖",
    "nameChinese": "猪肉蒸饺",
    "description": "Steamed pork dumplings with napa cabbage",
    "imageStorageId": "kg25hb03vcnbcrxph9e36b8kjx88jh28",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "extras",
    "name": "Extra Noodles",
    "price": 4900,
    "sortOrder": 3,
    "isAvailable": true,
    "nameLocal": "+ Nudle"
  },
  {
    "categoryName": "baos-buns",
    "name": "Red Bean",
    "price": 8900,
    "sortOrder": 2,
    "isAvailable": true,
    "description": "Red bean",
    "imageUrl": "/images/menu/0795_MQ.webp"
  },
  {
    "categoryName": "specials",
    "name": "Orange Chicken",
    "nameLocal": "Pomerančové kuře",
    "nameChinese": "陈皮鸡",
    "description": "Crispy chicken in a bright sweet-tangy orange glaze",
    "price": 18900,
    "sortOrder": 1,
    "isAvailable": true
  },
  {
    "categoryName": "specials",
    "name": "Rou Jia Mo (Chinese Hamburger)",
    "nameLocal": "Rou Jia Mo (čínský hamburger)",
    "nameChinese": "肉夹馍",
    "description": "Slow-braised pork stuffed in a toasted flatbread bun",
    "price": 11900,
    "sortOrder": 2,
    "isAvailable": true
  },
  {
    "categoryName": "desserts",
    "name": "Mango Sticky Rice",
    "nameLocal": "Mango s lepkavou rýží",
    "nameChinese": "芒果糯米饭",
    "description": "Warm coconut sticky rice with fresh mango",
    "price": 12900,
    "sortOrder": 1,
    "isAvailable": true
  },
  {
    "categoryName": "work-lunch",
    "name": "Work Lunch — Noodle Box",
    "nameLocal": "Pracovní oběd — nudle",
    "description": "Choice of noodles + a drink. Ready fast, fewest taps.",
    "price": 15900,
    "sortOrder": 1,
    "isAvailable": true
  },
  {
    "categoryName": "work-lunch",
    "name": "Work Lunch — Dumpling Box",
    "nameLocal": "Pracovní oběd — knedlíčky",
    "description": "6 dumplings + a drink. Office-friendly portion.",
    "price": 16900,
    "sortOrder": 2,
    "isAvailable": true
  },
  {
    "categoryName": "work-lunch",
    "name": "Work Lunch — Bao Combo",
    "nameLocal": "Pracovní oběd — bao",
    "description": "2 bao + a drink. Light and quick.",
    "price": 14900,
    "sortOrder": 3,
    "isAvailable": true
  }
];

export const settings: RealSetting[] = [
  {
    "key": "customer-info",
    "value": {
      "sections": [
        {
          "description": "Kids/family portions available on request",
          "descriptionLocal": "Dětské / rodinné porce na vyžádání",
          "title": "Kids & Family",
          "titleLocal": "Děti a rodina"
        },
        {
          "description": "10% off with valid ISIC card",
          "descriptionLocal": "10% sleva s platnou ISIC kartou",
          "title": "Students -10%",
          "titleLocal": "Studenti -10%"
        },
        {
          "description": "10% off for guests aged 65+",
          "descriptionLocal": "10% sleva pro hosty 65+",
          "title": "Seniors -10%",
          "titleLocal": "Senioři -10%"
        }
      ]
    }
  },
  {
    "key": "menu-schedule",
    "value": {
      "endDate": "2026-06-21",
      "monthLabel": "June",
      "startDate": "2026-06-15",
      "weekNumber": 3,
      "year": 2026
    }
  },
  {
    "key": "theme",
    "value": {
      "colors": {
        "accent": "#E83636",
        "available": "#2d5016",
        "background": "#FFFFFF",
        "border": "#E8E8E4",
        "price": "#28A745",
        "surface": "#FFFFFF",
        "text": "#2C2C2C",
        "textMuted": "#6B6B6B",
        "unavailable": "#dc2626"
      },
      "currency": {
        "baseCurrency": "CZK",
        "compactMode": true,
        "displayCurrencies": [
          "CZK",
          "EUR"
        ],
        "displayMode": "single",
        "rates": {
          "CNY": 0.32361,
          "CZK": 1,
          "EUR": 0.04137,
          "USD": 0.04785
        },
        "showSymbols": true
      },
      "display": {
        "imageSize": "large",
        "priceAlignment": "right",
        "showCurrencySymbol": true,
        "showImages": true
      },
      "fonts": {
        "body": "Inter, sans-serif",
        "headline": "Roboto, sans-serif",
        "price": "Open Sans, sans-serif"
      },
      "spacing": {
        "categoryGap": "3rem",
        "itemGap": "2rem",
        "scale": 1.25
      },
      "tv": {
        "columnCount": 3,
        "scaleFactor": 1.5
      },
      "typography": {
        "allergenSize": "0.8125rem",
        "bodySize": "1.25rem",
        "headlineSize": "1.5rem",
        "lineSpacing": 1.6,
        "priceSize": "1.5rem",
        "subheadlineSize": "1.25rem"
      }
    }
  },
  {
    "key": "page-settings",
    "value": {
      "home": {
        "showAllergens": false
      },
      "tv-dumplings": {
        "showAllergens": false
      },
      "tv-noodles": {
        "showAllergens": false
      }
    }
  }
];
