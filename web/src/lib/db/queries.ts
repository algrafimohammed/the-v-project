/**
 * Reads of one language's database, shared by the worker and the tests. The database is the
 * snapshot pipeline/wordpipe/publish.py writes (tables entries, keys, concepts, eq, gloss).
 */
import type { SearchRow } from './protocol';

/** What these reads need of an SQLite database (the oo1 API of @sqlite.org/sqlite-wasm). */
export interface Db {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	selectArrays(sql: string, bind?: any): unknown[][];
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	createFunction(opts: any): unknown;
}

/**
 * How many typing mistakes lie between `a` and `b`: a letter missing, added or wrong, or two next to each
 * other swapped. Stops counting above `max`.
 */
export function mistakes(a: string, b: string, max: number): number {
	const none = max + 1;
	if (Math.abs(a.length - b.length) > max) return none;
	// What is the same at both ends needs no counting.
	let from = 0;
	let [la, lb] = [a.length, b.length];
	while (from < la && from < lb && a[from] === b[from]) from++;
	while (la > from && lb > from && a[la - 1] === b[lb - 1]) (la--, lb--);
	const n = lb - from;
	let before: number[] = [];
	let prev = Array.from({ length: n + 1 }, (_, i) => i);
	for (let i = 1; i <= la - from; i++) {
		const cur = [i];
		let least = i;
		for (let j = 1; j <= n; j++) {
			const [x, y] = [a[from + i - 1], b[from + j - 1]];
			let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x === y ? 0 : 1));
			if (i > 1 && j > 1 && x === b[from + j - 2] && y === a[from + i - 2]) v = Math.min(v, before[j - 2] + 1);
			cur.push(v);
			least = Math.min(least, v);
		}
		if (least > max) return none;
		[before, prev] = [prev, cur];
	}
	return Math.min(none, prev[n]);
}

/** Mistakes forgiven in a word this long: two from six letters on. In a shorter one, two would fit almost any word. */
export const forgiven = (length: number) => (length < 3 ? 0 : length < 6 ? 1 : 2);

/** The letters search keys are written in (normalize.ts folds the others into them): Latin, Arabic, and Cyrillic for Persian as Tajik writes it. */
const LETTERS = ['abcdefghijklmnopqrstuvwxyzæœøıʔʕ', 'ابتثجحخدذرزسشصضطظعغفقكلمنهويءپچژگڤ', 'абвгғдежзикқлмнопрстуфхҳчҷшъэюя'];

/** `q`, and every spelling one mistake away from it. */
function oneAway(q: string): Set<string> {
	// A letter typed on the wrong keyboard is a mistake too, so a mixed word tries every alphabet it has.
	const letters = LETTERS.filter((l) => [...q].some((c) => l.includes(c))).join('');
	const out = new Set([q]);
	for (let i = 0; i <= q.length; i++) {
		const [a, b] = [q.slice(0, i), q.slice(i)];
		if (b) out.add(a + b.slice(1));
		if (b.length > 1) out.add(a + b[1] + b[0] + b.slice(2));
		for (const c of letters) {
			out.add(a + c + b);
			if (b) out.add(a + c + b.slice(1));
		}
	}
	return out;
}

/** Letters at the start of a word that are looked at first, to find words two mistakes away without reading them all. */
export const START = 3;
/** Every spelling one mistake away from `q`. */
export const spellings = (q: string) => [...oneAway(q)];
/** How a word two mistakes away from `q` may start: "be" covers "bea" and "beu". */
export function startsFor(q: string): string[] {
	const starts = spellings(q.slice(0, START)).sort();
	return starts.filter((p, i) => !starts.slice(0, i).some((x) => p.startsWith(x)));
}
/** The words found, by their number: how well each fits. */
export type Hits = Map<number, { score: number; fuzzy: boolean }>;

/** The words with a key one mistake away from `q`: every spelling that is, looked up. */
function oneOff(d: Db, q: string): Set<number> {
	const found = new Set<number>();
	const all = forgiven(q.length) ? spellings(q) : [];
	for (let i = 0; i < all.length; i += 400) {
		const chunk = all.slice(i, i + 400);
		for (const [n] of d.selectArrays(`SELECT n FROM keys WHERE k IN (${placeholders(chunk.length)})`, chunk) as [number][]) found.add(n);
	}
	return found;
}

/**
 * The words with a key two mistakes away from `q`, a longer word. Comparing every key takes too long on a phone,
 * so only those are that start as `q` does, give or take one mistake, or, when that finds none, that end as it does.
 */
function twoOff(d: Db, q: string): Set<number> {
	const found = new Set<number>();
	if (forgiven(q.length) < 2) return found;
	const END = '\u{10ffff}';
	const ranges = startsFor(q);
	const size = 'length(k) BETWEEN ?1 AND ?2';
	const about = [q.length - 2, q.length + 2, q];
	const byStart = `WITH p(a, b) AS (VALUES ${ranges.map((_, i) => `(?${4 + 2 * i}, ?${5 + 2 * i})`).join()}) SELECT keys.n FROM p CROSS JOIN keys ON k >= a AND k < b WHERE ${size} AND mistakes(k, ?3) <= 2`;
	for (const [n] of d.selectArrays(byStart, [...about, ...ranges.flatMap((p) => [p, p + END])]) as [number][]) found.add(n);
	if (found.size) return found;
	const byEnd = `SELECT n FROM keys WHERE CASE WHEN ${size} AND substr(k, ?4) = ?5 THEN mistakes(k, ?3) <= 2 ELSE 0 END`;
	for (const [n] of d.selectArrays(byEnd, [...about, START - q.length, q.slice(START)]) as [number][]) found.add(n);
	return found;
}

/** Adds the functions the reads use (mistakes, for words typed a little wrong). */
export function prepare<T extends Db>(db: T): T {
	db.createFunction({
		name: 'mistakes',
		xFunc: (_ctx: number, a: unknown, b: unknown) => mistakes(String(a), String(b), 2),
		deterministic: true,
		arity: 2
	});
	return db;
}

function placeholders(n: number) {
	return Array.from({ length: n }, () => '?').join(',');
}

export function entries(d: Db | null, ids: string[]): Record<string, string> {
	const out: Record<string, string> = {};
	if (!d || !ids.length) return out;
	for (let i = 0; i < ids.length; i += 400) {
		const chunk = ids.slice(i, i + 400);
		for (const [id, j] of d.selectArrays(`SELECT id, j FROM entries WHERE id IN (${placeholders(chunk.length)})`, chunk) as [string, string][]) out[id] = j;
	}
	return out;
}

export function concepts(d: Db | null, ids: string[]): { c: Record<string, string>; q: Record<string, string> } {
	const c: Record<string, string> = {};
	const q: Record<string, string> = {};
	if (!d || !ids.length) return { c, q };
	for (let i = 0; i < ids.length; i += 400) {
		const chunk = ids.slice(i, i + 400);
		const ph = placeholders(chunk.length);
		for (const [id, j] of d.selectArrays(`SELECT id, j FROM concepts WHERE id IN (${ph})`, chunk) as [string, string][]) c[id] = j;
		for (const [id, j] of d.selectArrays(`SELECT concept, j FROM eq WHERE concept IN (${ph})`, chunk) as [string, string][]) q[id] = j;
	}
	return { c, q };
}

/**
 * Words whose search keys match `queries` (the folded query, and without a leading "ال"):
 * exact 100, prefix 70 less the extra length (at most 20), contained 40, one mistake 20, two 10.
 * Guesses are for when nothing else fits, and the closest ones hide the rest. With `off`, only the words that many
 * mistakes away: a search over several languages asks for each step in all of them before the next.
 */
export function search(d: Db | null, queries: string[], limit: number, off?: 0 | 1 | 2): SearchRow[] {
	if (!d || !queries.length || !queries[0]) return [];
	const best = new Map<number, { score: number; fuzzy: boolean }>();
	const hit = (n: number, score: number, fuzzy = false) => {
		const cur = best.get(n);
		if (!cur || score > cur.score) best.set(n, { score, fuzzy });
	};
	const END = '\u{10ffff}';
	for (const q of off ? [] : queries) {
		for (const [n, w] of d.selectArrays('SELECT n, w FROM keys WHERE k = ?', [q]) as [number, number][]) hit(n, 100 + w);
		const pre = d.selectArrays(
			'SELECT k.k, k.n, k.w FROM keys k JOIN entries e ON e.n = k.n WHERE k.k > ?1 AND k.k < ?2 ORDER BY e.pop DESC LIMIT 300',
			[q, q + END]
		) as [string, number, number][];
		for (const [k, n, w] of pre) hit(n, 70 - Math.min(20, k.length - q.length) + w);
	}
	const q0 = queries[0];
	if (!off && best.size < limit && q0.length >= 2) {
		const rows = d.selectArrays('SELECT k.n FROM keys k JOIN entries e ON e.n = k.n WHERE k.w = 3 AND instr(k.k, ?1) > 1 ORDER BY e.pop DESC LIMIT 100', [q0]) as [number][];
		for (const [n] of rows) hit(n, 40);
	}
	if (!best.size && off !== 0 && off !== 2) for (const n of oneOff(d, q0)) hit(n, 20, true);
	if (!best.size && off !== 0 && off !== 1) for (const n of twoOff(d, q0)) hit(n, 10, true);
	if (!best.size) return [];
	const ns = [...best.keys()];
	const rows: SearchRow[] = [];
	for (let i = 0; i < ns.length; i += 400) {
		const chunk = ns.slice(i, i + 400);
		for (const [n, id, pop, j] of d.selectArrays(`SELECT n, id, pop, j FROM entries WHERE n IN (${placeholders(chunk.length)})`, chunk) as [number, string, number, string][]) {
			const b = best.get(n)!;
			rows.push({ id, score: b.score, fuzzy: b.fuzzy, pop, j });
		}
	}
	return rows.sort((a, b) => b.score - a.score || b.pop - a.pop || a.id.length - b.id.length).slice(0, limit);
}

/** Every meaning that searchConcepts can find: the ones with a gloss. */
export function conceptIds(d: Db): string[] {
	return (d.selectArrays('SELECT id FROM concepts') as [string][]).map(([id]) => id);
}

/** Meanings whose gloss has every word of the query (the last one as a prefix). */
export function searchConcepts(d: Db | null, text: string, limit: number): Record<string, string> {
	const out: Record<string, string> = {};
	// An accent can be typed as a mark of its own after its letter: it stays in the word (the index leaves accents out).
	const words = text
		.normalize('NFC')
		.toLowerCase()
		.split(/[^\p{L}\p{N}\u0300-\u036f]+/u)
		.filter(Boolean);
	if (!d || !words.length) return out;
	const match = words.map((w, i) => `"${w.replace(/"/g, '')}"${i === words.length - 1 ? '*' : ''}`).join(' ');
	try {
		const rows = d.selectArrays('SELECT c.id, c.j FROM gloss g JOIN concepts c ON c.n = g.rowid WHERE gloss MATCH ? ORDER BY rank LIMIT ?', [match, limit]) as [string, string][];
		for (const [id, j] of rows) out[id] = j;
	} catch {
		/* a query FTS5 can't read: no results */
	}
	return out;
}


/** The search keys for what was typed: folded, and without a leading Arabic "ال". */
export function queryKeys(q: string): string[] {
	if (!q) return [];
	return q.startsWith('ال') && q.length > 3 ? [q, q.slice(2)] : [q];
}

/**
 * The best rows across languages: exact matches hide typo guesses ("did you mean" only shows
 * when nothing fits), then by score, how common the word is, and length.
 */
export function mergeRows<T extends Pick<SearchRow, 'id' | 'score' | 'fuzzy' | 'pop'>>(rows: T[], limit: number): T[] {
	const exact = rows.some((r) => !r.fuzzy);
	const best = new Map<string, T>();
	for (const r of rows) {
		if (exact && r.fuzzy) continue;
		const cur = best.get(r.id);
		if (!cur || r.score > cur.score) best.set(r.id, r);
	}
	return [...best.values()].sort((a, b) => b.score - a.score || b.pop - a.pop || a.id.length - b.id.length || a.id.localeCompare(b.id)).slice(0, limit);
}
