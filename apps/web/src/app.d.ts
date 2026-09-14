/// <reference types="@sveltejs/kit" />

declare namespace App {
	interface ReadonlyState {
		surface: 'guest' | 'public';
	}

	interface PageData {
		surface: 'guest' | 'public';
	}

	// interface Platform {}
	// interface Locals {}
	// interface Error {}
}

declare module '$env/static/public' {
	export const PUBLIC_CONVEX_URL: string;
}
