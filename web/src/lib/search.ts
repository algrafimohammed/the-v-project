import { compactKey } from './normalize';
import type { Entry } from './types';

export interface Hit {
	entry: Entry;
	score: number;
	/** True when the hit only matches with one typo. */
	fuzzy: boolean;
}

/** Edit distance, stopping early once it is above `max`. */
export function editDistance(a: string, b: string, max = 1): number {
	if (Math.abs(a.length - b.length) > max) return max + 1;
	let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const cur = [i];
		let rowMin = i;
		for (let j = 1; j <= b.length; j++) {
			const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
			cur.push(v);
			rowMin = Math.min(rowMin, v);
		}
		if (rowMin > max) return max + 1;
		prev = cur;
	}
	return prev[b.length];
}

function scoreKey(q: string, key: string): { score: number; fuzzy: boolean } | null {
	if (key === q) return { score: 100, fuzzy: false };
	if (key.startsWith(q)) return { score: 70 - Math.min(20, key.length - q.length), fuzzy: false };
	if (q.length >= 2 && key.includes(q)) return { score: 40, fuzzy: false };
	if (q.length >= 3 && editDistance(q, key) <= 1) return { score: 20, fuzzy: true };
	return null;
}

/**
 * Finds words by any of their keys (lemma, inflected forms, transliteration).
 * Folds diacritics and spelling variants; a leading Arabic "ال" is optional;
 * one typo is forgiven for queries of three letters or more.
 */
export function search(entries: Entry[], query: string, limit = 8): Hit[] {
	const q = compactKey(query);
	if (!q) return [];
	const queries = [q];
	if (q.startsWith('ال') && q.length > 3) queries.push(q.slice(2));
	const hits: Hit[] = [];
	for (const entry of entries) {
		let best: { score: number; fuzzy: boolean } | null = null;
		for (const key of entry.keys) {
			for (const qq of queries) {
				const s = scoreKey(qq, key);
				if (s && (!best || s.score > best.score)) best = s;
			}
		}
		if (best) hits.push({ entry, ...best });
	}
	// Exact matches hide typo guesses, so "did you mean" only shows when nothing fits.
	const filtered = hits.some((h) => !h.fuzzy) ? hits.filter((h) => !h.fuzzy) : hits;
	return filtered
		.sort((x, y) => y.score - x.score || x.entry.lemma.length - y.entry.lemma.length || x.entry.id.localeCompare(y.entry.id))
		.slice(0, limit);
}
