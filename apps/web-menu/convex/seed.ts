import { mutation } from "./_generated/server";

// ============================================================================
// Single source of truth for the Fulala menu.
//
// Consolidates all prior seed mutations into one idempotent mutation.
// Every item carries: name (en/cs/zh), price, portionGrams, size,
// allergenCodes + allergenNumbers, dietaryTags, productionMethod.
//
// 81 items across 9 categories — the full Fulala kitchen.
// ============================================================================

interface SeedItem {
  code: string;
  name: string;
  nameLocal: string;
  nameChinese?: string;
  description: string;
  descriptionLocal: string;
  price: number;
  size?: { value: number; unit: string };
  quantity?: string;
  portionGrams?: number;
  allergenCodes?: string[];
  allergenNumbers?: number[];
  priceTiers?: { quantity: string; price: number }[];
  isFeatured?: boolean;
  isSweet?: boolean;
  isGlutenFree?: boolean;
  isAvailable?: boolean;
  servingStyle?: 'soup' | 'dry' | 'bowl' | 'steamed' | 'drink' | 'snack';
  productionMethod?: 'steamed' | 'boiled' | 'stir-fried' | 'deep-fried' | 'braised' | 'roasted' | 'raw' | 'fermented' | 'brewed' | 'mixed';
  dietaryTags?: string[];
  optionGroups?: Array<{
    key: string;
    label: string;
    values: Array<{ label: string; price: number }>;
  }>;
  imageUrl?: string;
  isIllustrative?: boolean;
}

interface SeedCategory {
  name: string;
  displayName: string;
  displayNameLocal: string;
  subtitle?: string;
  sortOrder: number;
  items: SeedItem[];
}

const MENU: SeedCategory[] = [
  // ── 1. STEAMED DUMPLINGS ──────────────────────────────────────────────
  {
    name: "steamed-dumplings",
    displayName: "STEAMED DUMPLINGS",
    displayNameLocal: "PARNÍ KNEDLÍČKY",
    subtitle: "Předkrmy",
    sortOrder: 1,
    items: [
      { code: "D1", name: "Har Gow with Shrimp", nameLocal: "Har Gow s krevetami", nameChinese: "虾饺", description: "Crystal shrimp dumplings, soy sauce", descriptionLocal: "Křišťálové knedlíčky s krevetami, sójová omáčka", price: 179, size: { value: 6, unit: "ks" }, portionGrams: 180, productionMethod: "steamed", allergenCodes: ["1a", "2", "6", "11"], allergenNumbers: [1, 2, 6, 11], dietaryTags: ["contains-seafood"], imageUrl: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D2", name: "Steamed Pork & Chinese Cabbage Dumplings", nameLocal: "Dušené knedlíčky se zelím", nameChinese: "猪肉蒸饺", description: "Steamed pork dumplings with napa cabbage", descriptionLocal: "Dušené knedlíčky s vepřovým masem a čínským zelím", price: 179, size: { value: 6, unit: "ks" }, portionGrams: 210, productionMethod: "steamed", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D3", name: "Steamed Beef & Onion Dumplings", nameLocal: "Dušené knedlíčky s cibulí", nameChinese: "牛肉蒸饺", description: "Steamed beef dumplings with onion", descriptionLocal: "Dušené knedlíčky s hovězím masem a cibulí", price: 209, size: { value: 6, unit: "ks" }, portionGrams: 210, productionMethod: "steamed", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-beef"], imageUrl: "https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D4", name: "Chicken, Spinach & Corn Dumplings with Cheese", nameLocal: "Kuřecí knedlíčky se špenátem", nameChinese: "鸡肉奶酪饺", description: "Chicken dumplings with spinach, corn and cheese", descriptionLocal: "Kuřecí knedlíčky se špenátem, kukuřicí a sýrem", price: 199, size: { value: 6, unit: "ks" }, portionGrams: 200, productionMethod: "steamed", allergenCodes: ["1", "3", "7"], allergenNumbers: [1, 3, 7], dietaryTags: ["contains-chicken"], imageUrl: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D5", name: "Pork & Czech Sauerkraut Dumplings", nameLocal: "Knedlíčky se zelím", nameChinese: "酸菜猪肉饺", description: "Pork dumplings with Czech sauerkraut", descriptionLocal: "Knedlíčky s vepřovým masem a českým zelím", price: 189, size: { value: 6, unit: "ks" }, portionGrams: 210, productionMethod: "steamed", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D6", name: "Steamed Zucchini & Egg Dumplings", nameLocal: "Dušené knedlíčky s cuketou", nameChinese: "鸡蛋西葫芦饺", description: "Steamed dumplings with zucchini and egg", descriptionLocal: "Dušené knedlíčky s cuketou a vejcem", price: 169, size: { value: 6, unit: "ks" }, portionGrams: 180, productionMethod: "steamed", allergenCodes: ["1", "3", "6"], allergenNumbers: [1, 3, 6], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1547928576-b822bc410bdf?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D7", name: "Steamed Vegan Dumplings", nameLocal: "Dušené veganské knedlíčky", nameChinese: "纯素蒸饺", description: "Fresh mushrooms, carrot, young bamboo shoots, tofu & vegetable oil", descriptionLocal: "Čerstvé houby, mrkev, mladé bambusové výhonky, tofu a rostlinný olej", price: 169, size: { value: 6, unit: "ks" }, portionGrams: 180, productionMethod: "steamed", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["vegan", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D8", name: "Hangzhou Juicy Pork Xiaolongbao", nameLocal: "Xiaolongbao z Hangzhou", nameChinese: "杭州小笼包", description: "Hangzhou-style juicy pork soup dumplings", descriptionLocal: "Šťavnaté vepřové knedlíčky v polévce, styl z Hangzhou", price: 199, size: { value: 6, unit: "ks" }, portionGrams: 240, productionMethod: "steamed", allergenCodes: ["1", "3", "6"], allergenNumbers: [1, 3, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D9", name: "Steamed Red Bean Bun", nameLocal: "Buchty s červenými fazolemi", nameChinese: "蒸红豆包", description: "Steamed bun with red bean paste", descriptionLocal: "Dušené buchty s náplní z červených fazolí", price: 89, size: { value: 3, unit: "ks" }, portionGrams: 180, productionMethod: "steamed", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], isSweet: true, dietaryTags: ["vegetarian"], isAvailable: false, imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "D10", name: "Cantonese Wontons", nameLocal: "Kantonské wontony", nameChinese: "招牌现包馄饨", description: "Wontons with pork filling, freshly made", descriptionLocal: "Wontony s vepřovou náplní, čerstvě připravené", price: 99, size: { value: 3, unit: "ks" }, portionGrams: 120, productionMethod: "boiled", allergenCodes: ["1", "3", "6"], allergenNumbers: [1, 3, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop", isIllustrative: true },
    ],
  },
  // ── 2. NOODLE SOUPS ───────────────────────────────────────────────────
  {
    name: "noodle-soups",
    displayName: "NOODLE SOUPS",
    displayNameLocal: "POLÉVKY S NUDLEMI",
    subtitle: "Hlavní jídla",
    sortOrder: 2,
    items: [
      { code: "Nu1", name: "Fresh Noodles with Minced Pork in Broth", nameLocal: "Nudle s mletým vepřovým", nameChinese: "猪肉面", description: "Fresh noodles with minced pork in broth & seasonal vegetables", descriptionLocal: "Čerstvé nudle s mletým vepřovým masem ve vývaru a sezónní zeleninou", price: 289, portionGrams: 450, productionMethod: "boiled", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu2", name: "Fresh Beef Noodles in House Broth", nameLocal: "Nudle s dušeným hovězím", nameChinese: "红烧牛肉面", description: "Fresh beef noodles in house broth & seasonal vegetables", descriptionLocal: "Čerstvé nudle s dušeným hovězím masem ve vývaru a sezónní zeleninou", price: 319, portionGrams: 480, productionMethod: "braised", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-beef"], imageUrl: "https://images.unsplash.com/photo-1555126634-323283e090fa?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu3", name: "Spicy Chicken Noodles in House Broth", nameLocal: "Pikantní kuřecí nudle", nameChinese: "香辣鸡肉面", description: "Spicy chicken noodles in house broth & seasonal vegetables", descriptionLocal: "Čerstvé nudle s pikantními kuřecími kousky v domácím vývaru a sezónní zeleninou", price: 279, portionGrams: 450, productionMethod: "boiled", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-chicken"], imageUrl: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu4", name: "Fresh Chongqing Wanza Noodles", nameLocal: "Nudle Chongqing Wanza", nameChinese: "重庆豌杂面", description: "Noodles with stewed peas, minced pork, Chongqing style", descriptionLocal: "Čerstvé nudle s dušeným hráškem a mletým vepřovým, styl z Čchongčchingu", price: 309, portionGrams: 420, productionMethod: "stir-fried", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu5", name: "Fresh Noodles with Eggplant in Broth", nameLocal: "Nudle s lilkem", nameChinese: "茄子素面", description: "Fresh noodles with eggplant in broth (vegetarian)", descriptionLocal: "Čerstvé nudle s lilkem ve vývaru (vegetariánské)", price: 269, portionGrams: 430, productionMethod: "stir-fried", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1609501676725-7186f017a4b7?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu6", name: "Fresh Noodles with Fried Tofu Puffs & Shiitake", nameLocal: "Nudle s tofu a šiitake", nameChinese: "豆腐素面", description: "Fresh noodles with fried tofu puffs & shiitake mushrooms (vegetarian)", descriptionLocal: "Čerstvé nudle se smaženým tofu a houbami šiitake (vegetariánské)", price: 259, portionGrams: 420, productionMethod: "stir-fried", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["vegetarian", "vegan"], imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu7", name: "Tomato & Egg Noodles in Broth", nameLocal: "Nudle s rajčaty a vejci", nameChinese: "西红柿鸡蛋面", description: "Classic Chinese home-style dish", descriptionLocal: "Klasická čínská domácí jídla", price: 199, portionGrams: 400, productionMethod: "stir-fried", allergenCodes: ["1", "3", "6"], allergenNumbers: [1, 3, 6], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1557872943-16a5ac26437e?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu8", name: "Sichuan Style Chao Shou in Broth", nameLocal: "S'-čchuan Chao Shou", nameChinese: "四川抄手", description: "Sichuan style wontons in broth, freshly made to order", descriptionLocal: "Wontony ve vývaru stylu S'-čchuan, čerstvě připravené na objednávku", price: 279, portionGrams: 380, productionMethod: "boiled", allergenCodes: ["1", "3", "6"], allergenNumbers: [1, 3, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "R9", name: "Taiwanese Braised Pork Rice Bowl", nameLocal: "Tchajwanské vepřové s rýží", nameChinese: "台式卤肉饭", description: "Slow braised pork belly rice bowl, generous portion", descriptionLocal: "Tchajwanské vepřové bůček pomalu dušené s rýží, velká porce", price: 269, portionGrams: 400, productionMethod: "braised", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu13", name: "Deluxe Seafood Noodles in Rich Broth", nameLocal: "Nudle s mořskými plody", nameChinese: "浓郁海鲜汤面", description: "King prawns, clams, mussel, handmade fish ball, fresh mushrooms", descriptionLocal: "Krevety, měkkýši, slávky, ručně vyráběné rybulky, čerstvé houby", price: 489, portionGrams: 500, productionMethod: "boiled", allergenCodes: ["1", "2", "4", "6", "14"], allergenNumbers: [1, 2, 4, 6, 14], dietaryTags: ["contains-seafood"], isFeatured: true, imageUrl: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu14", name: "Crossing the Bridge Noodles", nameLocal: "Nudle přes most", nameChinese: "过桥米线", description: "Yunnan-style rice noodles with chicken, quail egg and fresh herbs", descriptionLocal: "Juangské rýžové nudle s kuřecím masem, křepelčími vejci a čerstvými bylinkami", price: 349, portionGrams: 520, productionMethod: "boiled", allergenCodes: ["1", "3", "6"], allergenNumbers: [1, 3, 6], dietaryTags: ["contains-chicken"], imageUrl: "https://images.unsplash.com/photo-1555126634-323283e090fa?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "Nu10", name: "Dry Tossed Noodles", nameLocal: "Suché míchané nudle", nameChinese: "干拌面", description: "Fresh noodles with meat and seasonal vegetables (without broth)", descriptionLocal: "Čerstvé nudle s masem a sezónní zeleninou (bez vývaru)", price: 309, portionGrams: 380, productionMethod: "stir-fried", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?w=400&h=400&fit=crop", isIllustrative: true, optionGroups: [{ key: "meat", label: "Maso", values: [{ label: "Vepřové", price: 319 }, { label: "Hovězí", price: 339 }, { label: "Kuřecí", price: 309 }] }] },
      { code: "Nu11", name: "Gluten-Free Thick Rice Noodles with Meat in Broth", nameLocal: "Bezlepkové rýžové nudle", nameChinese: "米线", description: "GF thick rice noodles served in broth with meat", descriptionLocal: "Bezlepkové tlusté rýžové nudle podávané ve vývaru s masem", price: 299, portionGrams: 450, productionMethod: "boiled", allergenCodes: ["6"], allergenNumbers: [6], isGlutenFree: true, dietaryTags: ["gluten-free", "contains-pork"], imageUrl: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop", isIllustrative: true, optionGroups: [{ key: "meat", label: "Maso", values: [{ label: "Vepřové", price: 309 }, { label: "Hovězí", price: 329 }, { label: "Kuřecí", price: 299 }] }] },
      { code: "R12", name: "Rice Bowl with Meat & Seasonal Vegetables", nameLocal: "Rýžová miska s masem", nameChinese: "肉饭", description: "Rice bowl topped with meat and seasonal vegetables", descriptionLocal: "Rýžová miska s masem a sezónní zeleninou", price: 249, portionGrams: 400, productionMethod: "stir-fried", allergenCodes: ["6"], allergenNumbers: [6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=400&h=400&fit=crop", isIllustrative: true, optionGroups: [{ key: "meat", label: "Maso", values: [{ label: "Vepřové", price: 249 }, { label: "Hovězí", price: 279 }, { label: "Kuřecí", price: 259 }] }] },
    ],
  },
  // ── 3. COLD DISHES / SALADS ───────────────────────────────────────────
  {
    name: "cold-dishes",
    displayName: "COLD DISHES",
    displayNameLocal: "SALÁTY A STUDENÁ JÍDLA",
    subtitle: "Saláty",
    sortOrder: 3,
    items: [
      { code: "P1", name: "Smashed Cucumber Salad", nameLocal: "Drcený okurkový salát", nameChinese: "凉拌黄瓜", description: "Smashed cucumber salad with garlic and sesame oil", descriptionLocal: "Drcený okurkový salát s česnekem a sezamovým olejem", price: 99, portionGrams: 200, productionMethod: "raw", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1606851094369-7525b5578913?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "P2", name: "Sichuan Pickled Vegetables", nameLocal: "Sichuan nakládaná zelenina", nameChinese: "四川泡菜", description: "Sichuan-style pickled vegetables", descriptionLocal: "Nakládaná zelenina stylu Sichuan", price: 89, portionGrams: 150, productionMethod: "fermented", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "P3", name: "Fulala Signature Golden Kimchi", nameLocal: "Zlaté kimchi", nameChinese: "黄金泡菜", description: "Fulala signature sweet & sour kimchi", descriptionLocal: "Sladkokyselý kimchi, specialita Fulala", price: 119, portionGrams: 120, productionMethod: "fermented", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1583224964978-2257b960c3d3?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "P4", name: "Wood Ear Mushroom Salad", nameLocal: "Salát s houbou Jidášovo ucho", nameChinese: "凉拌木耳", description: "Marinated wood ear mushrooms with sesame and chili oil", descriptionLocal: "Marinované houby Jidášovo ucho se sezamem a chilli olejem", price: 109, portionGrams: 150, productionMethod: "raw", allergenNumbers: [11], allergenCodes: ["11"], dietaryTags: ["vegan", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "P5", name: "Century Egg with Tofu", nameLocal: "Vejce století s tofu", nameChinese: "皮蛋豆腐", description: "Chilled silken tofu with century egg and soy dressing", descriptionLocal: "Chlazené hedvábné tofu s vajcem století a sójovou omáčkou", price: 129, portionGrams: 180, productionMethod: "raw", allergenCodes: ["3", "6"], allergenNumbers: [3, 6], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "P6", name: "Spicy Glass Noodle Salad", nameLocal: "Pikantní salát se skleněnými nudlemi", nameChinese: "凉皮", description: "Cold wheat starch noodles with chili oil and cucumber", descriptionLocal: "Studené nudle z pšeničného škrobu s chilli olejem a okurkou", price: 119, portionGrams: 220, productionMethod: "raw", allergenCodes: ["1"], allergenNumbers: [1], dietaryTags: ["vegan", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?w=400&h=400&fit=crop", isIllustrative: true },
    ],
  },
  // ── 4. SNACKS / SIDES ─────────────────────────────────────────────────
  {
    name: "snacks",
    displayName: "SNACKS",
    displayNameLocal: "SNACKY A PŘÍLOHY",
    subtitle: "Občerstvení",
    sortOrder: 4,
    items: [
      { code: "S1", name: "Marinated Wood Ear Mushrooms", nameLocal: "Marinované houby", nameChinese: "凉拌木耳", description: "Marinated wood ear mushrooms with sesame", descriptionLocal: "Marinované houby Jidášovo ucho se sezamem", price: 129, portionGrams: 150, productionMethod: "raw", allergenCodes: ["11"], allergenNumbers: [11], dietaryTags: ["vegan", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "S2", name: "Fried Chicken Strips", nameLocal: "Kuřecí stripsy", nameChinese: "炸鸡柳", description: "Crispy fried chicken strips", descriptionLocal: "Křupavé smažené kuřecí proužky", price: 129, size: { value: 100, unit: "g" }, portionGrams: 180, productionMethod: "deep-fried", allergenCodes: ["1"], allergenNumbers: [1], dietaryTags: ["contains-chicken"], imageUrl: "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "S3", name: "Edamame with Salt", nameLocal: "Solené edamame", nameChinese: "盐水毛豆", description: "Salted edamame soybeans", descriptionLocal: "Solené sójové boby edamame", price: 99, size: { value: 150, unit: "g" }, portionGrams: 200, productionMethod: "boiled", allergenCodes: ["6"], allergenNumbers: [6], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "S4", name: "Spring Rolls (2pcs)", nameLocal: "Jarní rolky (2 ks)", nameChinese: "春卷", description: "Crispy vegetable spring rolls", descriptionLocal: "Křupavé zeleninové jarní rolky", price: 109, size: { value: 2, unit: "ks" }, portionGrams: 160, productionMethod: "deep-fried", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1548507200-e9e0e7e0f8e8?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "S5", name: "Peanuts with Chili", nameLocal: "Arašídy s chilli", nameChinese: "辣椒花生", description: "Roasted peanuts with chili and Sichuan pepper", descriptionLocal: "Pražené arašídy s chichuan pepřem", price: 69, portionGrams: 80, productionMethod: "roasted", allergenCodes: ["5"], allergenNumbers: [5], dietaryTags: ["vegan", "contains-nuts", "gluten-free"], imageUrl: "https://images.unsplash.com/photo-1567892345678-1234567890ab?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "S6", name: "Fried Wontons (6pcs)", nameLocal: "Smažené wontony (6 ks)", nameChinese: "炸云吞", description: "Crispy fried wontons with sweet & sour sauce", descriptionLocal: "Křupavé smažené wontony se sladkokyselou omáčkou", price: 119, size: { value: 6, unit: "ks" }, portionGrams: 180, productionMethod: "deep-fried", allergenCodes: ["1", "3", "6"], allergenNumbers: [1, 3, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "S7", name: "Scallion Pancake", nameLocal: "Cibulačka", nameChinese: "葱油饼", description: "Crispy layered scallion pancake", descriptionLocal: "Křupavá vrstevnatá placka s cibulí", price: 89, portionGrams: 140, productionMethod: "stir-fried", allergenCodes: ["1"], allergenNumbers: [1], dietaryTags: ["vegan"], imageUrl: "https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?w=400&h=400&fit=crop", isIllustrative: true },
    ],
  },
  // ── 5. DESSERTS ───────────────────────────────────────────────────────
  {
    name: "desserts",
    displayName: "DESSERT",
    displayNameLocal: "DEZERT",
    subtitle: "Dezerty",
    sortOrder: 5,
    items: [
      { code: "TD1", name: "Sticky Rice Cake", nameLocal: "Lepkavý rýžový koláč", nameChinese: "爆浆红糖糍粑", description: "Sticky rice cake with brown sugar", descriptionLocal: "Lepkavý rýžový koláč s hnědým cukrem", price: 109, portionGrams: 180, productionMethod: "steamed", isSweet: true, allergenNumbers: [], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "TD2", name: "Sweet Black Sesame Tang Yuan", nameLocal: "Černé sezamové knedlíčky", nameChinese: "黑芝麻汤圆", description: "Sweet rice balls filled with black sesame", descriptionLocal: "Sladké rýžové knedlíčky plněné černým sezamem", price: 99, portionGrams: 200, productionMethod: "boiled", isSweet: true, allergenCodes: ["11"], allergenNumbers: [11], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "TD3", name: "Taro Cakes", nameLocal: "Tarové placky", nameChinese: "香芋饼", description: "Crispy taro cakes", descriptionLocal: "Křupavé tarové placky", price: 109, portionGrams: 160, productionMethod: "deep-fried", isSweet: true, allergenNumbers: [], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "TD4", name: "Sesame Balls", nameLocal: "Smažené sezamové kuličky", nameChinese: "炸芝麻球", description: "Fried sesame balls with red bean filling", descriptionLocal: "Smažené sezamové kuličky s náplní z červených fazolí", price: 109, portionGrams: 150, productionMethod: "deep-fried", isSweet: true, allergenCodes: ["1", "11"], allergenNumbers: [1, 11], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "TD5", name: "Mango Pudding", nameLocal: "Puding mango", nameChinese: "芒果布丁", description: "Silky mango pudding with coconut cream", descriptionLocal: "Hedvábný puding mango s kokosové krémem", price: 99, portionGrams: 180, productionMethod: "mixed", isSweet: true, allergenCodes: ["7"], allergenNumbers: [7], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "TD6", name: "Almond Jelly", nameLocal: "Mandlový želé", nameChinese: "杏仁豆腐", description: "Chilled almond jelly with fruit cocktail", descriptionLocal: "Chlazené mandlové želé s ovocným koktejlem", price: 89, portionGrams: 160, productionMethod: "mixed", isSweet: true, allergenCodes: ["7", "8"], allergenNumbers: [7, 8], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop", isIllustrative: true },
    ],
  },
  // ── 6. DRINKS ─────────────────────────────────────────────────────────
  {
    name: "drinks",
    displayName: "DRINKS",
    displayNameLocal: "NÁPOJE",
    subtitle: "Nápoje",
    sortOrder: 6,
    items: [
      { code: "H1", name: "Passion Fruit Lemonade", nameLocal: "Limonáda marakuja", nameChinese: "百香果", description: "House-crafted passion fruit lemonade (400ml)", descriptionLocal: "Domácí limonáda z marakují (400 ml)", price: 89, size: { value: 400, unit: "ml" }, portionGrams: 400, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "H2", name: "Yuzu Honey Lemonade", nameLocal: "Limonáda yuzu s medem", nameChinese: "蜂蜜柚子", description: "House-crafted yuzu honey lemonade (400ml)", descriptionLocal: "Domácí limonáda yuzu s medem (400 ml)", price: 89, size: { value: 400, unit: "ml" }, portionGrams: 400, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegetarian", "gluten-free"], imageUrl: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "H3", name: "Blue Cherry Lemonade", nameLocal: "Limonáda modrá třešeň", nameChinese: "蓝樱桃", description: "House-crafted blue cherry lemonade (400ml)", descriptionLocal: "Domácí limonáda — modrá třešeň (400 ml)", price: 89, size: { value: 400, unit: "ml" }, portionGrams: 400, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1534353473418-4cfa6c56fd38?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "H4", name: "Sour Plum Lemonade", nameLocal: "Limonáda kyselá švestka", nameChinese: "酸梅汤", description: "House-crafted sour plum lemonade (400ml)", descriptionLocal: "Domácí limonáda — kyselá švestka (400 ml)", price: 89, size: { value: 400, unit: "ml" }, portionGrams: 400, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1571068316344-75bc76f77890?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "H5", name: "Tropical Mango Lemonade", nameLocal: "Limonáda tropické mango", nameChinese: "芒果", description: "House-crafted tropical mango lemonade (400ml)", descriptionLocal: "Domácí limonáda — tropické mango (400 ml)", price: 89, size: { value: 400, unit: "ml" }, portionGrams: 400, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1547534620-35a292957f69?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "H6", name: "Tropical Lychee Lemonade", nameLocal: "Limonáda tropické liči", nameChinese: "荔枝", description: "House-crafted tropical lychee lemonade (400ml)", descriptionLocal: "Domácí limonáda — tropické liči (400 ml)", price: 89, size: { value: 400, unit: "ml" }, portionGrams: 400, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1534353473418-4cfa6c56fd38?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "H7", name: "Strawberry Lemonade", nameLocal: "Limonáda jahoda", nameChinese: "草莓", description: "House-crafted strawberry lemonade (400ml)", descriptionLocal: "Domácí limonáda — jahody (400 ml)", price: 89, size: { value: 400, unit: "ml" }, portionGrams: 400, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1497534446932-c925b458314e?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "H8", name: "Chinese Beer (Tsingtao)", nameLocal: "Čínské pivo (Tsingtao)", nameChinese: "青岛啤酒", description: "Tsingtao Chinese beer (330ml)", descriptionLocal: "Čínské pivo Tsingtao (330 ml)", price: 89, portionGrams: 330, productionMethod: "brewed", allergenCodes: ["1"], allergenNumbers: [1], dietaryTags: ["vegan"], imageUrl: "/images/drinks/tsingtao.webp", isIllustrative: true },
      { code: "H9", name: "Czech Beer (Pilsner Urquell)", nameLocal: "České pivo (Pilsner Urquell)", nameChinese: "皮尔森", description: "Pilsner Urquell Czech beer (500ml)", descriptionLocal: "České pivo Pilsner Urquell (500 ml)", price: 89, portionGrams: 500, productionMethod: "brewed", allergenCodes: ["1"], allergenNumbers: [1], dietaryTags: ["vegan"], imageUrl: "https://images.unsplash.com/photo-1608270586620-248524c67de9?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "A1", name: "Coca-Cola", nameLocal: "Coca-Cola", nameChinese: "可乐", description: "Coca-Cola soft drink (330ml)", descriptionLocal: "Nápoj Coca-Cola (330 ml)", price: 39, portionGrams: 330, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "A2", name: "Coca-Cola Zero", nameLocal: "Coca-Cola Zero", nameChinese: "零度可乐", description: "Coca-Cola Zero soft drink (330ml)", descriptionLocal: "Nápoj Coca-Cola Zero (330 ml)", price: 39, portionGrams: 330, productionMethod: "mixed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "A3", name: "Wanglaoji Herbal Drink", nameLocal: "Wang Lao Ji", nameChinese: "王老吉", description: "Wanglaoji herbal drink (310ml)", descriptionLocal: "Bylinný nápoj Wang Lao Ji (310 ml)", price: 89, size: { value: 310, unit: "ml" }, portionGrams: 310, productionMethod: "brewed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "/images/drinks/wanglaoji.webp", isIllustrative: true },
      { code: "A4", name: "Still Water (330ml)", nameLocal: "Voda neperlivá (330 ml)", nameChinese: "水", description: "Still water (330ml)", descriptionLocal: "Neperlivá voda (330 ml)", price: 38, size: { value: 330, unit: "ml" }, portionGrams: 330, allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "A5", name: "Still Water (1000ml)", nameLocal: "Voda neperlivá (1000 ml)", nameChinese: "水", description: "Still water (1000ml)", descriptionLocal: "Neperlivá voda (1000 ml)", price: 99, size: { value: 1000, unit: "ml" }, portionGrams: 1000, allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "A6", name: "Sparkling Water (330ml)", nameLocal: "Voda perlivá (330 ml)", nameChinese: "苏打水", description: "Sparkling water (330ml)", descriptionLocal: "Perlivá voda (330 ml)", price: 38, size: { value: 330, unit: "ml" }, portionGrams: 330, allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "A7", name: "Sparkling Water (1000ml)", nameLocal: "Voda perlivá (1000 ml)", nameChinese: "苏打水", description: "Sparkling water (1000ml)", descriptionLocal: "Perlivá voda (1000 ml)", price: 99, size: { value: 1000, unit: "ml" }, portionGrams: 1000, allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "CT1", name: "Black Tea", nameLocal: "Černý čaj", nameChinese: "红茶", description: "Chinese black tea (500ml)", descriptionLocal: "Čínský černý čaj (500 ml)", price: 79, size: { value: 500, unit: "ml" }, portionGrams: 500, productionMethod: "brewed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "CT2", name: "Green Tea", nameLocal: "Zelený čaj", nameChinese: "绿茶", description: "Chinese green tea (500ml)", descriptionLocal: "Čínský zelený čaj (500 ml)", price: 79, size: { value: 500, unit: "ml" }, portionGrams: 500, productionMethod: "brewed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1556881286-fc6915169721?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "CT3", name: "Jasmine Tea", nameLocal: "Jasmínový čaj", nameChinese: "茉莉花茶", description: "Chinese jasmine tea (500ml)", descriptionLocal: "Čínský jasmínový čaj (500 ml)", price: 79, size: { value: 500, unit: "ml" }, portionGrams: 500, productionMethod: "brewed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400&h=400&fit=crop", isIllustrative: true },
    ],
  },
  // ── 7. EXTRAS ─────────────────────────────────────────────────────────
  {
    name: "extras",
    displayName: "EXTRAS",
    displayNameLocal: "EXTRA PŘÍPLATKY",
    subtitle: "Příplatky",
    sortOrder: 7,
    items: [
      { code: "E1", name: "Boiled Egg", nameLocal: "Vařené vejce", nameChinese: "煮鸡蛋", description: "Extra boiled egg", descriptionLocal: "Extra vařené vejce", price: 29, portionGrams: 60, productionMethod: "boiled", allergenCodes: ["3"], allergenNumbers: [3], dietaryTags: ["vegetarian", "gluten-free"], imageUrl: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "E2", name: "Marinated Soft Boiled Egg", nameLocal: "Marinované vejce", nameChinese: "卤蛋", description: "Marinated soft boiled egg", descriptionLocal: "Marinované vejce naměkko", price: 39, portionGrams: 60, productionMethod: "boiled", allergenCodes: ["3", "6"], allergenNumbers: [3, 6], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "E3", name: "Extra Noodles (100g)", nameLocal: "Nudle (100 g)", nameChinese: "加面", description: "Extra portion of noodles (100g)", descriptionLocal: "Extra porce nudlí (100 g)", price: 59, size: { value: 100, unit: "g" }, portionGrams: 100, productionMethod: "boiled", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "E4", name: "Extra Pork", nameLocal: "Vepřové maso", nameChinese: "加猪肉", description: "Extra portion of pork meat (80g)", descriptionLocal: "Extra porce vepřového masa (80 g)", price: 79, portionGrams: 80, productionMethod: "braised", allergenNumbers: [], dietaryTags: ["contains-pork", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "E5", name: "Extra Beef", nameLocal: "Hovězí maso", nameChinese: "加牛肉", description: "Extra portion of beef meat (80g)", descriptionLocal: "Extra porce hovězího masa (80 g)", price: 99, portionGrams: 80, productionMethod: "braised", allergenNumbers: [], dietaryTags: ["contains-beef", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1588347818405-5ac455b3a86a?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "E6", name: "Extra Vegetables", nameLocal: "Zelenina", nameChinese: "加蔬菜", description: "Extra seasonal vegetables (60g)", descriptionLocal: "Extra sezónní zelenina (60 g)", price: 89, portionGrams: 60, productionMethod: "steamed", allergenNumbers: [], dietaryTags: ["vegan", "gluten-free", "dairy-free"], imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=400&fit=crop", isIllustrative: true },
    ],
  },
  // ── 8. FRIED RICE & WOK ───────────────────────────────────────────────
  {
    name: "fried-rice",
    displayName: "FRIED RICE & WOK",
    displayNameLocal: "SMAŽENÁ RÝŽE A WOK",
    subtitle: "Wok speciality",
    sortOrder: 8,
    items: [
      { code: "W1", name: "Yangzhou Fried Rice", nameLocal: "Smažená rýže Yangzhou", nameChinese: "扬州炒饭", description: "Wok-fried rice with char siu, shrimp and egg", descriptionLocal: "Smažená rýže wok s char siu, krevetami a vejcem", price: 249, portionGrams: 380, productionMethod: "stir-fried", allergenCodes: ["2", "3", "6"], allergenNumbers: [2, 3, 6], dietaryTags: ["contains-pork", "contains-seafood"], imageUrl: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "W2", name: "Chicken Fried Rice", nameLocal: "Smažená rýže s kuřecím", nameChinese: "鸡肉炒饭", description: "Wok-fried rice with chicken and vegetables", descriptionLocal: "Smažená rýže wok s kuřecím masem a zeleninou", price: 229, portionGrams: 370, productionMethod: "stir-fried", allergenCodes: ["3", "6"], allergenNumbers: [3, 6], dietaryTags: ["contains-chicken"], imageUrl: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "W3", name: "Vegetable Fried Rice", nameLocal: "Smažená rýže se zeleninou", nameChinese: "素炒饭", description: "Wok-fried rice with seasonal vegetables (vegetarian)", descriptionLocal: "Smažená rýže wok se sezónní zeleninou (vegetariánské)", price: 199, portionGrams: 350, productionMethod: "stir-fried", allergenCodes: ["3", "6"], allergenNumbers: [3, 6], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "W4", name: "Beef Chow Fun", nameLocal: "Hovězí široké nudle wok", nameChinese: "干炒牛河", description: "Stir-fried flat rice noodles with beef", descriptionLocal: "Smažené široké rýžové nudle s hovězím masem wok", price: 289, portionGrams: 400, productionMethod: "stir-fried", allergenCodes: ["6"], allergenNumbers: [6], dietaryTags: ["contains-beef"], imageUrl: "https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "W5", name: "Singapore Style Rice Noodles", nameLocal: "Singapurské rýžové nudle", nameChinese: "星洲炒米", description: "Curry-fried rice noodles with shrimp and char siu", descriptionLocal: "Smažené rýžové nudle s kari, krevetami a char siu", price: 269, portionGrams: 380, productionMethod: "stir-fried", allergenCodes: ["2", "6"], allergenNumbers: [2, 6], dietaryTags: ["contains-pork", "contains-seafood"], imageUrl: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop", isIllustrative: true },
    ],
  },
  // ── 9. DIM SUM CLASSICS ───────────────────────────────────────────────
  {
    name: "dim-sum",
    displayName: "DIM SUM CLASSICS",
    displayNameLocal: "KLASICKÉ DIM SUM",
    subtitle: "Dim sum",
    sortOrder: 9,
    items: [
      { code: "DS1", name: "Siu Mai (Pork & Shrimp)", nameLocal: "Siu Mai (vepřové a krevety)", nameChinese: "烧卖", description: "Open-topped pork and shrimp dumplings", descriptionLocal: "Otevřené knedlíčky s vepřovým a krevetami", price: 189, size: { value: 4, unit: "ks" }, portionGrams: 160, productionMethod: "steamed", allergenCodes: ["1", "2", "3", "6"], allergenNumbers: [1, 2, 3, 6], dietaryTags: ["contains-pork", "contains-seafood"], imageUrl: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "DS2", name: "Char Siu Bao (BBQ Pork Bun)", nameLocal: "Char Siu Bao (pečené vepřové)", nameChinese: "叉烧包", description: "Steamed BBQ pork buns", descriptionLocal: "Dušené bučty s pečeným vepřovým masem", price: 159, size: { value: 3, unit: "ks" }, portionGrams: 210, productionMethod: "steamed", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-pork"], imageUrl: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "DS3", name: "Cheung Fun (Rice Roll)", nameLocal: "Cheung Fun (rýžové nudle)", nameChinese: "肠粉", description: "Steamed rice noodle roll with shrimp", descriptionLocal: "Dušené rýžové nudlové rolety s krevetami", price: 179, portionGrams: 200, productionMethod: "steamed", allergenCodes: ["1", "2", "6"], allergenNumbers: [1, 2, 6], dietaryTags: ["contains-seafood"], imageUrl: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "DS4", name: "Lo Mai Gai (Sticky Rice Chicken)", nameLocal: "Lo Mai Gai (rýže s kuřecím)", nameChinese: "糯米鸡", description: "Lotus leaf wrapped sticky rice with chicken", descriptionLocal: "Lepkavá rýže s kuřecím masem zabalené v listu lotosu", price: 149, portionGrams: 250, productionMethod: "steamed", allergenCodes: ["6"], allergenNumbers: [6], dietaryTags: ["contains-chicken"], imageUrl: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "DS5", name: "Turnip Cake", nameLocal: "Řepový koláč", nameChinese: "萝卜糕", description: "Pan-fried radish cake with dried shrimp", descriptionLocal: "Smažený koláč z řepy se sušenými krevetami", price: 139, portionGrams: 180, productionMethod: "stir-fried", allergenCodes: ["2", "6"], allergenNumbers: [2, 6], dietaryTags: ["contains-seafood"], imageUrl: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "DS6", name: "Phoenix Claws (Chicken Feet)", nameLocal: "Kuřecí tlapky", nameChinese: "凤爪", description: "Braised chicken feet in black bean sauce", descriptionLocal: "Dušené kuřecí tlapky v omáčce z černých fazolí", price: 149, portionGrams: 200, productionMethod: "braised", allergenCodes: ["6"], allergenNumbers: [6], dietaryTags: ["contains-chicken"], imageUrl: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "DS7", name: "Beef Rice Ball (Ngau Yu)", nameLocal: "Hovězí rýžové knedlíčky", nameChinese: "牛肉丸", description: "Chewy beef rice balls, steamed", descriptionLocal: "Žvýkatelné hovězí rýžové knedlíčky, dušené", price: 159, size: { value: 4, unit: "ks" }, portionGrams: 180, productionMethod: "steamed", allergenCodes: ["1", "6"], allergenNumbers: [1, 6], dietaryTags: ["contains-beef"], imageUrl: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop", isIllustrative: true },
      { code: "DS8", name: "Egg Tart (Dan Tat)", nameLocal: "Vajíčkový tat", nameChinese: "蛋挞", description: "Flaky pastry egg custard tart", descriptionLocal: "Křupavý listový koláč s vajíčkovým krémem", price: 89, size: { value: 2, unit: "ks" }, portionGrams: 140, productionMethod: "roasted", isSweet: true, allergenCodes: ["1", "3", "7"], allergenNumbers: [1, 3, 7], dietaryTags: ["vegetarian"], imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop", isIllustrative: true },
    ],
  },
];

export const seedAll = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const result: {
      categoriesCreated: number;
      itemsCreated: number;
      itemsSkipped: number;
      errors: string[];
    } = { categoriesCreated: 0, itemsCreated: 0, itemsSkipped: 0, errors: [] };

    const existingCategories = await ctx.db.query("categories").collect();
    const existingItems = await ctx.db.query("menuItems").collect();

    for (const cat of MENU) {
      let category = existingCategories.find((c) => c.name === cat.name);
      if (!category) {
        const id = await ctx.db.insert("categories", {
          name: cat.name,
          displayName: cat.displayName,
          displayNameLocal: cat.displayNameLocal,
          subtitle: cat.subtitle,
          sortOrder: cat.sortOrder,
          isActive: true,
        });
        const created = await ctx.db.get(id);
        if (!created) {
          result.errors.push(`Failed to create category ${cat.name}`);
          continue;
        }
        category = created;
        existingCategories.push(category);
        result.categoriesCreated++;
      }

      const catItems = existingItems.filter((i) => i.categoryId === category!._id);
      let maxSort = catItems.reduce((m, i) => Math.max(m, i.sortOrder), 0);

      for (let i = 0; i < cat.items.length; i++) {
        const pi = cat.items[i];

        const exists = catItems.some(
          (e) => (pi.code && e.itemCode === pi.code) ||
                  (pi.nameChinese && e.nameChinese === pi.nameChinese) ||
                  (pi.nameLocal && e.nameLocal === pi.nameLocal)
        );
        if (exists) {
          result.itemsSkipped++;
          continue;
        }

        maxSort++;

        const optionGroups = pi.optionGroups?.map((g) => ({
          key: g.key,
          label: g.label,
          values: g.values.map((v) => `${v.label} — ${v.price} Kč`),
          required: false,
          multi: false,
        }));

        const prices = pi.optionGroups?.[0]?.values.map((v) => v.price) ?? [];
        const minPrice = prices.length > 0 ? Math.min(...prices) : pi.price;

        await ctx.db.insert("menuItems", {
          name: pi.name,
          nameLocal: pi.nameLocal,
          nameChinese: pi.nameChinese || undefined,
          description: pi.description,
          descriptionLocal: pi.descriptionLocal,
          price: minPrice,
          size: pi.size,
          quantity: pi.quantity || (pi.size ? `${pi.size.value}${pi.size.unit}` : undefined),
          portionGrams: pi.portionGrams,
          allergenCodes: pi.allergenCodes,
          allergenNumbers: pi.allergenNumbers,
          dietaryTags: pi.dietaryTags ? pi.dietaryTags as any : undefined,
          priceTiers: pi.priceTiers,
          isFeatured: pi.isFeatured ?? false,
          isSweet: pi.isSweet ?? false,
          isGlutenFree: pi.isGlutenFree ?? false,
          isAvailable: pi.isAvailable ?? true,
          servingStyle: pi.servingStyle,
          productionMethod: pi.productionMethod,
          itemCode: pi.code,
          sortOrder: maxSort,
          categoryId: category!._id,
          addedAt: now,
          lastModifiedAt: now,
          modificationCount: 0,
          ...(optionGroups ? { optionGroups } : {}),
          ...(pi.imageUrl ? { imageUrl: pi.imageUrl } : {}),
          ...(pi.isIllustrative !== undefined ? { isIllustrative: pi.isIllustrative } : {}),
        });

        result.itemsCreated++;
      }
    }

    return result;
  },
});

// Backfill portionGrams + size + dietaryTags onto existing items.
export const backfillPortionGrams = mutation({
  args: {},
  handler: async (ctx) => {
    const items = await ctx.db.query("menuItems").collect();
    let updated = 0;
    for (const it of items) {
      const match = MENU.flatMap((c) => c.items).find(
        (s) => s.code && s.code === it.itemCode
      );
      if (match && (match.portionGrams || match.size || match.dietaryTags)) {
        await ctx.db.patch(it._id, {
          ...(match.portionGrams ? { portionGrams: match.portionGrams } : {}),
          ...(match.size ? { size: match.size } : {}),
          ...(match.quantity ? { quantity: match.quantity } : {}),
          ...(match.dietaryTags ? { dietaryTags: match.dietaryTags as any } : {}),
        });
        updated++;
      }
    }
    return { scanned: items.length, updated };
  },
});

// Clear all data (for testing)
export const clearAll = mutation({
  args: {},
  handler: async (ctx) => {
    const categories = await ctx.db.query("categories").collect();
    const menuItems = await ctx.db.query("menuItems").collect();
    const archives = await ctx.db.query("menuArchive").collect();
    const snapshots = await ctx.db.query("dailySnapshots").collect();
    const syncStates = await ctx.db.query("syncState").collect();
    const settings = await ctx.db.query("siteSettings").collect();

    for (const item of menuItems) await ctx.db.delete(item._id);
    for (const category of categories) await ctx.db.delete(category._id);
    for (const archive of archives) await ctx.db.delete(archive._id);
    for (const snapshot of snapshots) await ctx.db.delete(snapshot._id);
    for (const state of syncStates) await ctx.db.delete(state._id);
    for (const setting of settings) await ctx.db.delete(setting._id);

    return { message: "All data cleared" };
  },
});
