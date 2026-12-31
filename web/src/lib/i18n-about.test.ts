import { expect, test } from 'vitest';
import { LOCALES, num } from './i18n';
import { aboutSections, linkCount } from './i18n-about';

const counts = { concepts: 4000, shared_concepts: 3100, entries: 5000, links: 9000, links_by_status: { proposed: 2100, unlinked: 6600, approved: 300 } };

test('a meaning only one word has is not a link', () => {
	expect(linkCount(counts)).toBe(2400);
	expect(linkCount({ ...counts, links_by_status: { unlinked: 6600 } })).toBe(0);
});

test.each([...LOCALES])('About gives the numbers of real links and of meanings two languages share, in %s', (locale) => {
	const text = aboutSections(locale, counts)[0].body.join(' ');
	expect(text).toContain(num(locale, 2400));
	expect(text).not.toContain(num(locale, 9000));
	expect(text).toContain(num(locale, 3100));
	expect(text).not.toContain(num(locale, 4000));
});
