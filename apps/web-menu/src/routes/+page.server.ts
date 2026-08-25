import { api } from '../../convex/_generated/api';
import { ConvexHttpClient } from 'convex/browser';
import { PUBLIC_CONVEX_URL } from '$env/static/public';

// Prerender the menu as static HTML at build time. We fetch the real menu
// from Convex during the build so the static HTML contains actual items —
// instant first paint, real SEO, no "wait for JS to see the menu". The
// browser hydrates this with a live subscription afterwards.
export const prerender = true;

export async function load() {
  const client = new ConvexHttpClient(PUBLIC_CONVEX_URL);

  const [menu, schedule, pageSettings] = await Promise.all([
    client.query(api.menu.getFullMenu),
    client.query(api.settings.getMenuSchedule, {}),
    client.query(api.settings.getPageSettings),
  ]);

  return {
    menu,
    schedule,
    pageSettings: pageSettings?.['home'] ?? {},
  };
}
