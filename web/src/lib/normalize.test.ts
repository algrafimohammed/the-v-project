import { describe, expect, it } from 'vitest';
import cases from '../../../shared/normalization_cases.json';
import { compactKey, searchKey } from './normalize';

describe('searchKey matches the Python pipeline', () => {
	for (const c of cases.cases) {
		it(c.why, () => expect(searchKey(c.input)).toBe(c.key));
	}
});

it('compactKey ignores spaces and half-spaces', () => {
	expect(compactKey('بازی کردن')).toBe(compactKey('بازی\u200cکردن'));
	expect(compactKey('بازی کردن')).toBe(compactKey('بازیکردن'));
});
