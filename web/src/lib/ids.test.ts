import { describe, expect, it } from 'vitest';
import { parseBoard } from './board';
import { nowIds } from './ids';

describe('the ids of words that had a number', () => {
	it('are read as the one word the spelling has now', () => {
		expect(['ar:عالم:1', 'ar:عالم:2', 'ar:أم:1', 'ar:أم:2', 'fa:گرم:1', 'fa:گرم:2'].map(nowIds)).toEqual([
			'ar:عالم',
			'ar:عالم',
			'ar:أم',
			'ar:أم',
			'fa:گرم',
			'fa:گرم'
		]);
		// The id of a meaning only that word has, and an address.
		expect(nowIds('ar:عالم:2|noun|1x2y')).toBe('ar:عالم|noun|1x2y');
		expect(nowIds(`?w=${encodeURIComponent('ar:أم:2')},en%3Aor`)).toBe(`?w=${encodeURIComponent('ar:أم')},en%3Aor`);
		expect(nowIds(JSON.stringify({ circles: [{ id: 'fa:گرم:2', x: 1 }] }))).toBe('{"circles":[{"id":"fa:گرم","x":1}]}');
	});

	it('leave every other id alone', () => {
		for (const id of ['ar:عالم', 'ar:عالمي', 'en:re:', 'ar:أمل|noun|1', 'ar:عالم:12']) expect(nowIds(id)).toBe(id);
	});

	it('open in an address, both readings as one circle', () => {
		expect(parseBoard('?w=ar:عالم:1,en:world,ar:عالم:2', 'compare').map((r) => r.id)).toEqual(['ar:عالم', 'en:world']);
		expect(parseBoard('?a=ar:أم:1&b=ar:أم:2', 'compare')).toEqual([{ kind: 'w', id: 'ar:أم' }]);
		expect(parseBoard('?x=ar:عالم:2~en,ar:عالم:1~it', 'across')).toEqual([
			{ kind: 'a', id: 'ar:عالم', l: 'en' },
			{ kind: 'a', id: 'ar:عالم', l: 'it' }
		]);
		// The same word twice, put there on purpose, stays.
		expect(parseBoard('?w=en:eye,en:eye', 'canvas')).toHaveLength(2);
	});
});
