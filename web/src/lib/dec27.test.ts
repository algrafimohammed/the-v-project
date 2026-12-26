import { describe, expect, it } from 'vitest';
import { isRootId, stepId, stepKey, stepOfId } from './etymology';
import { tidyIpa } from './myipa.svelte';
import { allHidden } from './tags';
import type { Sense } from './types';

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
