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

/** True when `a` and `b` differ by at most one insertion, deletion or substitution. */
export function within1(a: string, b: string): boolean {
	if (a === b) return true;
	const la = a.length;
	const lb = b.length;
	if (Math.abs(la - lb) > 1) return false;
	let i = 0;
	while (i < la && i < lb && a[i] === b[i]) i++;
	if (la === lb) return a.slice(i + 1) === b.slice(i + 1);
	return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}


/** Adds the functions the reads use (within1, for one-typo matches). */
export function prepare<T extends Db>(db: T): T {
	db.createFunction({
		name: 'within1',
		xFunc: (_ctx: number, a: unknown, b: unknown) => (within1(String(a), String(b)) ? 1 : 0),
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
 * exact 100, prefix 70 less the extra length (at most 20), contained 40, one typo 20.
 */
export function search(d: Db | null, queries: string[], limit: number): SearchRow[] {
	if (!d || !queries.length || !queries[0]) return [];
	const best = new Map<number, { score: number; fuzzy: boolean }>();
	const hit = (n: number, score: number, fuzzy = false) => {
		const cur = best.get(n);
		if (!cur || score > cur.score) best.set(n, { score, fuzzy });
	};
	const END = '\u{10ffff}';
	for (const q of queries) {
		for (const [n, w] of d.selectArrays('SELECT n, w FROM keys WHERE k = ?', [q]) as [number, number][]) hit(n, 100 + w);
		const pre = d.selectArrays(
			'SELECT k.k, k.n, k.w FROM keys k JOIN entries e ON e.n = k.n WHERE k.k > ?1 AND k.k < ?2 ORDER BY e.pop DESC LIMIT 300',
			[q, q + END]
		) as [string, number, number][];
		for (const [k, n, w] of pre) hit(n, 70 - Math.min(20, k.length - q.length) + w);
	}
	const q0 = queries[0];
	if (best.size < limit && q0.length >= 2) {
		const rows = d.selectArrays('SELECT k.n FROM keys k JOIN entries e ON e.n = k.n WHERE k.w = 3 AND instr(k.k, ?1) > 1 ORDER BY e.pop DESC LIMIT 100', [q0]) as [number][];
		for (const [n] of rows) hit(n, 40);
	}
	if (best.size === 0 && q0.length >= 3) {
		const rows = d.selectArrays(
			'SELECT n FROM keys WHERE k >= ?1 AND k < ?2 AND length(k) BETWEEN ?3 AND ?4 AND within1(k, ?5) LIMIT 60',
			[q0[0], q0[0] + END, q0.length - 1, q0.length + 1, q0]
		) as [number][];
		for (const [n] of rows) hit(n, 20, true);
	}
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
