/**
 * Reads of one language's word file (store.js), as the app asks for them: words and meanings by id, words
 * by what is typed, and meanings by their wording. What each finds and in which order is written down in
 * queries.ts, which does the same with the databases that came before; search.test.ts compares the two.
 */
import { forgiven, mistakes, spellings, startsFor, START, type Hits } from './queries';
import { byLetter, wordsIn, type Meanings, type Pack, type Words } from './store.js';
import type { SearchRow } from './protocol';

export class Lookup {
	readonly words: Words;
	constructor(words: Words) {
		this.words = words;
	}

	entries(ids: string[]): Record<string, string> {
		const out: Record<string, string> = {};
		for (const id of ids) {
			const n = this.words.find(id.slice(3));
			if (n >= 0) out[id] = this.words.word(n).j;
		}
		return out;
	}

	/** Where a meaning of this language is: which file, and its place in it. */
	private place(id: string): [Meanings, number] | null {
		const { places, uses } = this.words;
		for (let k = 0; k < places.length; k++) {
			const i = places[k].find(id);
			if (i >= 0 && uses.turn[k][i] >= 0) return [places[k], i];
		}
		return null;
	}

	concepts(ids: string[]): { c: Record<string, string>; q: Record<string, string> } {
		const c: Record<string, string> = {};
		const q: Record<string, string> = {};
		for (const id of ids) {
			const at = this.place(id);
			if (!at) continue;
			c[id] = at[0].json(at[1]);
			const words = at[0].words(at[1]);
			if (words) q[id] = words;
		}
		return { c, q };
	}

	/** Every word's own key in one text, for the letters inside words. */
	private inside: { text: string; at: Int32Array; n: Int32Array } | null = null;
	private get ownKeys() {
		if (this.inside) return this.inside;
		const { words } = this;
		let all = new Uint16Array(1 << 20);
		let p = 0;
		const at: number[] = [];
		const ns: number[] = [];
		words.starting('', (i, w) => {
			if (w !== 3) return;
			if (p + words.size + 1 > all.length) {
				const more = new Uint16Array(all.length * 2 + words.size);
				more.set(all);
				all = more;
			}
			at.push(p);
			ns.push(words.rank.at(i));
			all.set(words.letters.subarray(0, words.size), p);
			p += words.size;
			all[p++] = 10;
		});
		at.push(p);
		// (A key with half of a letter in it would lose it, and take no place it shouldn't.)
		return (this.inside = { text: new TextDecoder('utf-16le').decode(all.subarray(0, p)), at: Int32Array.from(at), n: Int32Array.from(ns) });
	}

	/** What a first search would otherwise wait for, in steps short enough for a search to come in between. */
	*warm(): Generator<void> {
		const { words } = this;
		void words.pops;
		yield;
		void words.uses;
		yield;
		if (words.n) this.entries([`${words.lang}:${words.lemma(0, words.keyOf(0))}`]);
		yield;
		void this.ownKeys;
		yield;
		for (const p of words.places) {
			p.find('wk_000000000000');
			yield;
			void p.terms;
			yield;
		}
		void this.about;
	}

	/** The most common of the rows that are told, as many as `most`; of equally common ones, the first told. */
	private common(most: number) {
		const { pops } = this.words;
		let rows: { n: number; w: number; size: number }[] = [];
		let least = -Infinity;
		const cut = () => {
			rows = rows.map((r, i) => ({ r, i })).sort((a, b) => pops[b.r.n] - pops[a.r.n] || a.i - b.i).slice(0, most).map((x) => x.r);
			if (rows.length === most) least = pops[rows[most - 1].n];
		};
		return {
			add(n: number, w: number, size: number) {
				if (pops[n] <= least) return;
				rows.push({ n, w, size });
				if (rows.length >= 4 * most) cut();
			},
			get rows() {
				cut();
				return rows;
			}
		};
	}

	search(queries: string[], limit: number, off?: 0 | 1 | 2): SearchRow[] {
		if (!queries.length || !queries[0]) return [];
		const { words } = this;
		const best: Hits = new Map();
		const hit = (n: number, score: number, fuzzy = false) => {
			const cur = best.get(n);
			if (!cur || score > cur.score) best.set(n, { score, fuzzy });
		};
		for (const q of off ? [] : queries) {
			const pre = this.common(300);
			words.starting(q, (i, w) => {
				if (words.size === q.length) hit(words.rank.at(i), 100 + w);
				else pre.add(words.rank.at(i), w, words.size);
			});
			for (const { n, w, size } of pre.rows) hit(n, 70 - Math.min(20, size - q.length) + w);
		}
		const q0 = queries[0];
		if (!off && best.size < limit && q0.length >= 2) {
			const { text, at, n } = this.ownKeys;
			const got = this.common(100);
			for (let p = text.indexOf(q0), i = 0; p >= 0; p = text.indexOf(q0, at[i + 1])) {
				let z = n.length - 1;
				while (i < z) {
					const m = (i + z + 1) >> 1;
					if (at[m] <= p) i = m;
					else z = m - 1;
				}
				if (p > at[i]) got.add(n[i], 0, 0);
			}
			for (const r of got.rows) hit(r.n, 40);
		}
		if (!best.size && off !== 0 && off !== 2) for (const n of this.oneOff(q0)) hit(n, 20, true);
		if (!best.size && off !== 0 && off !== 1) for (const n of this.twoOff(q0)) hit(n, 10, true);
		if (!best.size) return [];
		const { pops } = words;
		const ids = new Map<number, number>();
		const size = (n: number) => {
			let s = ids.get(n);
			if (s === undefined) ids.set(n, (s = words.lemma(n, words.keyOf(n)).length));
			return s;
		};
		const ns = [...best.keys()];
		const rows: { n: number; score: number; fuzzy: boolean }[] = [];
		for (let i = 0; i < ns.length; i += 400) for (const n of ns.slice(i, i + 400).sort((a, b) => a - b)) rows.push({ n, ...best.get(n)! });
		return rows
			.sort((a, b) => b.score - a.score || pops[b.n] - pops[a.n] || size(a.n) - size(b.n))
			.slice(0, limit)
			.map(({ n, score, fuzzy }) => {
				const { id, j } = words.word(n);
				return { id, score, fuzzy, pop: pops[n], j };
			});
	}

	private oneOff(q: string): Set<number> {
		const { words } = this;
		const found = new Set<number>();
		const all = forgiven(q.length) ? spellings(q) : [];
		for (let i = 0; i < all.length; i += 400)
			for (const s of all.slice(i, i + 400).sort(byLetter))
				words.starting(s, (n) => {
					if (words.size > s.length) return true;
					found.add(words.rank.at(n));
				});
		return found;
	}

	private twoOff(q: string): Set<number> {
		const found = new Set<number>();
		if (forgiven(q.length) < 2) return found;
		const { words } = this;
		const add = (i: number) => {
			if (Math.abs(words.size - q.length) <= 2 && mistakes(words.key, q, 2) <= 2) found.add(words.rank.at(i));
		};
		for (const p of startsFor(q)) words.starting(p, add);
		if (found.size) return found;
		const end = q.slice(START);
		words.starting('', (i) => {
			const { letters, size } = words;
			for (let k = 1; k <= end.length; k++) if (letters[size - k] !== end.charCodeAt(end.length - k)) return;
			add(i);
		});
		return found;
	}

	/** Every meaning that searchConcepts can find. */
	conceptIds(): string[] {
		const { places, uses } = this.words;
		return Array.from({ length: uses.total }, (_, t) => places[uses.place[t]].id(uses.at[t]));
	}

	private counts: { docs: number; words: number } | null = null;
	/** How many meanings the language has, and how many words their wordings have. */
	private get about() {
		if (this.counts) return this.counts;
		const { places, uses } = this.words;
		let n = 0;
		places.forEach((p, k) => {
			const { size } = p.terms;
			const turn = uses.turn[k];
			for (let i = 0; i < size.length; i++) if (turn[i] >= 0) n += size[i];
		});
		return (this.counts = { docs: uses.total, words: n });
	}

	/** Meanings whose gloss has every word of the query (the last one as a prefix), the closest first (Okapi BM25, as SQLite's FTS5 counts it). */
	searchConcepts(text: string, limit: number): Record<string, string> {
		const out: Record<string, string> = {};
		const typed = text
			.normalize('NFC')
			.toLowerCase()
			.split(/[^\p{L}\p{N}\u0300-\u036f]+/u)
			.filter(Boolean);
		const parts = typed.flatMap((w, i) => wordsIn(w).map((text, k, all) => ({ text, open: i === typed.length - 1 && k === all.length - 1 })));
		if (!parts.length) return out;
		const { places, uses } = this.words;
		const { docs, words } = this.about;
		// For each word: how often each meaning has it.
		const freq = parts.map(({ text, open }) => {
			const got = new Map<number, number>();
			places.forEach((p, k) => {
				const turn = uses.turn[k];
				p.having(text, open, (i, times) => {
					const t = turn[i];
					if (t >= 0) got.set(t, (got.get(t) ?? 0) + times);
				});
			});
			return got;
		});
		const idf = freq.map((f) => {
			const v = Math.log((docs - f.size + 0.5) / (f.size + 0.5));
			return v <= 0 ? 1e-6 : v;
		});
		const long = words / docs;
		const [k1, b] = [1.2, 0.75];
		const found: { t: number; rank: number }[] = [];
		const least = freq.reduce((a, f) => (f.size < a.size ? f : a));
		for (const t of least.keys()) {
			if (freq.some((f) => !f.has(t))) continue;
			const size = places[uses.place[t]].terms.size[uses.at[t]];
			let score = 0;
			freq.forEach((f, i) => {
				const n = f.get(t)!;
				score += idf[i] * ((n * (k1 + 1)) / (n + k1 * (1 - b + (b * size) / long)));
			});
			found.push({ t, rank: -score });
		}
		found.sort((a, b) => a.rank - b.rank || a.t - b.t);
		for (const { t } of found.slice(0, limit)) {
			const m = places[uses.place[t]];
			out[m.id(uses.at[t])] = m.json(uses.at[t]);
		}
		return out;
	}
}

/** How many different meanings these languages have between them. */
export function countMeanings(all: Lookup[]): number {
	const shared = new Map<Pack, Int32Array[]>();
	const ids = new Set<number | string>();
	let n = 0;
	// Common words' files have all their meanings to themselves, so other files may have the same ones; and languages
	// from different versions of the words each have files of shared meanings of their own.
	const packs = new Map<string, Pack>();
	const another = (p: Pack) => {
		const name = p.head.lang;
		if (!packs.has(name)) packs.set(name, p);
		return packs.get(name) !== p;
	};
	const mixed = all.some(({ words }) => words.pack.head.kind === 'core' || words.places.some((p, k) => k > 0 && another(p.pack)));
	for (const { words } of all)
		words.places.forEach((p, k) => {
			const turn = words.uses.turn[k];
			if (mixed) for (let i = 0; i < p.n; i++) turn[i] >= 0 && ids.add(p.m.names[i] ?? p.number(i));
			else if (!k) n += p.n;
			else shared.set(p.pack, [...(shared.get(p.pack) ?? []), turn]);
		});
	for (const turns of shared.values()) for (let i = 0; i < turns[0].length; i++) if (turns.some((t) => t[i] >= 0)) n++;
	return n + ids.size;
}
