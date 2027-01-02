import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { tabIcon } from './logo.ts';

test('the tab icon in static/ is the one drawn here (npm run icons)', () => {
	expect(readFileSync(new URL('../../static/favicon.svg', import.meta.url), 'utf8')).toBe(tabIcon());
});
