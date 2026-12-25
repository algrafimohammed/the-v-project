import { describe, expect, it } from 'vitest';
import { matchesPicked, prunePicked, groupOfKey } from './tags';
import { distanceForShare, lensArea, shareFor } from './canvas';
import { placeOutward, sourceUrl } from './cards.svelte';
import type { Sense } from './types';

const sense = (over: Partial<Sense> = {}): Sense => ({ concept: 'c1', pos: 'noun', status: 'proposed', sources: [{ type: 'dictionary', name: 'Wiktionary' }], ...over });

describe('the tag filter shows only what is picked', () => {
	it('shows everything when nothing is picked', () => {
		expect(matchesPicked(sense(), new Set())).toBe(true);
	});
	it('shows a meaning only when it has a picked tag of each group with picks', () => {
		const verb = sense({ pos: 'verb' });
		const slangNoun = sense({ tags: { usage: ['slang'] } });
		const picked = new Set(['pos:noun']);
		expect(matchesPicked(verb, picked)).toBe(false);
		expect(matchesPicked(slangNoun, picked)).toBe(true);
		// Two groups: both have to match.
		expect(matchesPicked(slangNoun, new Set(['pos:noun', 'usage:formal']))).toBe(false);
		// Two values in one group: either does.
		expect(matchesPicked(verb, new Set(['pos:noun', 'pos:verb']))).toBe(true);
	});
	it('knows the group of each tag', () => {
		expect(groupOfKey('pos:noun')).toBe('grammar');
		expect(groupOfKey('usage:slang')).toBe('usage');
		expect(groupOfKey('domain:medicine')).toBe('field');
		expect(groupOfKey('source:dictionary')).toBe('source');
	});
	it('drops a picked tag no meaning has any more', () => {
		const picked = new Set(['pos:noun', 'usage:slang']);
		const next = prunePicked(picked, { grammar: ['pos:noun'], usage: [], field: [], source: [] });
		expect([...next]).toEqual(['pos:noun']);
		// Nothing to drop: the same set, so nothing redraws.
		expect(prunePicked(next, { grammar: ['pos:noun'], usage: [], field: [], source: [] })).toBe(next);
	});
});

describe('a new word overlaps as much as it shares', () => {
	it('places circles so the shared part is the asked share of the smaller one', () => {
		for (const share of [0.12, 0.3, 0.6]) {
			const d = distanceForShare(150, 100, share);
			expect(lensArea(150, 100, d) / (Math.PI * 100 * 100)).toBeCloseTo(share, 2);
		}
	});
	it('overlaps more for more shared meanings, a sliver for none', () => {
		expect(shareFor(0, 5, 5)).toBe(0.12);
		expect(shareFor(2, 4, 8)).toBe(0.5);
		expect(shareFor(10, 4, 8)).toBe(0.75);
		expect(distanceForShare(100, 100, shareFor(0, 5, 5))).toBeGreaterThan(distanceForShare(100, 100, shareFor(3, 5, 5)));
	});
});

describe('dictionary credits link to the meaning', () => {
	it('opens Wiktionary at the language and the gloss', () => {
		const u = sourceUrl('Wiktionary', 'قط', 'ar', 'male cat')!;
		expect(u.startsWith('https://en.wiktionary.org/wiki/%D9%82%D8%B7#Arabic:~:text=')).toBe(true);
		expect(u).toContain('male%20cat');
	});
	it('leaves out a label before the gloss', () => {
		expect(sourceUrl('Wiktionary', 'tater', 'en', 'informal: potato')).toBe('https://en.wiktionary.org/wiki/tater#English:~:text=potato');
	});
	it('gives every known dictionary a link', () => {
		for (const name of ['Wiktionary', 'Italian Wiktionary', 'Wikidata', 'Princeton WordNet 3.0', 'Arabic WordNet', 'MultiWordNet'])
			expect(sourceUrl(name, 'occhio', 'it', 'eye')).toMatch(/^https?:\/\//);
	});
});

describe('a card keeps off the row of buttons', () => {
	const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height });
	const stage = rect(264, 0, 1016, 800);
	const bar = rect(873, 13, 394, 47);
	const centre = { x: 749, y: 400 };
	const covers = (p: { x: number; y: number }, w: number, h: number) =>
		p.x + 264 < bar.right && p.x + 264 + w > bar.left && p.y < bar.bottom && p.y + h > bar.top;
	it('opens on another side when the one it prefers would cover them', () => {
		// The shared meaning of two words, high enough that a card above it reaches the buttons.
		const anchor = rect(714, 371, 71, 15);
		expect(covers(placeOutward(anchor, stage, centre, 323, 357), 323, 357)).toBe(true);
		expect(covers(placeOutward(anchor, stage, centre, 323, 357, 10, bar), 323, 357)).toBe(false);
	});
	it('slides down beside a meaning at the top', () => {
		const anchor = rect(800, 80, 71, 15);
		const p = placeOutward(anchor, stage, { x: 700, y: 88 }, 323, 357, 10, bar);
		expect(p.side).toBe('right');
		expect(covers(p, 323, 357)).toBe(false);
	});
	it('stays where it was when the buttons are not in the way', () => {
		const anchor = rect(500, 600, 71, 15);
		expect(placeOutward(anchor, stage, centre, 323, 357, 10, bar)).toEqual(placeOutward(anchor, stage, centre, 323, 357));
	});
});
