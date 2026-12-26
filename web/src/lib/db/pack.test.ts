import { describe, expect, it } from 'vitest';
import { readAs } from '../data';
import { bucketOf, expandConcept, expandEntry, fnv1a, glossOf, lemmaOf, stubEntry, unlinkedId, type PackedEntry } from './pack';

describe('pack', () => {
	it('hashes like the pipeline', () => {
		// The same values are checked in pipeline/tests/test_publish.py.
		expect(fnv1a('')).toBe(2166136261);
		expect(fnv1a('a')).toBe(3826002220);
		expect(fnv1a('عين')).toBe(278585442);
		expect(unlinkedId('ar:عين', 'noun', 'spring (of water)')).toBe('ar:عين|noun|2flkk5');
		expect(bucketOf('a', 16)).toBe(3826002220 % 16);
	});

	it('reads a packed entry', () => {
		const p: PackedEntry = {
			p: 'noun',
			v: 'عَيْن',
			f: ['عيون'],
			x: 1,
			s: [
				['eye_organ', 0, 'pa', 0.9, { src: [{ type: 'ai', name: 'Claude', date: '2026-12-17' }], t: { usage: ['everyday'] } }],
				['wk_1', 'verb', 'pd', 0.8, { n: ['Princeton WordNet 3.0'] }],
				['wk_2', 0, 'aa', 0.75],
				['', 0, 'pdu', 0, { g: 'spring (of water)' }]
			]
		};
		const { entry, own } = expandEntry('ar:عين', p);
		expect(entry.lemma).toBe('عين');
		expect(entry.vocalized).toBe('عَيْن');
		expect(entry.ex).toBe(true);
		expect(entry.senses.map((s) => s.concept)).toEqual(['eye_organ', 'wk_1', 'wk_2', 'ar:عين|noun|2flkk5']);
		expect(entry.senses[0].sources[0].name).toBe('Claude');
		expect(entry.senses[0].tags).toEqual({ usage: ['everyday'] });
		expect(entry.senses[1]).toMatchObject({ pos: 'verb', status: 'proposed', sources: [{ type: 'dictionary', name: 'Princeton WordNet 3.0' }] });
		expect(entry.senses[2]).toMatchObject({ status: 'approved', sources: [{ type: 'ai' }] });
		expect(entry.senses[3].unlinked).toBe(true);
		expect(own['ar:عين|noun|2flkk5'].gloss.en).toBe('spring (of water)');
	});

	it('reads ids and stubs, a word with the vowels it has in that meaning', () => {
		expect(lemmaOf('ar:عالم')).toBe('عالم');
		expect(lemmaOf('en:re:')).toBe('re:');
		const s = stubEntry(['ar:ملك', 'مَلِك', 'noun', 'd', 'مَلَك'], 'wk_x');
		expect(s).toMatchObject({ lemma: 'ملك', vocalized: 'مَلِك', partial: true });
		expect(s.senses[0]).toMatchObject({ concept: 'wk_x', status: 'proposed', vocalized: 'مَلَك' });
		expect(readAs(s, s.senses[0])).toBe('مَلَك');
		expect(readAs(s, { ...s.senses[0], vocalized: undefined })).toBe('مَلِك');
		// A link the author proposed is not one an AI did.
		expect(stubEntry(['en:eye', 0, 'noun', 'c'], 'c1').senses[0].sources).toEqual([{ type: 'author' }]);
		expect(stubEntry(['en:eye', 0, 'noun', 'p'], 'c1').senses[0].sources).toEqual([{ type: 'ai' }]);
	});

	it('falls back to another language for a gloss', () => {
		const c = expandConcept(['organ', 'An organ through which animals see.']);
		expect(c.def).toBe('An organ through which animals see.');
		expect(glossOf(c, 'ar')).toEqual({ text: 'organ', lang: 'en' });
		expect(glossOf(c, 'en')).toEqual({ text: 'organ' });
		expect(glossOf(expandConcept([{ ar: 'عين', en: 'eye' }, 0, 1]), 'ar')).toEqual({ text: 'عين' });
		expect(expandConcept([{ en: 'hello' }, 0, 1]).kind).toBe('use');
	});
	it('says what a root came from when no dictionary gives it', () => {
		const by = (ob?: string) => expandEntry('ar:x', { p: 'noun', o: 'ك ت ب', ob, s: [] }).entry.rootBy;
		expect([by(), by('analyzer'), by('ai')]).toEqual([undefined, 'analyzer', 'ai']);
	});
	it('keeps machine translations apart and marks them', () => {
		const c = expandConcept([{ en: 'to plunder', 'ar~': 'ينهب' }]);
		expect(c.gloss).toEqual({ en: 'to plunder' });
		expect(c.mt).toEqual({ ar: 'ينهب' });
		expect(glossOf(c, 'ar')).toEqual({ text: 'ينهب', marks: ['mt'], original: { text: 'to plunder', lang: 'en' } });
		expect(glossOf(c, 'ar', { original: true })).toEqual({ text: 'to plunder', lang: 'en' });
		expect(glossOf(c, 'it')).toEqual({ text: 'to plunder', lang: 'en' });
		// A dictionary's own gloss in the reader's language always wins.
		expect(glossOf(expandConcept([{ en: 'cat', ar: 'قط', 'ar~': 'هرة' }]), 'ar')).toEqual({ text: 'قط' });
	});
});
