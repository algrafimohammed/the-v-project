import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bonds, loners, moveRow, partsText, pieces, rowsOf, said, saidText, type Sentence, type Way } from './sentences';

const rows: Sentence[] = readFileSync(new URL('../../../data/sentences/sentences-001.jsonl', import.meta.url), 'utf8').trim().split('\n').map((x) => JSON.parse(x));
const s = (id: string) => rows.find((x) => x.id === id)!;
const book = s('book-table');
const ar = book.to.ar![0];

describe('a sentence as it is said', () => {
	it('starts with a capital, ends with its mark and joins what is written together', () => {
		expect(saidText(said(book.words, null, 'en', '.'))).toBe('The book is on the table.');
		expect(saidText(said(ar.words, ar.orders[0].o, 'ar', '.'))).toBe('الكتاب على الطاولة.');
		expect(saidText(said(ar.words, ar.orders[1].o, 'ar', '.'))).toBe('على الطاولة الكتاب.');
		const it_ = book.to.it![0];
		expect(saidText(said(it_.words, it_.orders[1].o, 'it', '.'))).toBe('È sul tavolo, il libro.');
	});
	it('knows which Arabic letters reach over to the next part', () => {
		const [al, kitab] = said(ar.words, ar.orders[0].o, 'ar', '.');
		expect([al.za, kitab.zb]).toEqual([true, true]);
		// A half-space, or a letter that stands alone, joins nothing.
		const w = (a: string, b: string) => said([{ t: a, e: ['a'] }, { t: b, e: ['b'], j: 1 }], null, 'fa', '.')[0].za;
		expect([w('می\u200c', 'رود'), w('کار', 'م'), w('سگ', 'ی')]).toEqual([false, false, true]);
	});
	it('says the parts beside each other as one word', () => {
		expect(partsText(ar.words, [0, 1])).toBe('الكتاب');
		expect(partsText(ar.words, [0, 3])).toBe('ال ال');
	});
});

describe('orders', () => {
	const way = { orders: [{ o: [0], usual: 1 }, { o: [0] }, { o: [0], usual: 1 }, { o: [0] }] } as unknown as Way;
	it('are the usual ones, or every one; the person’s arrangement comes first', () => {
		expect(rowsOf(way, false)).toEqual([0, 2]);
		expect(rowsOf(way, true)).toEqual([0, 1, 2, 3]);
		expect(rowsOf(way, false, [2, 0])).toEqual([2, 0]);
		expect(rowsOf(way, false, [3, 9, 2, 2])).toEqual([2, 0]);
	});
	it('one moved to the first place stays there when the others are hidden or shown', () => {
		const kept = moveRow(way, false, undefined, 2, 0);
		expect(rowsOf(way, false, kept)).toEqual([2, 0]);
		expect(rowsOf(way, true, kept)[0]).toBe(2);
		const all = moveRow(way, true, kept, 3, 0);
		expect(rowsOf(way, true, all)[0]).toBe(3);
		expect(rowsOf(way, false, all)).toEqual([2, 0]);
		expect([...all].sort()).toEqual([0, 1, 2, 3]);
	});
});

describe('links', () => {
	it('join the parts that say the same thing, one to many and many to one', () => {
		// "sul" is "on" and "the" in one word.
		const it_ = book.to.it![0];
		const b = bonds(book, it_).find((x) => x.to.some((j) => it_.words[j].t === 'sul'))!;
		expect(b.src.map((i) => book.words[i].t)).toEqual(['on', 'the']);
	});
	it('leave out what is on one side only, which has a note or is said to have none', () => {
		const alone = loners(book, ar);
		expect(alone).toEqual([{ side: 'src', at: [2], note: 'ar-no-be' }]);
		for (const x of rows)
			for (const ways of Object.values(x.to))
				for (const way of ways!) {
					const l = loners(x, way);
					const linked = bonds(x, way);
					const all = [...new Set([...linked.flatMap((b) => b.to), ...l.filter((y) => y.side === 'to').flatMap((y) => y.at)])];
					expect(all.sort((p, q) => p - q), x.id).toEqual(way.words.map((_, i) => i));
					expect(l.some((y) => !y.note), x.id).toBe(!!way.gaps);
				}
	});
});

it('cuts a note at its examples', () => {
	expect(pieces('Before [ar:يعيش البدو]. After')).toEqual([{ t: 'Before ' }, { t: 'يعيش البدو', lang: 'ar' }, { t: '. After' }]);
});
