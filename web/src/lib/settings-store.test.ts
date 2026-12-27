import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The browser's two places: the small one, which can be full or shut, and the bigger one. */
const small = new Map<string, string>();
const big = new Map<string, { key: string; value: string }>();
let state: 'open' | 'full' | 'shut' = 'open';
let bigShut = false;
vi.mock('./device-db', () => ({
	deviceStore: () => async (_mode: string, run: (s: object) => { result: unknown }) => {
		if (bigShut) throw new Error('no');
		return run({
			getAll: () => ({ result: [...big.values()] }),
			put: (x: { key: string; value: string }) => (big.set(x.key, x), { result: x.key }),
			delete: (k: string) => (big.delete(k), { result: undefined })
		}).result;
	}
}));

/** The app opened again, or in another tab. */
async function open() {
	vi.resetModules();
	const { settings } = await import('./settings.svelte');
	const store = await import('./settings-store');
	settings.load();
	await vi.waitFor(() => expect(settings.loaded).toBe(true));
	await new Promise((r) => setTimeout(r, 5));
	return { settings, store };
}

beforeEach(() => {
	small.clear();
	big.clear();
	state = 'open';
	bigShut = false;
	vi.stubGlobal('localStorage', {
		getItem(k: string) {
			if (state === 'shut') throw new Error('SecurityError');
			return small.get(k) ?? null;
		},
		setItem(k: string, v: string) {
			if (state !== 'open') throw new Error('QuotaExceededError');
			small.set(k, v);
		},
		removeItem: (k: string) => small.delete(k)
	});
});
afterEach(() => vi.unstubAllGlobals());

describe('settings the browser has no room for', () => {
	it('are kept one after the other, and are there the next time', async () => {
		const a = await open();
		a.settings.set('hideOld', true);
		state = 'full';
		a.settings.set('ipaUnder', true);
		a.settings.set('fullTrees', true);
		a.settings.set('hideOld', false);
		expect([a.settings.ipaUnder, a.settings.fullTrees, a.settings.hideOld]).toEqual([true, true, false]);
		await vi.waitFor(() => expect(JSON.parse(big.get('advanced-settings')!.value)).toMatchObject({ ipaUnder: true, fullTrees: true, hideOld: false }));
		const b = await open();
		await vi.waitFor(() => expect([b.settings.ipaUnder, b.settings.fullTrees, b.settings.hideOld]).toEqual([true, true, false]));
	});

	it('go back to the usual place once there is room, and the newer one always wins', async () => {
		const a = await open();
		state = 'full';
		a.settings.set('ipaUnder', true);
		await vi.waitFor(() => expect(big.size).toBe(1));
		state = 'open';
		a.settings.set('ipaUnder', false);
		await vi.waitFor(() => expect(big.size).toBe(0));
		expect(JSON.parse(small.get('advanced-settings')!).ipaUnder).toBe(false);
		// Room found only when the app opens again.
		state = 'full';
		a.settings.set('ipaUnder', true);
		await vi.waitFor(() => expect(big.size).toBe(1));
		state = 'open';
		const b = await open();
		await vi.waitFor(() => expect(b.settings.ipaUnder).toBe(true));
		await vi.waitFor(() => expect(big.size).toBe(0));
		expect(JSON.parse(small.get('advanced-settings')!).ipaUnder).toBe(true);
	});

	it('show in the other tabs too', async () => {
		const a = await open();
		const b = await open();
		state = 'full';
		a.settings.set('ipaUnder', true);
		await vi.waitFor(() => expect(b.settings.ipaUnder).toBe(true));
		b.settings.set('fullTrees', true);
		await vi.waitFor(() => expect([a.settings.ipaUnder, a.settings.fullTrees]).toEqual([true, true]));
		state = 'open';
		b.settings.set('ipaUnder', false);
		await vi.waitFor(() => expect([a.settings.ipaUnder, a.settings.fullTrees]).toEqual([false, true]));
	});

	it('last as long as the page where the browser keeps nothing at all', async () => {
		state = 'shut';
		bigShut = true;
		const { settings } = await open();
		settings.set('ipaUnder', true);
		settings.set('fullTrees', true);
		settings.setQuick('bubbles', true);
		expect([settings.ipaUnder, settings.fullTrees, settings.quick]).toEqual([true, true, ['bubbles']]);
	});
});
