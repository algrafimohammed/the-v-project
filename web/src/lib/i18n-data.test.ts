import { describe, expect, it } from 'vitest';
import { mbIn } from './i18n-data';

describe('download sizes', () => {
	it('show one decimal under 10 MB', () => {
		const mb = mbIn('en');
		expect([100_000, 2_400_000, 3_000_000, 9_940_000, 12_400_000].map(mb)).toEqual(['0.1', '2.4', '3', '9.9', '12']);
	});
});
