/**
 * webOS signage helpers for the `/tv-*` portrait displays.
 *
 * These run on vertically-mounted webOS (LG) TVs as a HOSTED web app (the TV
 * points its browser at the prod/tunnel URL — there's no `.ipk` yet). That
 * constraint decides the approach:
 *
 * - Keeping the panel awake uses the standard **Screen Wake Lock API**, which
 *   modern webOS's Chromium honors over HTTPS. It needs no native bridge and is
 *   verifiable in any desktop browser.
 * - The webOS-native route (Luna/LS2 `com.webos.service.tvpower`) is deliberately
 *   NOT used here: Luna calls require a *packaged* app declaring
 *   `requiredPermissions` in `appinfo.json`. A hosted page can't obtain them, so
 *   shipping LS2 code now would be dead weight. When/if we package an `.ipk`
 *   (webOS Studio), add the LS2 screensaver-off call at the marker in `keepAwake`.
 */

import { browser } from '$app/environment';

// Minimal Wake Lock typings — present in recent lib.dom, declared here so the
// build never depends on the host TS lib version.
interface WakeLockSentinelLike {
	released: boolean;
	release(): Promise<void>;
	addEventListener(type: 'release', listener: () => void): void;
}
interface WakeLockLike {
	request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

/** True when running on a webOS TV (Luna bridge present or UA match). */
export function isWebOS(): boolean {
	if (!browser) return false;
	return (
		'webOSSystem' in window ||
		'PalmSystem' in window ||
		/web0s|webos/i.test(navigator.userAgent)
	);
}

/**
 * Prevent the screen from dimming/blanking for unattended signage — no remote
 * ever wakes it. Acquires a screen wake lock and re-acquires it whenever the
 * page becomes visible again (the lock is auto-released on tab-hide). Fully
 * best-effort: if the API is missing or denied, the display still works (it may
 * dim per the TV's own timeout). Returns a cleanup function.
 */
export function keepAwake(): () => void {
	if (!browser) return () => {};

	const wakeLock = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
	let sentinel: WakeLockSentinelLike | null = null;
	let stopped = false;

	const acquire = async () => {
		if (!wakeLock || stopped || document.visibilityState !== 'visible' || sentinel) return;
		try {
			sentinel = await wakeLock.request('screen');
			sentinel.addEventListener('release', () => {
				sentinel = null;
			});
		} catch {
			// Unsupported / denied / not a secure context — degrade silently.
		}
		// PACKAGED-APP MARKER: once an .ipk exists, also fire the Luna
		// screensaver-off call here for older webOS that ignores the wake lock.
	};

	const onVisibility = () => {
		if (document.visibilityState === 'visible') void acquire();
	};

	void acquire();
	document.addEventListener('visibilitychange', onVisibility);

	return () => {
		stopped = true;
		document.removeEventListener('visibilitychange', onVisibility);
		void sentinel?.release().catch(() => {});
		sentinel = null;
	};
}
