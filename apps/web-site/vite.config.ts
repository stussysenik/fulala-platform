import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import path from 'path';
import os from 'os';

// The guest's phone opens the QR URL, so the dev server must advertise a
// phone-reachable origin — never localhost. WebRTC STUN (browser side) is
// unreliable in many sandboxes, so we compute the LAN IP here from the OS
// routing table and expose it to the client via Vite define. Falls back to
// localhost only when no non-loopback IPv4 exists (then scanning won't work,
// but the page still renders).
function lanIp(): string {
	const nets = os.networkInterfaces();
	for (const name of Object.keys(nets)) {
		for (const iface of nets[name] ?? []) {
			if (iface.family === 'IPv4' && !iface.internal) return iface.address;
		}
	}
	return 'localhost';
}

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	define: { __LAN_IP__: JSON.stringify(lanIp()) },
	server: {
		port: 5175,
		strictPort: true,
		host: true, // LAN-reachable: phone scans QR → loads this dev server
		// web-site renders menu items (admin dashboard + /admin/menu) whose
		// imageUrl is a static /images/menu/*.webp. Those files live only in
		// web-menu/static, so without this proxy the web-site origin 404s them.
		proxy: {
			'/images': 'http://localhost:5173',
		},
		fs: {
			// web-site owns no convex/ — it imports the canonical generated `api`
			// from apps/web-menu. Vite must be allowed to serve that out-of-root dir.
			allow: [path.resolve('../web-menu/convex')],
		},
	},
	build: {
		// Don't fail on warnings
		rollupOptions: {
			onwarn(warning, warn) {
				// Suppress a11y warnings
				if (warning.code === 'PLUGIN_WARNING' &&
					warning.message?.includes('a11y')) {
					return;
				}
				warn(warning);
			}
		}
	}
});
