import { describe, expect, it } from 'vitest';
import { boardCheck, moveCheck, boardQuery, inOrder, parseBoard, rightOf, withWaiting } from './board';

describe('parseBoard and boardQuery', () => {
	it('reads words, words across and meanings, and writes them back', () => {
		const q = '?w=en:eye,ar:عين&x=ar:عين~en,it:tempo~fa&c=c1';
		const refs = parseBoard(q, 'compare');
		expect(refs).toEqual([
			{ kind: 'w', id: 'en:eye' },
			{ kind: 'w', id: 'ar:عين' },
			{ kind: 'a', id: 'ar:عين', l: 'en' },
			{ kind: 'a', id: 'it:tempo', l: 'fa' },
			{ kind: 'c', id: 'c1' }
		]);
		expect(parseBoard(boardQuery(refs), 'meaning')).toEqual(refs);
	});

	it('opens the older addresses', () => {
		expect(parseBoard('?a=en:eye&b=ar:عين', 'compare')).toEqual([
			{ kind: 'w', id: 'en:eye' },
			{ kind: 'w', id: 'ar:عين' }
		]);
		expect(parseBoard('?w=ar:عين&l=it', 'across')).toEqual([{ kind: 'a', id: 'ar:عين', l: 'it' }]);
		// Without a language, a word on the across screen is a word circle like anywhere else.
		expect(parseBoard('?w=ar:عين', 'across')).toEqual([{ kind: 'w', id: 'ar:عين' }]);
	});

	it('keeps the commas some words have, in addresses kept before too', () => {
		const refs = [
			{ kind: 'w' as const, id: 'en:Washington, D.C.' },
			{ kind: 'w' as const, id: 'en:eye' },
			{ kind: 'w' as const, id: 'fa:تک همسری, تک جفتی' },
			{ kind: 'a' as const, id: 'it:addio, mondo crudele', l: 'en' as const },
			{ kind: 'a' as const, id: 'ar:عين', l: 'it' as const },
			{ kind: 'c' as const, id: 'en:Washington, D.C.|name|1x2y3z' },
			{ kind: 'c' as const, id: 'eye_organ' },
			{ kind: 'c' as const, id: 'en:eye|noun|16qldg0' },
			{ kind: 'c' as const, id: 'wk_3051ebfeef3c' }
		];
		expect(parseBoard(boardQuery(refs), 'canvas')).toEqual(refs);
		// The address the app has always written, and one a browser or another app decoded.
		expect(parseBoard('?w=en%3AWashington%2C%20D.C.,en%3Aeye', 'compare').map((r) => r.id)).toEqual(['en:Washington, D.C.', 'en:eye']);
		expect(parseBoard('?w=en:Washington,+D.C.,en:eye', 'compare').map((r) => r.id)).toEqual(['en:Washington, D.C.', 'en:eye']);
		expect(parseBoard('?w=en%3AWashington%2C%20D.C.&l=it', 'across')).toEqual([{ kind: 'a', id: 'en:Washington, D.C.', l: 'it' }]);
	});

	it('keeps a circle that waits for its word, in its place', () => {
		const was = parseBoard('?w=en:a,en:b,en:c&x=it:d~en', 'canvas');
		const waits = (r: { id: string }) => r.id === 'en:b' || r.id === 'it:d';
		const shown = was.filter((r) => !waits(r));
		expect(withWaiting(shown, was, waits)).toEqual(was);
		// One added, and the one before it taken off.
		const next = [{ kind: 'w' as const, id: 'en:c' }, { kind: 'w' as const, id: 'en:e' }];
		expect(boardQuery(withWaiting(next, was, waits))).toBe(boardQuery(parseBoard('?w=en:b,en:c,en:e&x=it:d~en', 'canvas')));
		// Looked up again meanwhile: it is there once.
		expect(withWaiting([...shown, { kind: 'w', id: 'en:b' }], was, waits).filter((r) => r.id === 'en:b')).toHaveLength(1);
		expect(withWaiting(shown, was, () => false)).toEqual(shown);
	});

	it('keeps both circles of a word that is translated into two languages while they wait', () => {
		const was = parseBoard('?x=ar:عين~en,ar:عين~it', 'across');
		expect(withWaiting([{ kind: 'w', id: 'en:e' }], was, () => true).filter((r) => r.kind === 'a')).toEqual(was);
		expect(withWaiting([was[0]], was, () => true)).toEqual(was);
	});

	it('keeps a word that is there twice in both its places while it waits', () => {
		const was = parseBoard('?w=en:b,en:a,en:b', 'canvas');
		const waits = (r: { id: string }) => r.id === 'en:b';
		expect(withWaiting([{ kind: 'w', id: 'en:a' }], was, waits)).toEqual(was);
		expect(withWaiting([], was, waits).map((r) => r.id)).toEqual(['en:b', 'en:b']);
		expect(withWaiting(was, was, waits)).toEqual(was);
	});

	it('drops an unknown target language and writes nothing for an empty canvas', () => {
		expect(parseBoard('?x=ar:عين~xx', 'across')).toEqual([{ kind: 'a', id: 'ar:عين', l: undefined }]);
		expect(boardQuery([])).toBe('');
	});

	it('orders circles as the address does', () => {
		const out = inOrder([
			{ kind: 'c', id: '1' },
			{ kind: 'w', id: '2' },
			{ kind: 'a', id: '3' },
			{ kind: 'w', id: '4' }
		]);
		expect(out.map((r) => r.id)).toEqual(['2', '4', '3', '1']);
	});
});

describe('boardCheck', () => {
	const w = (uid: string, x: number) => ({ uid, kind: 'w' as const, x, y: 0, r: 100 });
	it('lets up to three word circles overlap', () => {
		expect(boardCheck([w('a', 0), w('b', 60), w('c', 120)])).toBe('ok');
		expect(boardCheck([w('a', 0), w('b', 20), w('c', 40), w('d', 60)])).toBe('three');
	});
	it('refuses a word circle that covers another', () => {
		expect(boardCheck([w('a', 0), { uid: 'b', kind: 'w', x: 30, y: 0, r: 300 }])).toBe('covered');
		expect(boardCheck([w('a', 0), w('b', 60)])).toBe('ok');
	});
	it('keeps other circles clear of everything', () => {
		expect(boardCheck([w('a', 0), { uid: 'm', kind: 'c', x: 150, y: 0, r: 100 }])).toBe('overlap');
		expect(boardCheck([w('a', 0), { uid: 'm', kind: 'a', x: 300, y: 0, r: 100 }])).toBe('ok');
	});
	it('finds a free spot to the right', () => {
		const p = rightOf([w('a', 0)], 50);
		expect(p.x).toBeGreaterThanOrEqual(100 + 50);
		expect(boardCheck([w('a', 0), { uid: 'n', kind: 'c', ...p, r: 50 }])).toBe('ok');
	});
});

describe('a move that has to stop somewhere', () => {
	const w = (uid: string, x: number, r = 100) => ({ uid, kind: 'w' as const, x, y: 0, r });
	it('only looks at the circles being moved', () => {
		// a and b already break the rule; c, moved far from both, may go where it likes.
		const all = [w('a', 0), w('b', 5), w('c', 900)];
		expect(moveCheck(all, new Set(['c']))).toBe('ok');
		expect(moveCheck(all, new Set(['b']))).toBe('covered');
	});
	it('says which rule stops it', () => {
		expect(moveCheck([w('a', 0), w('b', 60), w('c', 120), w('d', 90)], new Set(['d']))).toBe('three');
		expect(moveCheck([w('a', 0), { ...w('m', 120), kind: 'c' }], new Set(['a']))).toBe('overlap');
	});
	it('lets linked circles keep what they are to one another', () => {
		const all = [w('a', 0), w('b', 5), w('c', 900)];
		expect(moveCheck(all, new Set(['a', 'b']))).toBe('ok');
	});
});
