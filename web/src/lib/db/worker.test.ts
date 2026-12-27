import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHANNEL } from './protocol';

let starts = 0;
vi.mock('./engine', () => ({
	ready: async () => {},
	start: async () => {
		// The connection fails the first time.
		if (++starts === 1) throw new Error('no connection');
	},
	openFiles: async () => 'open',
	closeAll: () => {},
	state: () => ({ opfs: true, installed: {} }),
	run: async () => []
}));

describe('a tab whose dictionaries another tab has', () => {
	const said: { type: string; id?: number }[] = [];
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
		said.length = 0;
		// Another tab has the lock, and never lets go of it.
		vi.stubGlobal('navigator', { locks: { request: () => new Promise(() => {}) } });
		vi.stubGlobal('self', { postMessage: (m: (typeof said)[number]) => said.push(m) });
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('says what it has itself before it answers, once the other stopped answering, also when it could start only the second time', async () => {
		await import('./worker');
		const holder = new BroadcastChannel(CHANNEL);
		holder.postMessage({ t: 'holder', id: 'other', state: { opfs: true, installed: { en: [{ kind: 'full', version: 'v1' }] } } });
		await vi.waitFor(() => expect(said).toHaveLength(1));
		const ask = (self as unknown as { onmessage: (e: object) => void }).onmessage;
		ask({ data: { id: 1, op: 'search', args: {} } });
		await vi.advanceTimersByTimeAsync(7000);
		await vi.waitFor(() => expect(said.find((m) => m.id === 1)).toBeTruthy());
		ask({ data: { id: 2, op: 'search', args: {} } });
		await vi.waitFor(() => expect(said.find((m) => m.id === 2)).toMatchObject({ ok: true }));
		const own = said.findIndex((m, i) => i > 0 && m.type === 'state' && !(m as { installed?: { en?: unknown } }).installed?.en);
		expect(own).toBeGreaterThan(0);
		expect(own).toBeLessThan(said.findIndex((m) => m.id === 2));
		holder.close();
	});
});
