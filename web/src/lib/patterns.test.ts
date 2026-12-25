import { describe, expect, it } from 'vitest';
import { fillPattern, formRank, patternNote, possiblePatterns } from './patterns';

describe('Arabic patterns', () => {
	it('has a note for a pattern, told apart from a near one by its shadda', () => {
		expect(patternNote('فاعِلَة', 'noun', 'en')).toMatch(/Feminine active participle/);
		expect(patternNote('فَعَّل', 'verb', 'en')).toMatch(/Form II/);
		expect(patternNote('فَعَل', 'verb', 'en')).toMatch(/Form I:/);
	});
	it('puts a root into a pattern', () => {
		expect(fillPattern('فاعِل', ['ك', 'ت', 'ب'])).toBe('كاتِب');
		expect(fillPattern('فَعْلَلَ', ['د', 'ح', 'ر', 'ج'])).toBe('دَحْرَجَ');
	});
	it('lists possible patterns no word shows yet, and none for a weak root', () => {
		const p = possiblePatterns('ن ط ح', ['فعل', 'فاعل']);
		expect(p.some((x) => x.word === 'مَنْطُوح')).toBe(true);
		expect(p.some((x) => x.pat === 'فاعِل')).toBe(false);
		expect(possiblePatterns('ق و ل', [])).toEqual([]);
	});
	it('orders verb forms I to X', () => {
		expect(formRank('فَعَل')).toBeLessThan(formRank('ٱِسْتَفْعَل'));
	});
});
