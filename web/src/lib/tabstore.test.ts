import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** One device's localStorage, and a tab of it: its own session, window and copy of the module, which outlive its pages. */
let device: Record<string, string>;
let quota = Infinity;
const storage = (of: Record<string, string>) => ({
	getItem: (k: string) => of[k] ?? null,
	setItem(k: string, v: string) {
		const others = Object.entries(of).reduce((n, [x, y]) => (x === k ? n : n + x.length + y.length), 0);
		if (of === device && others + k.length + v.length > quota) throw new Error('QuotaExceededError');
		of[k] = String(v);
	},
	removeItem: (k: string) => void delete of[k],
	key: (i: number) => Object.keys(of)[i] ?? null,
	get length() {
		return Object.keys(of).length;
	}
});
const session = () => ({}) as Record<string, string>;

async function page(own: Record<string, string>) {
	const heard: Record<string, ((ev: object) => void)[]> = {};
	const on = (type: string, f: (ev: object) => void) => (heard[type] ??= []).push(f);
	/** Each page runs with its own globals, which the module reads only while it is in use. */
	const use = () => {
		vi.stubGlobal('localStorage', storage(device));
		vi.stubGlobal('sessionStorage', storage(own));
		vi.stubGlobal('window', { addEventListener: on });
		vi.stubGlobal('document', { addEventListener: on, visibilityState: 'visible' });
		vi.stubGlobal('location', { search: '' });
	};
	use();
	vi.resetModules();
	const m = await import('./tabstore');
	const write = (k: string, v: string | null) => (use(), m.writeKept(k, v));
	const read = (k: string) => (use(), m.readKept(k));
	const say = (type: string, ev: object = {}) => (use(), heard[type]?.forEach((f) => f(ev)));
	read('screen:canvas');
	return { write, read, say };
}
const room = () => Object.entries(device).reduce((n, [k, v]) => n + k.length + v.length, 0);
const canvas = (text: string) => JSON.stringify({ circles: [], extras: [{ kind: 'note', text }] });

beforeEach(() => {
	vi.useFakeTimers({ now: 1_000_000 });
	device = {};
	quota = Infinity;
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('each tab’s own canvas', () => {
	it('stays its own when another tab took it for a closed one’s while this one stood still', async () => {
		const a = await page(session());
		a.write('layout:canvas', canvas('mine'));
		// Silent for too long: the other tabs take it for closed, and a new one goes on with its canvases.
		for (const k of Object.keys(device)) if (/^tab:[^:]+$/.test(k)) device[k] = JSON.stringify({ ...JSON.parse(device[k]), closed: 5 });
		const b = await page(session());
		expect(b.read('layout:canvas')).toBe(canvas('mine'));
		b.write('layout:canvas', canvas('of the other tab'));
		// It goes on without having been told that it was away.
		a.write('layout:compare', canvas('more'));
		expect(a.read('layout:canvas')).toBe(canvas('mine'));
		expect(a.read('layout:compare')).toBe(canvas('more'));
		a.write('layout:canvas', canvas('mine, changed'));
		expect(b.read('layout:canvas')).toBe(canvas('of the other tab'));
	});

	it('comes back with Back from another site, kept page or not, though a new tab changed the same canvas', async () => {
		for (const persisted of [true, false]) {
			device = {};
			const own = session();
			let a = await page(own);
			a.write('layout:canvas', canvas('mine'));
			a.say('pagehide', { persisted });
			const b = await page(session());
			b.write('layout:canvas', canvas('of the new tab'));
			if (persisted) a.say('pageshow', { persisted });
			else a = await page(own);
			expect(a.read('layout:canvas')).toBe(canvas('mine'));
			a.write('layout:canvas', canvas('mine, changed'));
			expect(b.read('layout:canvas')).toBe(canvas('of the new tab'));
		}
	});

	it('is the same after a plain reload', async () => {
		const own = session();
		const a = await page(own);
		a.write('layout:canvas', canvas('mine'));
		const name = own.tab;
		a.say('pagehide');
		const again = await page(own);
		expect(again.read('layout:canvas')).toBe(canvas('mine'));
		expect(own.tab).toBe(name);
	});

	it('is there after a reload on a full device', async () => {
		const own = session();
		const a = await page(own);
		a.write('layout:canvas', canvas('mine'));
		quota = room();
		a.say('pagehide');
		const again = await page(own);
		expect(again.read('layout:canvas')).toBe(canvas('mine'));
	});

	it('is not lost, nor another tab’s, when there is no room for it on the way back', async () => {
		for (const persisted of [true, false]) {
			device = {};
			quota = Infinity;
			const own = session();
			let a = await page(own);
			a.write('layout:canvas', canvas('mine, a long note '.repeat(20)));
			a.say('pagehide', { persisted });
			const b = await page(session());
			b.write('layout:canvas', canvas('of the new tab'));
			quota = room() + 150;
			const back = async () => {
				if (persisted) a.say('pageshow', { persisted });
				else a = await page(own);
			};
			await back();
			expect(a.read('layout:canvas')).toBe(canvas('mine, a long note '.repeat(20)));
			// Something small finds room: the note is still there, after a reload too.
			a.write('screen:compare', '?w=a');
			expect(a.read('layout:canvas')).toBe(canvas('mine, a long note '.repeat(20)));
			a.say('pagehide', { persisted });
			await back();
			expect(a.read('layout:canvas')).toBe(canvas('mine, a long note '.repeat(20)));
			expect(a.read('screen:compare')).toBe('?w=a');
			expect(b.read('layout:canvas')).toBe(canvas('of the new tab'));
			// Once there is room it is kept as any other.
			quota = Infinity;
			a.write('screen:compare', '?w=b');
			expect(device[`tab:${own.tab}:layout:canvas`]).toBe(canvas('mine, a long note '.repeat(20)));
			expect(own['tab-away']).toBeUndefined();
		}
	});

	it('is as it was left after a reload, though the last change found no room', async () => {
		const own = session();
		const a = await page(own);
		a.write('layout:canvas', canvas('mine'));
		quota = room();
		expect(a.write('layout:canvas', canvas('mine, with more in it'))).toBe(false);
		expect(a.read('layout:canvas')).toBe(canvas('mine, with more in it'));
		// A tab made as a copy of this one has it as well, and leaves this one its own.
		const copy = await page({ ...own });
		copy.write('layout:canvas', canvas('the copy, changed'));
		expect(a.read('layout:canvas')).toBe(canvas('mine, with more in it'));
		a.say('pagehide');
		const again = await page(own);
		expect(again.read('layout:canvas')).toBe(canvas('mine, with more in it'));
	});

	it('gives a new tab the latest canvas also when that one found room only later', async () => {
		const a = await page(session());
		a.write('layout:canvas', canvas('first'));
		quota = room();
		expect(a.write('layout:canvas', canvas('first, with more in it'))).toBe(false);
		quota = Infinity;
		a.write('screen:compare', '?w=a');
		const b = await page(session());
		expect(b.read('layout:canvas')).toBe(canvas('first, with more in it'));
	});

	it('leaves alone what another tab gave the new ones meanwhile', async () => {
		const a = await page(session());
		a.write('layout:canvas', canvas('first'));
		const b = await page(session());
		quota = room();
		expect(a.write('layout:canvas', canvas('first, with more in it'))).toBe(false);
		quota = Infinity;
		b.write('layout:canvas', canvas('later'));
		a.write('screen:compare', '?w=a');
		expect((await page(session())).read('layout:canvas')).toBe(canvas('later'));
		expect(a.read('layout:canvas')).toBe(canvas('first, with more in it'));
	});

	it('says when something could not be kept', async () => {
		const a = await page(session());
		expect(a.write('suggestions', '[]')).toBe(true);
		const full = storage(device);
		vi.stubGlobal('localStorage', full);
		const { writeKept } = await import('./tabstore');
		full.setItem = () => {
			throw new Error('QuotaExceededError');
		};
		expect(writeKept('suggestions', '[1]')).toBe(false);
	});
});
