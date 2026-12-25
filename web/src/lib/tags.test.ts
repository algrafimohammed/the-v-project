import { describe, expect, it } from 'vitest';
import { allKeys, grammarValue, groupKeys, keysInUse, lacksPicked, matchesPicked, readable, sourceValue, TAG_GROUPS, TAG_ROWS, usageValues } from './tags';
import type { Data, Sense } from './types';

const sense = (over: Partial<Sense> = {}): Sense => ({ concept: 'c1', pos: 'noun', status: 'proposed', sources: [{ type: 'dictionary', name: 'Wiktionary' }], ...over });

describe('readable', () => {
	it('turns a raw tag value into words', () => {
		expect(readable('ai_unreviewed')).toBe('AI unreviewed');
		expect(readable('workspace_talk')).toBe('Workspace talk');
		expect(readable('everyday')).toBe('Everyday');
	});
});

describe('the four tag groups', () => {
	it('shows grammar and use on top, field and source below', () => {
		expect(TAG_ROWS).toEqual([
			['grammar', 'usage'],
			['field', 'source']
		]);
		expect(TAG_ROWS.flat()).toEqual(TAG_GROUPS);
	});

	it('gives every meaning exactly one grammar value, from its part of speech', () => {
		expect(grammarValue('noun')).toBe('noun');
		expect(grammarValue('adjective')).toBe('adj');
		expect(grammarValue('Adverb')).toBe('adv');
		expect(grammarValue('interjection')).toBe('intj');
		expect(grammarValue('preposition')).toBe('prep');
		expect(grammarValue('prep_phrase')).toBe('prep_phrase');
		expect(grammarValue('punct')).toBe('other');
		expect(grammarValue('')).toBe('other');
		expect(groupKeys(sense({ pos: 'verb' })).grammar).toEqual(['pos:verb']);
	});

	it('gives every meaning at least one use: everyday when none is marked', () => {
		expect(usageValues(sense())).toEqual(['everyday']);
		expect(usageValues(sense({ tags: { usage: [] } }))).toEqual(['everyday']);
		expect(usageValues(sense({ tags: { usage: ['old', 'literary'] } }))).toEqual(['old', 'literary']);
	});

	it('allows no field, one or several', () => {
		expect(groupKeys(sense()).field).toEqual([]);
		expect(groupKeys(sense({ tags: { domain: ['law'], function: ['greeting'] } })).field).toEqual(['domain:law', 'function:greeting']);
	});

	it('shows one source, the most credible: dictionary, then a person, then AI', () => {
		const both = sense({ sources: [{ type: 'ai', name: 'Claude' }, { type: 'dictionary', name: 'Wiktionary' }] });
		expect(sourceValue(both)).toBe('dictionary');
		expect(groupKeys(both).source).toEqual(['source:dictionary']);
		expect(sourceValue(sense({ sources: [{ type: 'ai' }, { type: 'human' }] }))).toBe('user');
		expect(sourceValue(sense({ sources: [{ type: 'ai' }], status: 'approved' }))).toBe('ai_reviewed');
		expect(sourceValue(sense({ sources: [{ type: 'ai' }] }))).toBe('ai_unreviewed');
		expect(sourceValue(sense({ sources: [] }))).toBe('dictionary');
		// A meaning no other word shares yet is still from its dictionary; that isn't a second source.
		expect(groupKeys(sense({ unlinked: true })).source).toEqual(['source:dictionary']);
	});

	it('lists grammar values in the filter in the order the data gives them', () => {
		const data = {
			tags: {
				pos: { label: { en: 'Grammar' }, values: { noun: { en: 'noun' }, verb: { en: 'verb' }, other: { en: 'other' } } },
				usage: { label: { en: 'Use' }, values: { everyday: { en: 'everyday' } } },
				source: { label: { en: 'Source' }, values: { dictionary: { en: 'Dictionary' } } }
			}
		} as unknown as Data;
		const keys = keysInUse(data, [sense({ pos: 'verb' }), sense({ pos: 'noun' })]);
		expect(keys.grammar).toEqual(['pos:noun', 'pos:verb']);
		expect(keys.usage).toEqual(['usage:everyday']);
		expect(allKeys(sense())).toEqual(['pos:noun', 'usage:everyday', 'source:dictionary']);
	});
});

describe('the filter, showing only or hiding the picked tags', () => {
	it('shows only meanings with a picked tag, or hides them', () => {
		const noun = sense();
		const verb = sense({ pos: 'verb' });
		const picked = new Set(allKeys(verb).filter((k) => k.endsWith(':verb')));
		expect(picked.size).toBe(1);
		expect(matchesPicked(verb, picked)).toBe(true);
		expect(matchesPicked(noun, picked)).toBe(false);
		expect(lacksPicked(verb, picked)).toBe(false);
		expect(lacksPicked(noun, picked)).toBe(true);
		expect(lacksPicked(noun, new Set())).toBe(true);
	});
});
