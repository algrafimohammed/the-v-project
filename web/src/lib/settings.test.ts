import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { settings, type QuickOption } from './settings.svelte';
import { cardSize } from './cards.svelte';

const kept = new Map<string, string>();
beforeEach(() => {
	kept.clear();
	vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
	settings.quick = [];
});
afterEach(() => vi.unstubAllGlobals());

describe('the controls on the canvas', () => {
	it('take the order the person puts them in, and keep it', () => {
		for (const o of ['ipaUnder', 'hideOld', 'bubbles'] as QuickOption[]) settings.setQuick(o, true);
		settings.moveQuick('bubbles', 0);
		expect(settings.quick).toEqual(['bubbles', 'ipaUnder', 'hideOld']);
		settings.moveQuick('bubbles', 9);
		expect(settings.quick).toEqual(['ipaUnder', 'hideOld', 'bubbles']);
		expect(JSON.parse(kept.get('advanced-settings')!).quick).toEqual(['ipaUnder', 'hideOld', 'bubbles']);
	});
	it('come off one by one, and moving one that isn’t there does nothing', () => {
		settings.setQuick('ipaUnder', true);
		settings.moveQuick('hideOld', 0);
		expect(settings.quick).toEqual(['ipaUnder']);
		settings.setQuick('ipaUnder', false);
		expect(settings.quick).toEqual([]);
	});
});

describe('the size of a card', () => {
	it('is kept for its own kind only', () => {
		cardSize.set('word', 400, 500);
		cardSize.keep();
		expect(cardSize.of.meaning).toBeUndefined();
		expect(JSON.parse(kept.get('card-size')!)).toEqual({ word: { w: 400, h: 500 } });
	});
});
