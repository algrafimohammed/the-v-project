import { LOCALES, type Lang } from './i18n';
import { nowIds } from './ids';
import { adjacency, cliques, MAX_GROUP, overlaps, swallows, type Circle } from './canvas';

/**
 * One canvas model for all three screens. Each circle on it is one of three kinds:
 * - w: a word, whose meanings make Venn diagrams with other word circles;
 * - a: a word with a pocket for each meaning, holding the words for it in one other language;
 * - c: a meaning, with its words in every shown language.
 * Only word circles may overlap one another (at most three at a time); the others stand alone.
 */
export type Screen = 'compare' | 'across' | 'meaning' | 'canvas';
export type Kind = 'w' | 'a' | 'c';

export interface Ref {
	kind: Kind;
	/** Entry id for w and a, concept id for c. */
	id: string;
	/** Target language of an a circle. */
	l?: Lang;
}

export interface Item extends Ref {
	uid: string;
	x: number;
	y: number;
	/** User scale of the circle. */
	s: number;
	/** Things linked together share a group id: they move and resize as one. */
	g?: string;
}

export const SCREENS: Screen[] = ['compare', 'across', 'meaning', 'canvas'];

/** The kind of circle each screen adds; the Canvas screen adds whatever is chosen, a word at first. */
export const ADDS: Record<Screen, Kind> = { compare: 'w', across: 'a', meaning: 'c', canvas: 'w' };

/** Path of a screen under the locale, e.g. "across/". */
export const PATHS: Record<Screen, string> = { compare: '', across: 'across/', meaning: 'meaning/', canvas: 'canvas/' };

const isLang = (l: string | null | undefined): l is Lang => !!l && (LOCALES as readonly string[]).includes(l);

/**
 * The ids in one part of an address. A few words have commas of their own ("en:Washington, D.C."), which an
 * address gives like the commas between ids, so a piece that starts no id belongs to the one before it. A word's
 * id starts with its language; a meaning only one word has starts with that word's id and ends after two |.
 */
function idsIn(v: string | null, meanings = false): string[] {
	const ofWord = (id: string | undefined) => !!id && /^[a-z]{2}:/.test(id);
	const out: string[] = [];
	for (const piece of (v ?? '').split(',').filter(Boolean)) {
		const last = out.at(-1);
		if (ofWord(last) && (meanings ? !last!.includes('|') : !ofWord(piece))) out[out.length - 1] += `,${piece}`;
		else out.push(piece);
	}
	return out;
}

/**
 * The circles in a canvas address: "w=" words, "x=" words across ("id~lang"), "c=" meanings.
 * Older addresses still open: "?a=&b=" on compare, and "?w=&l=" (one word across) on the across screen.
 */
export function parseBoard(search: string | Pick<URLSearchParams, 'get' | 'has'>, screen: Screen): Ref[] {
	const seen = new Set<string>();
	return refsIn(typeof search === 'string' ? new URLSearchParams(search) : search, screen).flatMap((was) => {
		const r = { ...was, id: nowIds(was.id) };
		// Two readings of one spelling were two circles: they are one word now.
		if (r.id !== was.id && seen.has(refKey(r))) return [];
		seen.add(refKey(r));
		return [r];
	});
}

function refsIn(p: Pick<URLSearchParams, 'get' | 'has'>, screen: Screen): Ref[] {
	if (screen === 'across' && p.has('l') && p.has('w') && !p.has('x')) {
		const id = idsIn(p.get('w'))[0];
		const l = p.get('l');
		return id ? [{ kind: 'a', id, l: isLang(l) ? l : undefined }] : [];
	}
	const out: Ref[] = [];
	const w = idsIn(p.get('w'));
	if (w.length) out.push(...w.map((id) => ({ kind: 'w' as const, id })));
	else for (const id of [p.get('a'), p.get('b')]) if (id) out.push({ kind: 'w', id });
	for (const v of idsIn(p.get('x'))) {
		const i = v.lastIndexOf('~');
		const id = i > 0 ? v.slice(0, i) : v;
		const l = i > 0 ? v.slice(i + 1) : null;
		out.push({ kind: 'a', id, l: isLang(l) ? l : undefined });
	}
	for (const id of idsIn(p.get('c'), true)) out.push({ kind: 'c', id });
	return out;
}

/** What the tip on an empty canvas offers to try (words for a meaning take theirs from the data). */
export const EXAMPLES: Partial<Record<Screen, Ref[]>> = {
	compare: [{ kind: 'w', id: 'en:eye' }, { kind: 'w', id: 'ar:عين' }],
	canvas: [{ kind: 'w', id: 'en:eye' }, { kind: 'w', id: 'ar:عين' }],
	across: [{ kind: 'a', id: 'ar:عين' }]
};

/** The address of a canvas: words, then words across, then meanings. */
export function boardQuery(refs: Ref[]): string {
	const enc = encodeURIComponent;
	const parts: string[] = [];
	const w = refs.filter((r) => r.kind === 'w');
	const a = refs.filter((r) => r.kind === 'a');
	const c = refs.filter((r) => r.kind === 'c');
	if (w.length) parts.push('w=' + w.map((r) => enc(r.id)).join(','));
	if (a.length) parts.push('x=' + a.map((r) => enc(r.id) + (r.l ? '~' + r.l : '')).join(','));
	if (c.length) parts.push('c=' + c.map((r) => enc(r.id)).join(','));
	return parts.length ? '?' + parts.join('&') : '';
}

/** Circles set anew, with those of the address (`was`) that wait for their word still in their places among them. */
export function withWaiting(next: Ref[], was: Ref[], waits: (r: Ref) => boolean): Ref[] {
	const out = [...next];
	// One word into two languages is two circles, and so is one word twice: the second one of the address is the second one here.
	const same = (x: Ref, r: Ref) => x.kind === r.kind && x.id === r.id && (r.kind !== 'a' || !r.l || !x.l || x.l === r.l);
	const at = (i: number) => {
		let before = was.slice(0, i).filter((x) => same(x, was[i])).length;
		return out.findIndex((x) => same(x, was[i]) && before-- === 0);
	};
	was.forEach((r, i) => {
		if (!waits(r) || at(i) >= 0) return;
		let j = i - 1;
		while (j >= 0 && at(j) < 0) j--;
		out.splice(j < 0 ? 0 : at(j) + 1, 0, r);
	});
	return out;
}

export const refKey = (r: Ref) => `${r.kind}:${r.id}${r.kind === 'a' && r.l ? '~' + r.l : ''}`;

/** Circles in URL order: words, then words across, then meanings, each in the order they were added. */
export function inOrder<T extends Ref>(items: T[]): T[] {
	const rank: Record<Kind, number> = { w: 0, a: 1, c: 2 };
	return items.map((x, i) => ({ x, i })).sort((p, q) => rank[p.x.kind] - rank[q.x.kind] || p.i - q.i).map((p) => p.x);
}

export type Check = 'ok' | 'three' | 'overlap' | 'covered';

/**
 * Whether a layout is allowed: other kinds touch nothing, word circles overlap at most three
 * at a time, and no word circle covers another (each keeps a part of its own).
 */
export function boardCheck(circles: (Circle & { kind: Kind })[]): Check {
	for (const c of circles) {
		if (c.kind === 'w') continue;
		if (circles.some((o) => o.uid !== c.uid && overlaps(c, o))) return 'overlap';
	}
	const words = circles.filter((c) => c.kind === 'w');
	const ok = cliques(
		words.map((c) => c.uid),
		adjacency(words)
	).every((g) => g.length <= MAX_GROUP);
	if (!ok) return 'three';
	for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) if (swallows(words[i], words[j])) return 'covered';
	return 'ok';
}

/**
 * The same rules for the circles being moved or resized only: whatever else on the canvas breaks a rule
 * already (an older layout, a word that grew) never stops a move that has nothing to do with it.
 */
export function moveCheck(circles: (Circle & { kind: Kind })[], moving: Set<string>, within = false): Check {
	const mine = circles.filter((c) => moving.has(c.uid));
	const near = new Set<string>();
	for (const c of mine)
		for (const o of circles) {
			if (o.uid === c.uid || (!within && moving.has(o.uid)) || !overlaps(c, o)) continue;
			if (c.kind !== 'w' || o.kind !== 'w') return 'overlap';
			near.add(o.uid);
		}
	if (!near.size) return 'ok';
	const words = circles.filter((c) => c.kind === 'w' && (near.has(c.uid) || moving.has(c.uid)));
	const groups = cliques(
		words.map((c) => c.uid),
		adjacency(words)
	);
	// Circles moving together keep whatever they already were to one another.
	if (groups.some((g) => g.length > MAX_GROUP && g.some((u) => moving.has(u)) && (within || g.some((u) => !moving.has(u))))) return 'three';
	for (const c of mine) for (const o of words) if (o.uid !== c.uid && (within || !moving.has(o.uid)) && overlaps(c, o) && swallows(c, o)) return 'covered';
	return 'ok';
}

/** A free spot to the right of everything, level with the middle of what is there. */
export function rightOf(circles: Circle[], r: number): { x: number; y: number } {
	if (!circles.length) return { x: 0, y: 0 };
	const right = Math.max(...circles.map((c) => c.x + c.r));
	const top = Math.min(...circles.map((c) => c.y - c.r));
	const bottom = Math.max(...circles.map((c) => c.y + c.r));
	return { x: Math.round(right + r + 90), y: Math.round((top + bottom) / 2) };
}
