import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { settings, type QuickOption } from './settings.svelte';
import { cardSize, cardZoom } from './cards.svelte';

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

describe('the settings of a saved item', () => {
	const own = () => JSON.parse(kept.get('advanced-settings') ?? '{}');
	const start = () => {
		settings.set('ipaUnder', false);
		settings.set('hideOld', true);
	};
	it('lie over the person’s own until it closes', () => {
		start();
		const turn = settings.openItem('settings:saved:s1', { ipaUnder: true, hideOld: true });
		expect([settings.ipaUnder, settings.hideOld, settings.differs('ipaUnder'), settings.differs('hideOld')]).toEqual([true, true, true, false]);
		expect(settings.onScreen).toEqual(['ipaUnder']);
		expect(settings.quick).toEqual([]);
		expect(own().ipaUnder).toBe(false);
		settings.leaveItem(turn);
		expect([settings.ipaUnder, settings.hideOld]).toEqual([false, true]);
		expect(settings.onScreen).toEqual([]);
	});
	it('change with the item, and never the person’s own', () => {
		start();
		const turn = settings.openItem('settings:saved:s1', { ipaUnder: true });
		settings.set('bubbles', false);
		expect(settings.itemChanged).toBe(true);
		expect(settings.onScreen).toEqual(['ipaUnder', 'bubbles']);
		settings.keptItem();
		expect(settings.itemChanged).toBe(false);
		expect(settings.forItem()).toMatchObject({ ipaUnder: true, bubbles: false });
		settings.leaveItem(turn);
		expect(settings.bubbles).toBe(true);
		expect(own().bubbles).toBe(true);
	});
	it('leave offensive words to the person', () => {
		start();
		settings.set('hideOffensive', false);
		const turn = settings.openItem('settings:saved:s1', { hideOffensive: true } as never);
		expect(settings.hideOffensive).toBe(false);
		settings.set('hideOffensive', true);
		expect(settings.itemChanged).toBe(false);
		settings.leaveItem(turn);
		expect(own().hideOffensive).toBe(true);
		expect(settings.forItem()).not.toHaveProperty('hideOffensive');
	});
	it('stay with the page that has the item open when the one before it goes', () => {
		start();
		const before = settings.openItem('settings:saved:s1', { ipaUnder: true });
		const after = settings.openItem('settings:saved:s2', { ipaUnder: true, bubbles: false });
		settings.leaveItem(before);
		expect([settings.ipaUnder, settings.bubbles]).toEqual([true, false]);
		settings.leaveItem(after);
		expect([settings.ipaUnder, settings.bubbles]).toEqual([false, true]);
	});
	it('keep the order given to the row while it is open, and only the person’s own options after', () => {
		start();
		settings.setQuick('hideOld', true);
		settings.setQuick('fullTrees', true);
		const turn = settings.openItem('settings:saved:s1', { ipaUnder: true });
		settings.moveQuick('ipaUnder', 0);
		settings.moveQuick('fullTrees', 1);
		expect(settings.onScreen).toEqual(['ipaUnder', 'fullTrees', 'hideOld']);
		settings.setQuick('ipaUnder', false);
		expect(settings.onScreen).toEqual(['fullTrees', 'hideOld']);
		settings.leaveItem(turn);
		expect(own().quick).toEqual(['fullTrees', 'hideOld']);
	});
	it('that an item lacks are the person’s own', () => {
		start();
		const turn = settings.openItem('settings:saved:s1', { ipaUnder: true });
		expect(settings.hideOld).toBe(true);
		expect(settings.match({ ipaUnder: true })).toBe(true);
		expect(settings.match({ ipaUnder: false })).toBe(false);
		settings.leaveItem(turn);
	});
});

describe('the size of a card', () => {
	it('is kept for its own kind only', () => {
		cardSize.set('word', 1.2);
		cardSize.keep();
		expect(cardSize.of.meaning).toBeUndefined();
		expect(JSON.parse(kept.get('card-size')!)).toEqual({ word: 1.2 });
	});

	it('stays as large as it was made, however far out the canvas was', () => {
		// Three times on the screen, on a canvas zoomed so far out that a card opens at three quarters.
		cardSize.set('meaning', 3 / cardZoom(0.3));
		expect(cardZoom(0.3) * cardSize.z('meaning')).toBeCloseTo(3);
		cardSize.set('meaning', 0.5 / cardZoom(3));
		expect(cardZoom(3) * cardSize.z('meaning')).toBeCloseTo(0.5, 1);
	});
});
