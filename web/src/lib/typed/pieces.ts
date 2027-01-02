/** Cuts text into the pieces a translation model knows, as SentencePiece does: the cut whose pieces are likeliest together. */

const utf8 = new TextDecoder();
const SPACE = '\u2581';

export class Pieces {
	private id = new Map<string, number>();
	private byte = new Map<number, number>();
	private score: number[] = [];
	private unknown = 0;
	private worst = 0;
	private longest = 1;

	/** `file`: the model's own list of pieces, as SentencePiece wrote it. */
	constructor(file: Uint8Array) {
		const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
		let at = 0;
		const number = () => {
			let n = 0;
			for (let shift = 0; ; shift += 7) {
				const b = file[at++];
				n += (b & 127) * 2 ** shift;
				if (b < 128) return n;
			}
		};
		/** Goes over the fields up to `end`; the ones that `use` doesn't take are skipped. */
		const fields = (end: number, use: (field: number, kind: number, size: number) => void) => {
			while (at < end) {
				const tag = number();
				const kind = tag & 7;
				const size = kind === 2 ? number() : kind === 5 ? 4 : kind === 1 ? 8 : 0;
				const to = at + size;
				use(tag >> 3, kind, size);
				if (kind === 0) number();
				else at = to;
			}
		};
		fields(file.length, (field, kind, size) => {
			if (field !== 1 || kind !== 2) return;
			let [text, score, type] = ['', 0, 1];
			fields(at + size, (f, k, n) => {
				if (f === 1 && k === 2) text = utf8.decode(file.subarray(at, at + n));
				else if (f === 2 && k === 5) score = view.getFloat32(at, true);
				else if (f === 3 && k === 0) type = file[at];
			});
			const id = this.score.length;
			this.score.push(score);
			if (type === 2) this.unknown = id;
			// "<0xE2>": a byte of a letter that is no piece of its own.
			if (type === 6) this.byte.set(parseInt(text.slice(3, 5), 16), id);
			if (type !== 1 && type !== 4) return;
			this.id.set(text, id);
			this.worst = Math.min(this.worst, score);
			this.longest = Math.max(this.longest, text.length);
		});
	}

	/** The pieces of a text, without the one that ends it. */
	of(text: string): number[] {
		const s = SPACE + text.normalize('NFKC').replace(/[\s\u200b-\u200f\ufeff]+/gu, ' ').trim().replaceAll(' ', SPACE);
		const n = s.length;
		const best = new Float64Array(n + 1).fill(-Infinity);
		const from = new Int32Array(n + 1);
		const piece = new Int32Array(n + 1);
		best[0] = 0;
		for (let i = 0; i < n; i++) {
			if (best[i] === -Infinity) continue;
			const one = s.codePointAt(i)! > 0xffff ? 2 : 1;
			let single = false;
			for (let j = i + 1; j <= Math.min(n, i + this.longest); j++) {
				const id = this.id.get(s.slice(i, j));
				if (id === undefined) continue;
				if (j === i + one) single = true;
				if (best[i] + this.score[id] > best[j]) [best[j], from[j], piece[j]] = [best[i] + this.score[id], i, id];
			}
			if (!single && best[i] + this.worst - 10 > best[i + one]) [best[i + one], from[i + one], piece[i + one]] = [best[i] + this.worst - 10, i, this.unknown];
		}
		const out: number[] = [];
		for (let j = n; j > 0; j = from[j]) {
			if (piece[j] !== this.unknown) out.push(piece[j]);
			else if (this.byte.size) out.push(...[...new TextEncoder().encode(s.slice(from[j], j))].map((b) => this.byte.get(b) ?? this.unknown).reverse());
			else if (out.at(-1) !== this.unknown) out.push(piece[j]);
		}
		return out.reverse();
	}
}
