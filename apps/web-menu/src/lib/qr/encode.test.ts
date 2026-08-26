import { describe, it, expect } from 'vitest';
import { tokenToUrl, tokenForPrint } from './encode';

describe('tokenToUrl', () => {
	it('builds a well-formed /t/[token] URL from an injected base', () => {
		const url = tokenToUrl('abc123_-', 'https://menu.fulala.cz');
		expect(url).toBe('https://menu.fulala.cz/t/abc123_-');
	});

	it('strips trailing slashes from the base', () => {
		expect(tokenToUrl('tok', 'https://x.cz/')).toBe('https://x.cz/t/tok');
	});

	it('changes when the token changes', () => {
		const base = 'https://menu.fulala.cz';
		expect(tokenToUrl('aaa', base)).not.toBe(tokenToUrl('bbb', base));
	});

	it('produces a different host for a different base — no hardcoded origin', () => {
		const a = tokenToUrl('tok', 'https://localhost:5173');
		const b = tokenToUrl('tok', 'https://menu.fulala.cz');
		expect(a).not.toBe(b);
		expect(a).toContain('localhost');
		expect(b).toContain('fulala.cz');
	});

	it('URL-encodes the token', () => {
		expect(tokenToUrl('a/b c', 'https://x.cz')).toBe('https://x.cz/t/a%2Fb%20c');
	});
});

describe('tokenForPrint', () => {
	it('returns the url, label, and venue together', () => {
		const p = tokenForPrint('tok', '7', '2. patro', 'https://menu.fulala.cz');
		expect(p).toEqual({
			url: 'https://menu.fulala.cz/t/tok',
			label: '7',
			venue: '2. patro'
		});
	});
});
