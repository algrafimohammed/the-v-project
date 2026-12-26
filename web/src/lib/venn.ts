import type { Entry, Sense } from './types';

/** Tags shown once at the headword instead of on every meaning. */
export const QUIET_TAGS = new Set(['region:msa']);

export function senseTags(s: Sense): string[] {
	const out: string[] = [];
	for (const [cat, values] of Object.entries(s.tags ?? {})) {
		for (const v of values ?? []) {
			const key = `${cat}:${v}`;
			if (!QUIET_TAGS.has(key)) out.push(key);
		}
	}
	return out;
}

export interface OneSide {
	concept: string;
	sense: Sense;
}

export interface BothSides {
	concept: string;
	a: Sense;
	b: Sense;
}

export interface Venn {
	onlyA: OneSide[];
	both: BothSides[];
	onlyB: OneSide[];
	hiddenA: number;
	hiddenB: number;
}

function visible(e: Entry, hidden: Set<string>): Sense[] {
	return e.senses.filter((s) => !senseTags(s).some((t) => hidden.has(t)));
}

/**
 * Splits two words' meanings into the three Venn regions.
 * Hidden tags are removed per side before comparing, so a meaning that is
 * archaic in one word only moves to the other word's region when "archaic" is hidden.
 */
export function computeVenn(a: Entry, b: Entry, hidden: Set<string> = new Set()): Venn {
	const va = visible(a, hidden);
	const vb = visible(b, hidden);
	const bByConcept = new Map(vb.map((s) => [s.concept, s]));
	const aConcepts = new Set(va.map((s) => s.concept));
	return {
		onlyA: va.filter((s) => !bByConcept.has(s.concept)).map((s) => ({ concept: s.concept, sense: s })),
		both: va
			.filter((s) => bByConcept.has(s.concept))
			.map((s) => ({ concept: s.concept, a: s, b: bByConcept.get(s.concept)! })),
		onlyB: vb.filter((s) => !aConcepts.has(s.concept)).map((s) => ({ concept: s.concept, sense: s })),
		hiddenA: a.senses.length - va.length,
		hiddenB: b.senses.length - vb.length
	};
}

/** Tag keys present on either word, for the filter. */
export function tagsInUse(...entries: Entry[]): string[] {
	const set = new Set<string>();
	for (const e of entries) for (const s of e.senses) for (const t of senseTags(s)) set.add(t);
	return [...set].sort();
}
