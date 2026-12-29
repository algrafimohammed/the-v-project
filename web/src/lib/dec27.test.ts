import { describe, expect, it } from 'vitest';
import { bestMatch, senseOf } from './data';
import { isRootId, stepId, stepKey, stepOfId } from './etymology';
import { tidyIpa } from './myipa.svelte';
import { allHidden } from './tags';
import type { Data, Entry, Sense } from './types';

describe('finding an earlier form', () => {
	it('is by its letters alone, without marks, in any script', () => {
		expect(stepKey('*pel-')).toBe('pel');
		expect(stepKey('poliō')).toBe('polio');
		expect(stepKey('Āþum')).toBe('aþum');
		expect(stepKey('كِتَاب')).toBe('كتاب');
		expect(stepKey('*-')).toBe('');
	});

	it('gives a tree a name of its own, that reads back', () => {
		expect(stepOfId(stepId('la', 'tabula', 'en:table'))).toEqual({ l: 'la', t: 'tabula', word: 'en:table' });
		expect(stepOfId(stepId('ar', 'ك ت ب'))).toEqual({ l: 'ar', t: 'ك ت ب', word: '' });
		expect(stepOfId('en:table')).toBeNull();
		expect(stepOfId('~la')).toBeNull();
		expect(isRootId(stepId('ar', 'ك ت ب'))).toBe(true);
		expect(isRootId(stepId('la', 'tabula', 'en:table'))).toBe(false);
	});
});

describe('a pronunciation of one’s own', () => {
	it('is written the way the dictionaries write theirs', () => {
		expect(tidyIpa('  ˈteɪ.bəl ')).toBe('/ˈteɪ.bəl/');
		expect(tidyIpa('/ˈteɪ.bəl/')).toBe('/ˈteɪ.bəl/');
		expect(tidyIpa('[ˈtʰeɪ.bɫ̩]')).toBe('[ˈtʰeɪ.bɫ̩]');
		expect(tidyIpa(' // ')).toBe('');
	});
	it('loses nothing when it is saved again', () => {
		const long = tidyIpa('a'.repeat(90));
		expect(long).toHaveLength(82);
		expect(tidyIpa(long)).toBe(long);
	});
});

describe('a word with nothing left to show', () => {
	const sense = (pos: string): Sense => ({ concept: 'c1', pos, status: 'proposed', sources: [{ type: 'dictionary', name: 'Wiktionary' }] });
	it('is one whose every meaning is hidden, and never a word without meanings', () => {
		const off = new Set(['pos:noun']);
		expect(allHidden([], off)).toBe(false);
		expect(allHidden([sense('noun')], new Set())).toBe(false);
		expect(allHidden([sense('noun'), sense('verb')], off)).toBe(false);
		expect(allHidden([sense('noun'), sense('noun')], off)).toBe(true);
	});
});

describe('a meaning that only names a word', () => {
	const sense = (concept: string, names?: string): Sense => ({ concept, pos: 'adv', status: 'proposed', sources: [], ...(names ? { names } : {}) });
	const word = (id: string, senses: Sense[]) => ({ id, lang: id.slice(0, 2), lemma: id.slice(3), senses }) as unknown as Entry;
	const yes = word('en:yes', [sense('c1')]);
	const naam = word('ar:نعم', [sense('ar:نعم|adv|1', 'en:yes')]);
	const data = { byConcept: new Map([['ar:نعم|adv|1', [naam, yes]], ['c1', [yes]]]) } as unknown as Data;
	it('is a meaning of that word too, though not one of its own', () => {
		expect(senseOf(data, yes, 'c1')?.concept).toBe('c1');
		expect(senseOf(data, yes, 'ar:نعم|adv|1')?.concept).toBe('ar:نعم|adv|1');
		expect(senseOf(data, yes, 'other')).toBeUndefined();
	});
	it('gives the nearest word, unless that word is not to be shown', () => {
		expect(bestMatch(data, naam, 'en')?.id).toBe('en:yes');
		expect(bestMatch(data, naam, 'en', () => false)).toBeNull();
	});
});
