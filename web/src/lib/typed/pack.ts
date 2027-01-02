/** Reads the packed files of data/typed: blocks with their length in front, each a list of words or of numbers. */

/** The blocks of a file, in order. */
export function blocks(buf: Uint8Array): Uint8Array[] {
	const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
	const out: Uint8Array[] = [];
	for (let at = 0; at + 4 <= buf.length; ) {
		const n = view.getUint32(at, true);
		out.push(buf.subarray(at + 4, at + 4 + n));
		at += 4 + n;
	}
	return out;
}

/** Numbers written in one to five bytes each. */
export class Numbers {
	private at = 0;
	private buf: Uint8Array;
	constructor(buf: Uint8Array) {
		this.buf = buf;
	}
	next(): number {
		let n = 0;
		for (let shift = 0; ; shift += 7) {
			const b = this.buf[this.at++];
			n += (b & 127) * 2 ** shift;
			if (b < 128) return n;
		}
	}
	get done() {
		return this.at >= this.buf.length;
	}
}

const utf8 = new TextDecoder();
/** A sorted list of words, each written as how much it shares with the one before it and the rest. */
export function words(buf: Uint8Array): string[] {
	const out: string[] = [];
	let last: Uint8Array = new Uint8Array(0);
	for (let at = 0; at < buf.length; ) {
		const shared = buf[at++];
		let n = 0;
		for (let shift = 0; ; shift += 7) {
			const b = buf[at++];
			n |= (b & 127) << shift;
			if (b < 128) break;
		}
		const now = new Uint8Array(shared + n);
		now.set(last.subarray(0, shared));
		now.set(buf.subarray(at, at + n), shared);
		at += n;
		out.push(utf8.decode(now));
		last = now;
	}
	return out;
}
export const text = (buf: Uint8Array) => utf8.decode(buf);

/** A file as it was before it was packed. */
export async function unpack(gz: BlobPart | ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>> {
	const from = gz instanceof ReadableStream ? gz : new Blob([gz]).stream();
	return new Uint8Array(await new Response(from.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>)).arrayBuffer());
}
