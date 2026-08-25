// The marketing site is a content surface — every page is prerendered as
// static HTML at build time. No server runtime, no SSR shell: the browser
// receives rendered markup and hydrates interactivity on top. This is what
// makes first paint instant and SEO real for a restaurant the world finds
// through search, not through a QR code.
//
// Interactive surfaces (admin, ordering, the live board) live in web-menu and
// stay CSR — they are not prerendered.
export const prerender = true;
