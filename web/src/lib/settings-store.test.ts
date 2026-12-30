import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The browser's two places: the small one, which can be full or shut, and the bigger one. */
const small = new Map<string, string>();
const big = new Map<string, { key: string; value: string }>();
let state: 'open' | 'full' | 'shut' = 'open';
let bigShut = false;
let bigFull = false;
vi.mock('./device-db', () => ({
	deviceStore: () => async (_mode: string, run: (s: object) => { result: unknown }) => {
		if (bigShut) throw new Error('no');
		return run({
			getAll: () => ({ result: [...big.values()] }),
			put: (x: { key: string; value: string }) => {
				if (bigFull) throw new Error('QuotaExceededError');
				return (big.set(x.key, x), { result: x.key });
			},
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
	bigShut = bigFull = false;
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

	/** One that was set while there was no room, and then once more, to false, when there was. */
	async function setAgain(inBetween: () => void = () => {}) {
		const a = await open();
		state = 'full';
		a.settings.set('ipaUnder', true);
		await vi.waitFor(() => expect(big.size).toBe(1));
		const row = big.get('advanced-settings')!;
		state = 'open';
		inBetween();
		return { a, row };
	}
	async function falseNextTime() {
		bigShut = false;
		const { settings, store } = await open();
		expect(settings.ipaUnder).toBe(false);
		expect(JSON.parse(store.readSetting('advanced-settings')!).ipaUnder).toBe(false);
	}

	it('do not come back when the bigger store could not be read before the newer choice', async () => {
		await setAgain(() => (bigShut = true));
		const b = await open();
		b.settings.set('ipaUnder', true);
		bigShut = false;
		b.settings.set('ipaUnder', false);
		await falseNextTime();
	});

	it('do not come back when they could not be taken off it', async () => {
		const { a } = await setAgain(() => (bigShut = true));
		a.settings.set('ipaUnder', false);
		await new Promise((r) => setTimeout(r, 5));
		expect(big.size).toBe(1);
		await falseNextTime();
	});

	it('do not come back in a tab that reads them just before they are taken off', async () => {
		const { a, row } = await setAgain();
		a.settings.set('ipaUnder', false);
		await vi.waitFor(() => expect(big.size).toBe(0));
		big.set(row.key, row);
		await falseNextTime();
		// And with no room again, the choice made then is the one that counts.
		state = 'full';
		a.settings.set('ipaUnder', true);
		await vi.waitFor(() => expect(big.get(row.key)).not.toEqual(row));
		const c = await open();
		await vi.waitFor(() => expect(c.settings.ipaUnder).toBe(true));
	});

	it('stay after Back when neither place took them, unless another tab chose since', async () => {
		const heard: Record<string, ((ev: object) => void)[]> = {};
		vi.stubGlobal('window', { addEventListener: (type: string, f: (ev: object) => void) => (heard[type] ??= []).push(f) });
		const say = async (type: string) => {
			heard[type]?.forEach((f) => f({ persisted: true }));
			await new Promise((r) => setTimeout(r, 5));
		};
		const { settings, store } = await open();
		settings.set('ipaUnder', false);
		state = 'full';
		bigFull = true;
		settings.set('ipaUnder', true);
		await say('pagehide');
		await say('pageshow');
		expect(settings.ipaUnder).toBe(true);
		expect(JSON.parse(store.readSetting('advanced-settings')!).ipaUnder).toBe(true);
		await say('pagehide');
		small.set('advanced-settings', JSON.stringify({ fullTrees: true }));
		await say('pageshow');
		expect(JSON.parse(store.readSetting('advanced-settings')!)).toEqual({ fullTrees: true });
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

	it('are kept though the note beside them is damaged', async () => {
		for (const bad of ['null', '5', '"x"', '{"advanced-settings":"x"}', '{oops']) {
			small.clear();
			big.clear();
			small.set('settings-taken', bad);
			const a = await open();
			a.settings.set('ipaUnder', true);
			expect(JSON.parse(small.get('advanced-settings')!).ipaUnder).toBe(true);
			state = 'full';
			a.settings.set('fullTrees', true);
			await vi.waitFor(() => expect(big.size).toBe(1));
			state = 'open';
			const b = await open();
			await vi.waitFor(() => expect([b.settings.ipaUnder, b.settings.fullTrees]).toEqual([true, true]));
		}
	});

	it('give way to a later choice of another tab, even one that is what was there before', async () => {
		const heard: Record<string, ((ev: object) => void)[]> = {};
		vi.stubGlobal('window', { addEventListener: (type: string, f: (ev: object) => void) => (heard[type] ??= []).push(f) });
		const say = async (type: string) => {
			heard[type]?.forEach((f) => f({ persisted: true }));
			await new Promise((r) => setTimeout(r, 5));
		};
		const { settings, store } = await open();
		settings.set('ipaUnder', false);
		// A choice that neither place takes, in a tab that is then left for another page.
		state = 'full';
		bigFull = true;
		settings.set('ipaUnder', true);
		await say('pagehide');
		state = 'open';
		bigFull = false;
		await new Promise((r) => setTimeout(r, 2));
		const other = await open();
		other.settings.set('ipaUnder', false);
		await say('pageshow');
		expect(JSON.parse(small.get('advanced-settings')!).ipaUnder).toBe(false);
		expect(JSON.parse(store.readSetting('advanced-settings')!).ipaUnder).toBe(false);
	});

	it('hold the language of the microphone too', async () => {
		vi.resetModules();
		const store = await import('./settings-store');
		state = 'full';
		store.keepSetting('mic-lang', '"fa"');
		await vi.waitFor(() => expect(big.size).toBe(1));
		const b = await open();
		await vi.waitFor(() => expect(b.store.readSetting('mic-lang')).toBe('"fa"'));
	});
});

describe('pronunciations of the person’s own', () => {
	async function openIpa() {
		vi.stubGlobal('window', { addEventListener: () => {} });
		vi.resetModules();
		return (await import('./myipa.svelte')).myIpa;
	}
	it('stay when one is added before those in the bigger store have been read', async () => {
		state = 'full';
		const a = await openIpa();
		a.set('en:a', 'eɪ');
		a.set('en:b', 'biː');
		await vi.waitFor(() => expect(JSON.parse(big.get('my-ipa')!.value)).toEqual({ 'en:a': '/eɪ/', 'en:b': '/biː/' }));
		for (const now of ['full', 'open'] as const) {
			state = now;
			const b = await openIpa();
			b.load();
			b.set(`en:${now}`, 'x');
			b.set('en:a', '');
			expect([b.get(`en:${now}`), b.get('en:a')]).toEqual(['/x/', undefined]);
			await vi.waitFor(() => expect(JSON.parse((now === 'full' ? big.get('my-ipa')?.value : small.get('my-ipa')) ?? '{}')).toMatchObject({ 'en:b': '/biː/', [`en:${now}`]: '/x/' }));
			expect([b.get('en:b'), b.get('en:a')]).toEqual(['/biː/', undefined]);
		}
		expect(JSON.parse(small.get('my-ipa')!)).toEqual({ 'en:b': '/biː/', 'en:full': '/x/', 'en:open': '/x/' });
	});
});
