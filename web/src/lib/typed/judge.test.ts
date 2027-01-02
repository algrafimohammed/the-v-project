import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { FROM, WASM } from '../fast/judge-wasm';
import { said, saidText } from '../sentences';
import { chunked } from './chunks';
import { Taught } from './judge';
import { Pieces } from './pieces';
import { ArabicForms, Reader, tokens, type Read } from './reader';

const ours = join(import.meta.dirname, '../../../../data/typed');
const file = (n: string) => new Uint8Array(gunzipSync(readFileSync(join(ours, n))));
const wasm = Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0));

it('the fast code is the one that judge.c says', () => {
	const c = readFileSync(join(import.meta.dirname, '../fast/judge.c'), 'utf8').replaceAll('\r\n', '\n');
	expect(createHash('sha256').update(c).digest('hex'), 'run: npm run judge').toBe(FROM);
});

describe('the grammar reader', () => {
	it('reads the same with the fast sums as without', async () => {
		const [slow, fast] = [new Reader(file('reader.bin')), new Reader(file('reader.bin'))];
		await fast.quicken(wasm);
		for (const r of [slow, fast]) {
			r.forms = new ArabicForms(file('forms-ar.bin'));
			r.learn('it', file('words-it.bin'));
			r.learn('ar', file('words-ar.bin'));
		}
		for (const [t, l] of [['La maestra ha letto una storia ai bambini ieri sera.', 'it'], ['قرأ الطالب الكتاب في المكتبة أمس.', 'ar']] as const) {
			const [a, b] = [slow, fast].map((r) => r.read(tokens(t, l), l));
			expect(b.map((w) => [w.t, w.pos, w.head, w.role])).toEqual(a.map((w) => [w.t, w.pos, w.head, w.role]));
			a.forEach((w, i) => expect(b[i].sure).toBeCloseTo(w.sure, 4));
		}
	}, 30_000);
});

describe('the pieces of a text', () => {
	/** A list as SentencePiece writes it. */
	const list = (rows: [string, number, number][]) => {
		const out: number[] = [];
		for (const [t, score, type] of rows) {
			const b = [...new TextEncoder().encode(t)];
			const s = [...new Uint8Array(new Float32Array([score]).buffer)];
			const row = [0x0a, b.length, ...b, 0x15, ...s, 0x18, type];
			out.push(0x0a, row.length, ...row);
		}
		return new Uint8Array(out);
	};
	const p = new Pieces(list([['</s>', 0, 3], ['<unk>', 0, 2], ['<0xC8>', 0, 6], ['<0x99>', 0, 6], ['▁la', -3, 1], ['▁l', -4, 1], ['a', -4, 1], ['▁ca', -5, 1], ['sa', -5, 1], ['▁casa', -6, 1]]));
	it('are the likeliest together', () => expect(p.of('la  casa')).toEqual([4, 9]));
	it('are the bytes of a letter it does not know', () => expect(p.of('laș')).toEqual([4, 2, 3]));
});

describe('orders of small chunks', () => {
	const tree = (t: string): Read[] =>
		t.split(' ').map((x, at) => {
			const m = /^(.+)\/(\w+)>(\d+):(\w+)$/.exec(x)!;
			return { t: m[1], at, pos: m[2], head: +m[3], role: m[4], sure: 1, surePos: 1 };
		});
	const all = (t: string, l: 'it' | 'fa') => {
		const T = tree(t);
		const w = T.map((x) => ({ t: x.t, e: [] }));
		return chunked(w.map((x) => x.t), l, T, 160).orders.map((o) => saidText(said(w, o.o, l, '.')));
	};
	it('move every run of words, and keep a small word with its own', () => {
		const r = all('Marco/PROPN>2:nsubj legge/VERB>0:root il/DET>4:det libro/NOUN>2:obj', 'it');
		expect(r).toHaveLength(5);
		for (const s of ['Il libro legge Marco.', 'Legge il libro Marco.', 'Il libro Marco legge.']) expect(r).toContain(s);
		expect(r.some((s) => /il (legge|marco)/i.test(s))).toBe(false);
	});
	it('keep the Persian sign of an object behind it', () => {
		const r = all('علی/PROPN>4:nsubj کتاب/NOUN>4:obj را/ADP>2:case خواند/VERB>0:root', 'fa');
		expect(r).toContain('کتاب را علی خواند.');
		expect(r.every((s) => s.includes('کتاب را'))).toBe(true);
	});
});

it('there is a network for each language, and its numbers add up', () => {
	expect(readdirSync(ours).filter((f) => f.startsWith('judge-')).sort()).toEqual(['judge-ar.bin', 'judge-en.bin', 'judge-fa.bin', 'judge-it.bin']);
	for (const l of ['ar', 'en', 'fa', 'it']) {
		const t = new Taught(file(`judge-${l}.bin`));
		expect(t.P).toHaveLength(t.m.seen * t.m.wide);
		expect(Number.isFinite(t.all(new Array(t.m.facts).fill(0.5)))).toBe(true);
	}
});
