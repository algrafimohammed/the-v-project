import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Gloss from './components/Gloss.svelte';

const html = (props: { text: string; locale: string; lang?: string }) => render(Gloss, { props }).body.replace(/<!--.*?-->/g, '');

describe('a gloss for screen readers', () => {
	it('marks Arabic letters inside an English gloss on every page', () => {
		for (const locale of ['ar', 'fa', 'it']) expect(html({ text: 'spelling of ابن', locale, lang: 'en' })).toBe('<bdi lang="en">spelling of <span lang="ar">ابن</span></bdi>');
		expect(html({ text: 'spelling of ابن', locale: 'en' })).toBe('spelling of <span lang="ar">ابن</span>');
	});
	it('leaves an Arabic or Persian gloss whole', () => {
		expect(html({ text: 'عضو البصر', locale: 'ar' })).toBe('عضو البصر');
		expect(html({ text: 'اندام بینایی', locale: 'en', lang: 'fa' })).toBe('<bdi lang="fa">اندام بینایی</bdi>');
	});
});
