import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpacked } from './unpack';

const stream = (...parts: Uint8Array[]) =>
	new ReadableStream<Uint8Array>({
		start(c) {
			for (const p of parts) c.enqueue(p);
			c.close();
		}
	});
const text = async (s: ReadableStream<Uint8Array>) => new Response(s as unknown as BodyInit).text();
const gz = new Uint8Array(gzipSync('word data'));

describe('a download’s bytes', () => {
	it('are unpacked, also when the first piece is a single byte', async () => {
		expect(await text(await unpacked(stream(gz)))).toBe('word data');
		expect(await text(await unpacked(stream(gz.slice(0, 1), gz.slice(1, 4), gz.slice(4))))).toBe('word data');
	});
	it('are left as they are when the server unpacked them', async () => {
		const plain = new TextEncoder().encode('SQLite');
		expect(await text(await unpacked(stream(plain.slice(0, 1), plain.slice(1))))).toBe('SQLite');
		expect(await text(await unpacked(stream(plain.slice(0, 1))))).toBe('S');
	});
	it('are missing when nothing came', async () => {
		await expect(unpacked(stream())).rejects.toThrow('empty download');
	});
});
