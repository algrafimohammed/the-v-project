import { expect, test } from 'vitest';
import { Recent } from './recent';

test('keeps the last ones used, and lets the others go', () => {
	const r = new Recent<number>(2);
	r.set('a', 1);
	r.set('b', 2);
	expect(r.get('a')).toBe(1);
	r.set('c', 3);
	expect(r.get('b')).toBeUndefined();
	expect(r.get('a')).toBe(1);
	expect(r.get('c')).toBe(3);
});
