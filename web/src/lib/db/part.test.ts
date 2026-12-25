import { afterEach, expect, test, vi } from 'vitest';
import { part } from './part';

const FILE = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
/** A server that breaks the connection after each of these many bytes, then sends the rest. */
function server(cuts: number[], ranges: boolean, asked: string[]) {
	vi.stubGlobal('fetch', async (_: string, init?: { headers?: { Range?: string } }) => {
		const range = init?.headers?.Range ?? '';
		asked.push(range);
		const from = ranges ? Number(/\d+/.exec(range)?.[0] ?? 0) : 0;
		const cut = cuts.shift();
		let sent = false;
		const body = new ReadableStream<Uint8Array>({
			pull(ctrl) {
				if (sent) return cut ? ctrl.error(new TypeError('network error')) : ctrl.close();
				sent = true;
				ctrl.enqueue(FILE.slice(from, cut ? from + cut : undefined));
			}
		}, { highWaterMark: 0 });
		return new Response(body, from ? { status: 206, headers: { 'content-range': `bytes ${from}-999/1000` } } : {});
	});
}
async function read(begun = false) {
	const out: number[] = [];
	for await (const v of part('/x.bin', 1000, begun, async () => {})) out.push(...v);
	return out;
}
afterEach(() => void vi.unstubAllGlobals());

test('goes on where the connection broke, when the server knows ranges', async () => {
	const asked: string[] = [];
	server([300, 400], true, asked);
	expect(await read()).toEqual([...FILE]);
	expect(asked).toEqual(['', 'bytes=300-', 'bytes=700-']);
});

test('passes over what is here already, when the server sends all of it again', async () => {
	server([300, 700], false, []);
	expect(await read()).toEqual([...FILE]);
});

test('says so when nothing comes at all', async () => {
	const asked: string[] = [];
	vi.stubGlobal('fetch', async () => (asked.push('x'), Promise.reject(new TypeError('Failed to fetch'))));
	await expect(read()).rejects.toThrow('Failed to fetch');
	expect(asked).toHaveLength(1);
});

test('a file that is gone is not asked for again', async () => {
	const asked: string[] = [];
	vi.stubGlobal('fetch', async () => (asked.push('x'), new Response('', { status: 404 })));
	await expect(read(true)).rejects.toThrow('404');
	expect(asked).toHaveLength(1);
});
