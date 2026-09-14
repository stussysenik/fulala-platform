import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";

const CODE_MAP: Record<string, string> = {
  D1: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop",
  D2: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&h=400&fit=crop",
  D3: "https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?w=400&h=400&fit=crop",
  D4: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=400&h=400&fit=crop",
  D5: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=400&h=400&fit=crop",
  D6: "https://images.unsplash.com/photo-1547928576-b822bc410bdf?w=400&h=400&fit=crop",
  D7: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop",
  D8: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&h=400&fit=crop",
  D9: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
  D10: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop",
  Nu1: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop",
  Nu2: "https://images.unsplash.com/photo-1555126634-323283e090fa?w=400&h=400&fit=crop",
  Nu3: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop",
  Nu4: "https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?w=400&h=400&fit=crop",
  Nu5: "https://images.unsplash.com/photo-1609501676725-7186f017a4b7?w=400&h=400&fit=crop",
  Nu6: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=400&fit=crop",
  Nu7: "https://images.unsplash.com/photo-1557872943-16a5ac26437e?w=400&h=400&fit=crop",
  Nu8: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop",
  Nu10: "https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?w=400&h=400&fit=crop",
  Nu11: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop",
  Nu13: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop",
  R9: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=400&h=400&fit=crop",
  R12: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=400&h=400&fit=crop",
  P1: "https://images.unsplash.com/photo-1606851094369-7525b5578913?w=400&h=400&fit=crop",
  P2: "https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?w=400&h=400&fit=crop",
  P3: "https://images.unsplash.com/photo-1583224964978-2257b960c3d3?w=400&h=400&fit=crop",
  S1: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop",
  S2: "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=400&h=400&fit=crop",
  S3: "https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?w=400&h=400&fit=crop",
  TD1: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
  TD2: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop",
  TD3: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400&h=400&fit=crop",
  TD4: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
  H1: "https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=400&h=400&fit=crop",
  H2: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&h=400&fit=crop",
  H3: "https://images.unsplash.com/photo-1534353473418-4cfa6c56fd38?w=400&h=400&fit=crop",
  H4: "https://images.unsplash.com/photo-1571068316344-75bc76f77890?w=400&h=400&fit=crop",
  H5: "https://images.unsplash.com/photo-1547534620-35a292957f69?w=400&h=400&fit=crop",
  H6: "https://images.unsplash.com/photo-1534353473418-4cfa6c56fd38?w=400&h=400&fit=crop",
  H7: "https://images.unsplash.com/photo-1497534446932-c925b458314e?w=400&h=400&fit=crop",
  H8: "/images/drinks/tsingtao.webp",
  H9: "https://images.unsplash.com/photo-1608270586620-248524c67de9?w=400&h=400&fit=crop",
  A1: "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=400&h=400&fit=crop",
  A2: "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=400&h=400&fit=crop",
  A3: "/images/drinks/wanglaoji.webp",
  A4: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=400&fit=crop",
  A5: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=400&fit=crop",
  A6: "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=400&h=400&fit=crop",
  A7: "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=400&h=400&fit=crop",
  CT1: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=400&h=400&fit=crop",
  CT2: "https://images.unsplash.com/photo-1556881286-fc6915169721?w=400&h=400&fit=crop",
  CT3: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400&h=400&fit=crop",
  E1: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=400&h=400&fit=crop",
  E2: "https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=400&h=400&fit=crop",
  E3: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop",
  E4: "https://images.unsplash.com/photo-1544025162-d76694265947?w=400&h=400&fit=crop",
  E5: "https://images.unsplash.com/photo-1588347818405-5ac455b3a86a?w=400&h=400&fit=crop",
  E6: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=400&fit=crop",
};

const NAME_PATTERNS: Array<[RegExp, string]> = [
  [/har gow|shrimp.*dumpling|Har Gow s krevetami/i, CODE_MAP["D1"]],
  [/pork.*cabbage.*dumpling|Dušené knedlíčky se zelím/i, CODE_MAP["D2"]],
  [/beef.*onion.*dumpling|hovězí.*cibulí/i, CODE_MAP["D3"]],
  [/chicken.*dumpling|kuřecí.*knedlíčky/i, CODE_MAP["D4"]],
  [/sauerkraut|českým zelím/i, CODE_MAP["D5"]],
  [/zucchini.*dumpling|cuketou/i, CODE_MAP["D6"]],
  [/vegan.*dumpling|veganské/i, CODE_MAP["D7"]],
  [/xiaolongbao|soup dumpling|Šťavnaté vepřové/i, CODE_MAP["D8"]],
  [/red bean bun|fazolovou pastou|red bean paste/i, CODE_MAP["D9"]],
  [/wonton|wontony/i, CODE_MAP["D10"]],
  [/noodles with beef|beef.*brisket|nudle s dušeným hovězím/i, CODE_MAP["Nu2"]],
  [/minced pork.*noodles|nudle s mletým vepřovým/i, CODE_MAP["Nu1"]],
  [/chicken.*noodles|kuřecí nudle|kuřecí.*nudle/i, CODE_MAP["Nu3"]],
  [/chongqing|wangza|Čchongčchingu/i, CODE_MAP["Nu4"]],
  [/eggplant.*noodles|lilkem|lilkové/i, CODE_MAP["Nu5"]],
  [/tofu.*noodles|tofu pufy/i, CODE_MAP["Nu6"]],
  [/tomato.*egg.*noodles|rajčaty a vejci/i, CODE_MAP["Nu7"]],
  [/chao shou|Čchuan|wontons in broth/i, CODE_MAP["Nu8"]],
  [/rice noodles.*meat|米线|bezlepkové.*nudle/i, CODE_MAP["Nu11"]],
  [/dry tossed|suché míchané/i, CODE_MAP["Nu10"]],
  [/seafood.*noodles|mořskými plody/i, CODE_MAP["Nu13"]],
  [/braised pork rice|tchwanské vepřové/i, CODE_MAP["R9"]],
  [/rice bowl with meat|rýžová miska/i, CODE_MAP["R12"]],
  [/smashed cucumber|okurkový salát/i, CODE_MAP["P1"]],
  [/pickled vegetables|nakládaná zelenina/i, CODE_MAP["P2"]],
  [/kimchi|zlaté kimchi/i, CODE_MAP["P3"]],
  [/wood ear|木耳|houby Jidášovo/i, CODE_MAP["S1"]],
  [/chicken strips|kuřecí stripsy/i, CODE_MAP["S2"]],
  [/edamame|毛豆|sójové boby/i, CODE_MAP["S3"]],
  [/sticky rice cake|rýžový koláč/i, CODE_MAP["TD1"]],
  [/sesame.*tang yuan|sezamové knedlíčky/i, CODE_MAP["TD2"]],
  [/taro cake|tarové placky/i, CODE_MAP["TD3"]],
  [/sesame balls|smažené sezamové/i, CODE_MAP["TD4"]],
  [/passion fruit|marakuja/i, CODE_MAP["H1"]],
  [/yuzu|yuzu med/i, CODE_MAP["H2"]],
  [/blue cherry|modrá třešeň/i, CODE_MAP["H3"]],
  [/sour plum|kyselá švestka/i, CODE_MAP["H4"]],
  [/mango|tropické mango/i, CODE_MAP["H5"]],
  [/lychee|liči/i, CODE_MAP["H6"]],
  [/strawberry|jahoda/i, CODE_MAP["H7"]],
  [/tsingtao|青岛/i, CODE_MAP["H8"]],
  [/pilsner|plzeň|České pivo/i, CODE_MAP["H9"]],
  [/coca.cola/i, CODE_MAP["A1"]],
  [/wanglaoji|王老吉|herbal drink/i, CODE_MAP["A3"]],
  [/still water|voda neperlivá/i, CODE_MAP["A4"]],
  [/sparkling water|perlivá voda/i, CODE_MAP["A6"]],
  [/black tea|černý čaj/i, CODE_MAP["CT1"]],
  [/green tea|zelený čaj/i, CODE_MAP["CT2"]],
  [/jasmine|jasmínový/i, CODE_MAP["CT3"]],
  [/boiled egg|vařené vejce/i, CODE_MAP["E1"]],
  [/marinated.*egg|marinované vejce/i, CODE_MAP["E2"]],
  [/extra noodles|nudle.*100/i, CODE_MAP["E3"]],
  [/extra pork|vepřové maso/i, CODE_MAP["E4"]],
  [/extra beef|hovězí maso/i, CODE_MAP["E5"]],
  [/vegetables.*topping|zelenina.*příloha/i, CODE_MAP["E6"]],
  [/egg|vejce|na měkko|over.easy/i, CODE_MAP["E1"]],
  [/chicken|kuřecí/i, CODE_MAP["S2"]],
  [/pork|vepřové/i, CODE_MAP["E4"]],
  [/beef|hovězí/i, CODE_MAP["E5"]],
  [/taiwanese rice|tchajwanské.*rýží/i, CODE_MAP["R9"]],
  [/water|voda/i, CODE_MAP["A4"]],
];

function findImageUrl(item: { itemCode?: string; name: string; nameLocal?: string }): string | undefined {
  if (item.itemCode && CODE_MAP[item.itemCode]) {
    return CODE_MAP[item.itemCode];
  }
  const searchText = `${item.name} ${item.nameLocal ?? ""}`;
  for (const [pattern, url] of NAME_PATTERNS) {
    if (pattern.test(searchText)) {
      return url;
    }
  }
  return undefined;
}

export const backfillItemImages = internalMutation({
  args: { check: v.optional(v.boolean()) },
  handler: async (ctx, { check }) => {
    const items = await ctx.db.query("menuItems").collect();
    let patched = 0;
    let skipped = 0;

    for (const item of items) {
      if (item.imageUrl) {
        skipped++;
        continue;
      }
      const url = findImageUrl(item);
      if (!url) {
        skipped++;
        continue;
      }
      if (check) {
        patched++;
        continue;
      }
      await ctx.db.patch(item._id, {
        imageUrl: url,
        isIllustrative: true,
      });
      patched++;
    }

    return { total: items.length, patched, skipped };
  },
});

export const getItemImageStatus = query({
  args: {},
  handler: async (ctx) => {
    const items = await ctx.db.query("menuItems").collect();
    const withImage = items.filter((i) => i.imageUrl).length;
    return { total: items.length, withImage, without: items.length - withImage };
  },
});

const GENERIC_FOOD = "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=400&fit=crop";

export const patchRemainingImages = internalMutation({
  args: { check: v.optional(v.boolean()) },
  handler: async (ctx, { check }) => {
    const items = await ctx.db.query("menuItems").collect();
    const noImage = items.filter((i) => !i.imageUrl);
    if (!check) {
      for (const item of noImage) {
        await ctx.db.patch(item._id, { imageUrl: GENERIC_FOOD, isIllustrative: true });
      }
    }
    return { patched: noImage.length, ids: noImage.map((i) => i._id) };
  },
});
// force recompile Thu Sep 10 02:07:59 AM CEST 2026
// recompile Thu Sep 10 02:08:25 AM CEST 2026
