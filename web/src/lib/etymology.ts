/**
 * Etymology trees (plan section 11): the data the build writes under data/ety/<version>/ and
 * the layout of one tree on the Canvas screen.
 *
 * A tree grows upwards: today's word sits at the bottom, each step back in time one row higher,
 * and the oldest form the dictionary records (the root) at the top. Arrows point from the older
 * form to the newer one and carry how the word passed between them. Other words of the user's
 * languages that share a form hang from it, folded into one dotted "more" pill until opened.
 */
import { bucketOf } from './db/pack';
import type { Lang } from './i18n';
import { Recent } from './recent';

/** Kinds of step, as the build writes them (pipeline/wordpipe/etymology.py KINDS). */
export const STEP_KINDS = ['inh', 'bor', 'lbor', 'calque', 'formed', 'short', 'der', 'root', 'infl', 'form'] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** An earlier form: language code, written form, romanization, gloss, uncertain, its own steps, app word id. */
export interface EtyForm {
	l: string;
	t: string;
	r?: string;
	g?: string;
	/** The verb this is a stem of: در of دریدن is written like "door", but means what the verb does. */
	b?: string;
	u?: 1;
	e?: EtyStep[];
	i?: string;
	/** 1 when its earlier steps come from its own entry, not the word's. */
	x?: 1;
}
export interface EtyStep {
	k: string[];
	n: EtyForm[];
	u?: 1;
	/** Where the step comes from, when it isn't Wiktionary. */
	s?: string;
}
/** One of a word's trees (a word can have several, one per etymology): parts of speech, steps. */
export interface EtyTree {
	p: string[];
	e: EtyStep[];
}

export interface EtyManifest {
	version: string;
	words: number;
	tb: { count: number };
	kin: { count: number };
	gl?: { count: number };
	st?: { count: number };
}

/** Sources of etymologies other than Wiktionary: the short credit shown beside a tree, and the full one. */
export const ETY_SOURCES: Record<string, { short: string; full: string }> = {
	pianigiani1907: { short: 'Pianigiani, 1907', full: 'Ottorino Pianigiani, Vocabolario etimologico della lingua italiana, 1907' }
};

export const formKey = (l: string, t: string) => `${l}|${t.normalize('NFC')}`;
/** The key a form's meanings and family are kept under (pipeline/wordpipe/etymology.py node_key). */
export const keyOf = (f: Pick<EtyForm, 'l' | 't' | 'b'>) => formKey(f.l, f.b ?? f.t);

/**
 * How an earlier form is looked up: letters and digits alone, without marks, so "polio" finds poliō and
 * "pel" finds *pel-. The build makes the same key (pipeline/wordpipe/publish.py step_key).
 */
export const stepKey = (text: string) =>
	text
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]/gu, '');

/**
 * The id of a tree that starts from an earlier form and not from one of the app's words: "~", its language,
 * the form, and a word whose tree has it (none for an Arabic root, which the word lists know).
 */
export const stepId = (l: string, t: string, word = '') => `~${l}|${t}|${word}`;
export function stepOfId(id: string): { l: string; t: string; word: string } | null {
	if (!id.startsWith('~')) return null;
	const [l, t, word = ''] = id.slice(1).split('|');
	return l && t ? { l, t, word } : null;
}
/** Whether a tree's word is an Arabic root on its own. */
export const isRootId = (id: string) => {
	const s = stepOfId(id);
	return !!s && s.l === 'ar' && !s.word;
};

/** An earlier form as the search shows it. */
export interface StepHit {
	l: string;
	t: string;
	/** A word whose tree has it. */
	word: string;
	/** How many trees have it. */
	n: number;
	r?: string;
	g?: string;
	/** Every meaning the dictionary gives it is marked offensive. */
	rude?: boolean;
}

const none = (): Record<string, unknown> => ({});

/** The site doesn't have this file, or has it no more. */
export class Gone extends Error {}

/** Fetches the build's files once each. Every file asked for exists, so any other answer is a failure, and the next time asks again. */
export class EtymologySource {
	private files = new Recent<Promise<Record<string, unknown>>>(150);
	constructor(
		private base: () => string,
		private manifest: () => EtyManifest | undefined,
		private fetcher: typeof fetch = (...a) => fetch(...a),
		/** Called when a file is gone: reads the manifest again, as the site may have a newer one. */
		private moved: () => Promise<unknown> = () => Promise.resolve()
	) {}

	get available(): boolean {
		return !!this.manifest();
	}

	private async file(at: (m: EtyManifest) => string): Promise<Record<string, unknown>> {
		const m = this.manifest();
		if (!m) return {};
		try {
			return await this.read(m, at(m));
		} catch (e) {
			if (!(e instanceof Gone)) throw e;
			if (this.manifest()?.version === m.version) await this.moved();
			const now = this.manifest();
			if (now?.version === m.version) throw e;
			return now ? this.read(now, at(now)) : {};
		}
	}

	private read(m: EtyManifest, path: string): Promise<Record<string, unknown>> {
		const url = `${this.base()}/data/ety/${m.version}/${path}`;
		let p = this.files.get(url);
		if (!p) {
			p = this.fetcher(url).then((r) => {
				if (r.status === 404) throw new Gone();
				if (!r.ok) throw new Error(String(r.status));
				return r.json();
			});
			p.catch(() => this.files.delete(url));
			this.files.set(url, p);
		}
		return p;
	}

	/** A word's trees; none when the dictionary records no earlier forms. Throws when they can't be reached: that is not having none. */
	async trees(wordId: string): Promise<EtyTree[]> {
		const b = await this.file((m) => `tb/${bucketOf(wordId, m.tb.count)}.json`);
		return (b[wordId] as EtyTree[] | undefined) ?? [];
	}

	/** Reads the trees of words the person may ask about next, about 10 KB each, unless the browser is told to save data. */
	early(wordIds: string[]) {
		if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
		for (const id of wordIds) this.trees(id).catch(() => {});
	}

	/** The app's words that have this earlier form in their trees (or are it). */
	async kin(key: string): Promise<string[]> {
		const b = await this.file((m) => `kin/${bucketOf(key, m.kin.count)}.json`).catch(none);
		return (b[key] as string[] | undefined) ?? [];
	}

	/** A form's meanings (key: formKey, or formKey#pos for a word of the app with that part of speech). */
	async meanings(key: string): Promise<Meanings | undefined> {
		if (!this.manifest()?.gl) return undefined;
		const b = await this.file((m) => `gl/${bucketOf(key, m.gl?.count ?? 1)}.json`).catch(none);
		return b[key] as Meanings | undefined;
	}

	/**
	 * The earlier forms, of any language, that start as `text` does: an exact one first, then those in most trees.
	 * As many as `limit` beside the offensive ones, so that the list is as long without those.
	 */
	async steps(text: string, limit = 8): Promise<StepHit[]> {
		const key = stepKey(text);
		if (!key || !this.manifest()?.st) return [];
		// Three letters as the build counts them: a letter of an old script can take two places in a string.
		const three = [...key].slice(0, 3).join('');
		const b = await this.file((m) => `st/${bucketOf(three, m.st?.count ?? 1)}.json`).catch(none);
		const rows = (b[three] as [string, string, string, number, (string | 0)?, string?, 1?][] | undefined) ?? [];
		const got = rows.flatMap(([l, t, word, n, r, g, rude]) => {
			const keys = [stepKey(t), ...(r ? [stepKey(r)] : [])];
			return keys.some((k) => k.startsWith(key)) ? [{ l, t, word, n, ...(r ? { r } : {}), ...(g ? { g } : {}), ...(rude ? { rude: true } : {}), whole: keys.includes(key) }] : [];
		});
		let clean = 0;
		return got.sort((a, b) => Number(b.whole) - Number(a.whole) || b.n - a.n).filter((x) => clean < limit && (x.rude || ++clean)).map(({ whole: _, ...x }) => x);
	}

	/** An earlier form with the steps before it, as a word's tree has it. */
	async form(id: string): Promise<EtyForm | null> {
		const s = stepOfId(id);
		if (!s) return null;
		const own: EtyForm = { l: s.l, t: s.t };
		if (!s.word) return own;
		let best: EtyForm | null = null;
		const look = (steps: EtyStep[]) => {
			for (const st of steps)
				for (const f of st.n) {
					if (f.l === s.l && f.t === s.t && (!best || (f.e?.length ?? 0) > (best.e?.length ?? 0))) best = f;
					look(f.e ?? []);
				}
		};
		for (const t of await this.trees(s.word)) look(t.e);
		return best ?? own;
	}

	async names(): Promise<Record<string, string>> {
		return (await this.file(() => 'names.json').catch(none)) as Record<string, string>;
	}
}

/** Making one is slow, and a tree asks for hundreds of names. */
const NAMES = new Map<string, Intl.DisplayNames>();
/** A language's name in the reader's language when the browser knows the code, else Wiktionary's English name. */
export function languageName(code: string, locale: string, english: Record<string, string>): string {
	if (/^[a-z]{2,3}$/.test(code)) {
		try {
			if (!NAMES.has(locale)) NAMES.set(locale, new Intl.DisplayNames([locale], { type: 'language', fallback: 'none' }));
			const n = NAMES.get(locale)!.of(code);
			if (n && n !== code) return n;
		} catch {
			/* not a code the browser knows */
		}
	}
	return english[code] ?? code;
}

/* ---- The user's own copy of a tree, and the layout ---- */

/** What the user changed on one tree on the canvas; the tree itself is copied in at spawn. */
export interface EtyState {
	/** The word, e.g. "fa:مغازه", or an earlier form or a root of its own (stepId). */
	word: string;
	/** Its language: one of the app's, or any other for an earlier form. */
	lang: string;
	/** For an earlier form: how it is read, and what else the dictionary says of it. */
	form?: EtyForm;
	/** The word as shown. */
	title: string;
	/** The word's trees as they were when the user put it on the canvas: their own copy. */
	trees: EtyTree[];
	/** Which of them is shown. */
	n?: number;
	/** Nodes whose earlier steps are folded (or, for a deep branch, unfolded). */
	fold?: Record<string, boolean>;
	/** "More" pills the user opened. */
	open?: string[];
	/** Arrows the user deleted. */
	cut?: string[];
	/** Arrows the user pulled off (head at a point) or joined to another form (to). */
	moved?: Record<string, { x: number; y: number } | { to: string }>;
	/** Size, 1 = as built. */
	s?: number;
}

export type NodeKind = 'word' | 'form' | 'root' | 'stub' | 'more' | 'kin' | 'skip';
export interface LNode {
	id: string;
	kind: NodeKind;
	x: number;
	y: number;
	w: number;
	h: number;
	form?: EtyForm;
	/** For a stub: how many earlier steps are folded. For a more pill: how many words. */
	count?: number;
	/** For a kin word: its id. */
	word?: string;
	/** True for the oldest form on its branch, or an Arabic root. */
	oldest?: boolean;
	/** Deepest branch is folded here by default. */
	folded?: boolean;
}
export interface LEdge {
	/** The newer form's id, plus the older's: one arrow per step. */
	id: string;
	from: string;
	to: string;
	kinds: string[];
	uncertain: boolean;
	/** Dotted: a folded path or a kin word. */
	dotted: boolean;
}
export interface Layout {
	nodes: LNode[];
	edges: LEdge[];
	w: number;
	h: number;
}

/** How deep a branch shows before it folds by default. */
export const DEFAULT_DEPTH = 6;
const ROW = 96;
const GAP = 22;
const NODE_H = 54;
/** Height of one more line in a box (a meaning). */
const EXTRA_LINE = 16;
const PAD = 16;
const STUB_W = 170;
/** Between the steps of a branch in the box style: room for the arrow and what it says. */
const LANE_GAP = 96;

/** Rough width of a form's box from its text, so layout needs no measuring. */
export function boxWidth(lines: string[]): number {
	// The first line is the form in a larger type; the rest are small.
	const longest = Math.max(...lines.map((s, i) => [...s].length * (i ? 0.72 : 1)), 4);
	return Math.min(260, Math.max(96, longest * 9.8 + 30));
}

export interface Shown {
	/** The word's own form at the bottom. */
	word: EtyForm;
	tree: EtyTree;
	/** For each earlier form's key, the kin words to hang from it (already filtered and without repeats). */
	kin?: Record<string, { id: string; label: string }[]>;
	fold?: Record<string, boolean>;
	open?: string[];
	label: (f: EtyForm) => string[];
	/** What a form's box holds under its two lines (its meanings): how many lines of text, and how wide. */
	extra?: (f: EtyForm) => { lines: number; w: number };
	/** For each earlier form's key, the words that grew from it, each with the steps between. */
	branches?: Record<string, Branch[]>;
	/** Branches drawn with every step; otherwise only the end word, with "…" for the steps between until opened. */
	full?: boolean;
}

/**
 * How many steps of a branch are behind its "…": those before the step it was folded at. Folded at 0,
 * every step shows; a branch nobody touched shows its end word only, or everything with `full`.
 */
export function hiddenSteps(lane: string, steps: number, sh: Pick<Shown, 'fold' | 'open' | 'full'>): number {
	for (let i = 0; i < steps; i++) if (sh.fold?.[`${lane}~${i}`]) return i;
	return sh.full || sh.open?.includes(`${lane}~`) ? 0 : steps - 1;
}
/** The folds of a tree after one of its branches is folded at a step (0 opens it). */
export function foldLane(fold: Record<string, boolean> | undefined, lane: string, at: number): Record<string, boolean> {
	const out = Object.fromEntries(Object.entries(fold ?? {}).filter(([k]) => !k.startsWith(`${lane}~`)));
	out[`${lane}~${at}`] = true;
	return out;
}
/** The branch a node belongs to and its place in it, when it is one of a branch's steps. */
export function laneOf(id: string): { lane: string; at: number } | null {
	const m = /^(.*>\d+)\.(\d+)$/.exec(id);
	return m ? { lane: m[1], at: +m[2] } : null;
}

/** Count of the forms behind a node (to say "3 earlier steps"). */
function behind(f: EtyForm): number {
	let n = 0;
	for (const s of f.e ?? []) for (const x of s.n) n += 1 + behind(x);
	return n;
}

/**
 * Places a tree: the word at the bottom, older forms above. Each node's x centres over the
 * nodes that came from it; kin pills sit in a lane on the right of the tree.
 */
export function layoutTree(sh: Shown): Layout {
	type T = { id: string; form: EtyForm; kind: NodeKind; depth: number; kids: { t: T; step: EtyStep }[]; w: number; h: number; sub: number; stub?: number; folded?: boolean };
	const fold = sh.fold ?? {};
	let maxDepth = 0;
	// Each depth's row is as tall as its tallest box.
	const rowH: number[] = [];
	const build = (id: string, form: EtyForm, depth: number, kind: NodeKind, seen: Set<string>, opened = false): T => {
		const lines = sh.label(form);
		const more = sh.extra?.(form) ?? { lines: 0, w: 0 };
		const t: T = { id, form, kind, depth, kids: [], w: Math.max(boxWidth(lines), more.w), h: NODE_H + more.lines * EXTRA_LINE, sub: 0 };
		rowH[depth] = Math.max(rowH[depth] ?? NODE_H, t.h);
		maxDepth = Math.max(maxDepth, depth);
		const n = behind(form);
		// Deep branches fold by default, unless only a step or two would be hidden.
		const byDefault = !opened && depth >= DEFAULT_DEPTH && n > 2;
		const isFolded = n > 0 && (fold[id] ?? byDefault);
		if (isFolded) {
			t.stub = n;
			t.folded = true;
			maxDepth = Math.max(maxDepth, depth + 1);
			return t;
		}
		(form.e ?? []).forEach((st, si) =>
			st.n.forEach((f, fi) => {
				const key = keyOf(f);
				if (seen.has(key) && f.t) return; // a loop in the record: stop it
				const kind: NodeKind = st.k.includes('root') ? 'root' : 'form';
				// Unfolded by the user: everything behind it shows.
				t.kids.push({ t: build(`${id}.${si}.${fi}`, f, depth + 1, kind, new Set([...seen, key]), opened || fold[id] === false), step: st });
			})
		);
		return t;
	};
	const top = build('w', sh.word, 0, 'word', new Set([keyOf(sh.word)]));

	// Widths: a node is as wide as its box or the nodes above it, whichever is wider.
	const measure = (t: T): number => {
		const kids = t.kids.reduce((a, k) => a + measure(k.t), 0) + Math.max(0, t.kids.length - 1) * GAP;
		const stub = t.stub ? STUB_W : 0;
		t.sub = Math.max(t.w, kids, stub);
		return t.sub;
	};
	measure(top);

	const nodes: LNode[] = [];
	const edges: LEdge[] = [];
	// Rows from the top (the oldest forms) down to the word, each as tall as its tallest box.
	const ys: number[] = [];
	let yy = PAD;
	for (let d = maxDepth; d >= 0; d--) {
		ys[d] = yy;
		yy += (rowH[d] ?? NODE_H) + ROW - NODE_H;
	}
	const yOf = (depth: number) => ys[depth] ?? PAD;
	const place = (t: T, left: number) => {
		const cx = left + t.sub / 2;
		const oldest = t.kind === 'root' || (!t.kids.length && !t.stub && t.kind !== 'word');
		nodes.push({ id: t.id, kind: oldest && t.kind === 'form' ? 'root' : t.kind, x: cx - t.w / 2, y: yOf(t.depth), w: t.w, h: t.h, form: t.form, oldest, folded: t.folded });
		if (t.stub) {
			const sid = `${t.id}~`;
			nodes.push({ id: sid, kind: 'stub', x: cx - STUB_W / 2, y: yOf(t.depth + 1) + 8, w: STUB_W, h: 38, count: t.stub });
			edges.push({ id: sid, from: sid, to: t.id, kinds: [], uncertain: false, dotted: true });
		}
		const kidsW = t.kids.reduce((a, k) => a + k.t.sub, 0) + Math.max(0, t.kids.length - 1) * GAP;
		let x = cx - kidsW / 2;
		for (const k of t.kids) {
			place(k.t, x);
			edges.push({ id: k.t.id, from: k.t.id, to: t.id, kinds: k.step.k, uncertain: !!(k.step.u || k.t.form.u), dotted: false });
			x += k.t.sub + GAP;
		}
	};
	place(top, PAD);

	// Kin: a column on the right of the tree, each pill level with its form, pushed down
	// below an opened list above it.
	const kin = sh.kin ?? {};
	const open = new Set(sh.open ?? []);
	const forms = nodes.filter((n) => n.kind === 'form' || n.kind === 'root' || n.kind === 'word').sort((a, b) => a.y - b.y || a.x - b.x);
	const right = Math.max(...nodes.map((n) => n.x + n.w)) + GAP * 3;
	let bottom = 0;
	for (const n of forms) {
		const key = keyOf(n.form!);
		const words = kin[key];
		const lanes = sh.branches?.[key] ?? [];
		if (!words?.length && !lanes.length) continue;
		const pid = `${n.id}+`;
		let y = Math.max(n.y + 10, bottom);
		// The words that grew from this form: a row each, its steps from left to right.
		lanes.forEach((b, bi) => {
			const lane = `${n.id}>${bi}`;
			const from = hiddenSteps(lane, b.path.length, sh);
			const boxes = b.path.map((p) => {
				const more = sh.extra?.(p.form) ?? { lines: 0, w: 0 };
				return { w: Math.max(boxWidth(sh.label(p.form)), more.w), h: NODE_H + more.lines * EXTRA_LINE };
			});
			const h = Math.max(...boxes.slice(from).map((x) => x.h));
			let x = right;
			let prev = n.id;
			if (from > 0) {
				nodes.push({ id: `${lane}~`, kind: 'skip', x, y: y + h / 2 - 17, w: SKIP_W, h: 34, count: from, word: b.id });
				edges.push({ id: `${lane}~`, from: prev, to: `${lane}~`, kinds: [], uncertain: false, dotted: true });
				prev = `${lane}~`;
				x += SKIP_W + LANE_GAP;
			}
			b.path.forEach((p, i) => {
				if (i < from) return;
				const id = `${lane}.${i}`;
				const last = i === b.path.length - 1;
				nodes.push({ id, kind: last ? 'kin' : 'form', x, y: y + (h - boxes[i].h) / 2, w: boxes[i].w, h: boxes[i].h, form: p.form, word: last ? b.id : undefined });
				const direct = i > 0 || from === 0;
				edges.push({ id, from: prev, to: id, kinds: i > from || direct && from === 0 ? p.kinds : [], uncertain: !!(p.u || p.form.u), dotted: i === from && from > 0 });
				prev = id;
				x += boxes[i].w + LANE_GAP;
			});
			y += h + 14;
		});
		bottom = y;
		if (!words?.length) continue;
		const lw = Math.max(200, ...words.map((k) => boxWidth([k.label]) + 70));
		nodes.push({ id: pid, kind: 'more', x: right, y, w: lw, h: 34, count: words.length });
		edges.push({ id: pid, from: n.id, to: pid, kinds: [], uncertain: false, dotted: true });
		y += 34 + 8;
		if (open.has(pid)) {
			// Listed under the pill, which already joins them to the form; a long list in columns.
			const cols = words.length <= 10 ? 1 : Math.min(12, Math.ceil(Math.sqrt(words.length / 2.5)));
			const per = Math.ceil(words.length / cols);
			words.forEach((k, i) => {
				const kid = `${pid}${i}`;
				const c = Math.floor(i / per);
				nodes.push({ id: kid, kind: 'kin', x: right + 24 + c * lw, y: y + (i % per) * 42, w: lw - 24, h: 36, word: k.id });
			});
			y += per * 42;
		}
		bottom = y + 4;
	}
	const w = Math.max(...nodes.map((n) => n.x + n.w)) + PAD;
	const h = Math.max(...nodes.map((n) => n.y + n.h)) + PAD;
	return { nodes, edges, w, h };
}

/**
 * The kin to hang from each earlier form: words of the shown languages, each under the
 * nearest form it shares with this word, leaving out the word itself and words already in the tree.
 */
export function assignKin(forms: { key: string; depth: number }[], kinOf: Record<string, string[]>, self: string, inTree: Set<string>, keep: (id: string) => boolean): Record<string, string[]> {
	const taken = new Set([self, ...inTree]);
	const out: Record<string, string[]> = {};
	for (const f of [...forms].sort((a, b) => a.depth - b.depth)) {
		const got = (kinOf[f.key] ?? []).filter((id) => !taken.has(id) && keep(id));
		got.forEach((id) => taken.add(id));
		if (got.length) out[f.key] = got;
	}
	return out;
}

/** Every earlier form of a tree with how many steps back it is. */
export function formsOf(steps: EtyStep[], depth = 1, out: { key: string; depth: number; form: EtyForm }[] = []) {
	for (const s of steps)
		for (const f of s.n) {
			if (f.t) out.push({ key: keyOf(f), depth, form: f });
			formsOf(f.e ?? [], depth + 1, out);
		}
	return out;
}

/** Where an arrow's ends sit: from the top middle of the newer box to the bottom middle of the older one. */
export function arrowEnds(from: LNode, to: LNode): { x1: number; y1: number; x2: number; y2: number } {
	// "from" is the older form (above); the arrow ends at the newer one (below).
	if (to.kind === 'more' || to.kind === 'kin' || to.kind === 'skip' || laneOf(to.id)) return { x1: from.x + from.w, y1: from.y + from.h / 2, x2: to.x, y2: to.y + to.h / 2 };
	return { x1: from.x + from.w / 2, y1: from.y + from.h, x2: to.x + to.w / 2, y2: to.y };
}

/* ---- Meanings of the forms (data/ety/<version>/gl) ---- */

/** A form's meanings, as Wiktionary gives them; a final 1 means they only say what form it is. */
export type Meanings = (string | 1)[];
export const glossesOf = (m: Meanings | undefined): { list: string[]; formOf: boolean } => ({
	list: (m ?? []).filter((x): x is string => typeof x === 'string'),
	formOf: !!m?.includes(1)
});

/* ---- The circle style: the tree laid out sideways, each step a circle ---- */

/** A word of the shown languages reached from an earlier form, with the steps between. */
export interface Branch {
	/** The word's id, e.g. "it:zucchero". */
	id: string;
	/** The forms after the shared one, newest last (the word itself is last), each with the kinds of its step. */
	path: { form: EtyForm; kinds: string[]; /** The dictionary isn't sure of this step. */ u?: 1 }[];
}

export interface CircleShown extends Shown {
	/** For each earlier form's key, words that share it but are not drawn as branches. */
	kin?: Record<string, { id: string; label: string }[]>;
	/** A circle's radius from its form. */
	radius: (f: EtyForm, key: string) => number;
}

/** Width of the "…" that stands for a branch's hidden steps. */
const SKIP_W = 64;

/** A long list of words opens as a block of columns, wider than tall, not one endless column. */
const LIST_COL = STUB_W + 16 + 10;
function listBox(n: number): { cols: number; per: number } {
	const cols = n <= 10 ? 1 : Math.min(12, Math.ceil(Math.sqrt(n / 2.5)));
	return { cols, per: Math.ceil(n / cols) };
}

const COL_GAP = 92;
const ROW_GAP = 34;
const BAND_GAP = 46;

/** The path from a word back to an earlier form in one of its trees: [the word's own step, …, the form]. */
export function pathTo(steps: EtyStep[], key: string, seen = new Set<string>()): Branch['path'] | null {
	for (const st of steps)
		for (const f of st.n) {
			if (!f.t) continue;
			const k = keyOf(f);
			if (seen.has(k)) continue;
			const own = { form: f, kinds: st.k, ...(st.u ? { u: 1 as const } : {}) };
			if (k === key) return [own];
			const deeper = pathTo(f.e ?? [], key, new Set([...seen, k]));
			if (deeper) return [own, ...deeper];
		}
	return null;
}

/**
 * The branch from a shared form to a word that has it in its tree: the forms between, oldest first,
 * each arrow carrying its own step's kinds. When the word's way back passes through the shown word
 * itself (`isSelf`), the word grew from it: the branch then leaves the shown word instead (at: "self").
 */
export function branchOf(id: string, word: EtyForm, trees: EtyTree[], key: string, isSelf: (f: EtyForm) => boolean): { at: string | 'self'; branch: Branch } | null {
	for (const t of trees) {
		const p = pathTo(t.e, key);
		if (!p) continue;
		// p: [newest earlier form, …, the shared form]; p[i].kinds say how forms[i] came from forms[i + 1].
		const forms = [word, ...p.map((x) => x.form)];
		const j = p.findIndex((x) => isSelf(x.form));
		const from = j >= 0 ? j : p.length - 1;
		const path: Branch['path'] = [];
		for (let i = from; i >= 0; i--) path.push({ form: forms[i], kinds: p[i].kinds, ...(p[i].u ? { u: 1 as const } : {}) });
		return { at: j >= 0 ? 'self' : key, branch: { id, path } };
	}
	return null;
}

/** True when a branch is drawn rather than listed: shorter ways first, then fewer of one language. */
export function pickBranches(all: Branch[], max = 3, each = 2): Branch[] {
	const sorted = [...all].sort((a, b) => a.path.length - b.path.length || a.id.localeCompare(b.id));
	const out: Branch[] = [];
	const langs = new Map<string, number>();
	// One branch per first step: "aminozucchero" goes through "zucchero", which is drawn already.
	const firsts = new Set<string>();
	for (const b of sorted) {
		const l = b.id.slice(0, 2);
		const first = b.path[0] ? keyOf(b.path[0].form) : b.id;
		if ((langs.get(l) ?? 0) >= each || firsts.has(first)) continue;
		firsts.add(first);
		out.push(b);
		langs.set(l, (langs.get(l) ?? 0) + 1);
		if (out.length >= max) break;
	}
	return out;
}

/** The single chain behind a form, oldest last, when nothing branches; else null. */
function chainBehind(f: EtyForm): EtyForm[] | null {
	const out: EtyForm[] = [];
	let cur = f;
	for (;;) {
		const st = cur.e ?? [];
		if (!st.length) return out;
		if (st.length > 1 || st[0].n.length > 1) return null;
		cur = st[0].n[0];
		out.push(cur);
	}
}

/**
 * Places a tree sideways: the oldest form on the left, today's word on the right (mirrored for
 * right-to-left reading by the caller). Each step is a circle; a node's older forms sit in the
 * column to its left, centred on it. Words of the shown languages that share an earlier form
 * leave it as branches in lanes below the tree, each step one column further right.
 * A folded form keeps its oldest form in view, with the steps between behind one dotted pill.
 */
export function layoutCircles(sh: CircleShown): Layout {
	type T = { id: string; form: EtyForm; kind: NodeKind; depth: number; kids: { t: T; step: EtyStep }[]; r: number; sub: number; stub?: number; folded?: boolean; tail?: EtyForm };
	const fold = sh.fold ?? {};
	let maxDepth = 0;
	const R = (f: EtyForm) => sh.radius(f, keyOf(f));
	const build = (id: string, form: EtyForm, depth: number, kind: NodeKind, seen: Set<string>, opened = false): T => {
		const t: T = { id, form, kind, depth, kids: [], r: R(form), sub: 0 };
		maxDepth = Math.max(maxDepth, depth);
		const n = behind(form);
		const byDefault = !opened && depth >= CIRCLE_DEPTH && n > 2;
		if (n > 0 && (fold[id] ?? byDefault)) {
			t.folded = true;
			const chain = chainBehind(form);
			// The oldest form stays in view when the steps between are one plain chain.
			if (chain && chain.length > 1) {
				t.stub = chain.length - 1;
				t.tail = chain[chain.length - 1];
				maxDepth = Math.max(maxDepth, depth + 2);
			} else {
				t.stub = n;
				maxDepth = Math.max(maxDepth, depth + 1);
			}
			return t;
		}
		(form.e ?? []).forEach((st, si) =>
			st.n.forEach((f, fi) => {
				const key = keyOf(f);
				if (seen.has(key) && f.t) return;
				const k: NodeKind = st.k.includes('root') ? 'root' : 'form';
				t.kids.push({ t: build(`${id}.${si}.${fi}`, f, depth + 1, k, new Set([...seen, key]), opened || fold[id] === false), step: st });
			})
		);
		return t;
	};
	const top = build('w', sh.word, 0, 'word', new Set([keyOf(sh.word)]));
	const own = sh.branches?.[keyOf(sh.word)] ?? [];
	if (!top.kids.length && !top.stub && own.length >= RING_FROM && own.every((b) => b.path.length === 1)) return ringOf(sh, own, top.r, R);

	// Column widths: the widest circle at each depth.
	const colW = new Array(maxDepth + 1).fill(STUB_W / 2);
	const note = (t: T) => {
		colW[t.depth] = Math.max(colW[t.depth], t.r);
		if (t.tail) colW[t.depth + 2] = Math.max(colW[t.depth + 2], R(t.tail));
		t.kids.forEach((k) => note(k.t));
	};
	note(top);
	// x of each depth's centre, depth 0 (the word) on the right.
	const cx: number[] = [];
	let x = PAD;
	for (let d = maxDepth; d >= 0; d--) {
		x += colW[d];
		cx[d] = x;
		x += colW[d] + COL_GAP;
	}

	// Heights: a node is as tall as its circle or the nodes it came from, whichever is taller.
	const measure = (t: T): number => {
		const kids = t.kids.reduce((a, k) => a + measure(k.t), 0) + Math.max(0, t.kids.length - 1) * ROW_GAP;
		t.sub = Math.max(t.r * 2, kids, t.tail ? R(t.tail) * 2 : 0);
		return t.sub;
	};
	measure(top);

	const nodes: LNode[] = [];
	const edges: LEdge[] = [];
	const circle = (id: string, kind: NodeKind, cxx: number, cy: number, r: number, extra: Partial<LNode>) =>
		nodes.push({ id, kind, x: cxx - r, y: cy - r, w: r * 2, h: r * 2, ...extra });
	const place = (t: T, top0: number) => {
		const cy = top0 + t.sub / 2;
		const oldest = t.kind === 'root' || (!t.kids.length && !t.stub && t.kind !== 'word');
		circle(t.id, oldest && t.kind === 'form' ? 'root' : t.kind, cx[t.depth], cy, t.r, { form: t.form, oldest, folded: t.folded });
		if (t.stub) {
			const sid = `${t.id}~`;
			nodes.push({ id: sid, kind: 'stub', x: cx[t.depth + 1] - STUB_W / 2, y: cy - 19, w: STUB_W, h: 38, count: t.stub });
			edges.push({ id: sid, from: sid, to: t.id, kinds: [], uncertain: false, dotted: true });
			if (t.tail) {
				const tid = `${t.id}^`;
				circle(tid, 'root', cx[t.depth + 2], cy, R(t.tail), { form: t.tail, oldest: true });
				edges.push({ id: tid, from: tid, to: sid, kinds: [], uncertain: false, dotted: true });
			}
		}
		const kidsH = t.kids.reduce((a, k) => a + k.t.sub, 0) + Math.max(0, t.kids.length - 1) * ROW_GAP;
		let y = cy - kidsH / 2;
		for (const k of t.kids) {
			place(k.t, y);
			edges.push({ id: k.t.id, from: k.t.id, to: t.id, kinds: k.step.k, uncertain: !!(k.step.u || k.t.form.u), dotted: false });
			y += k.t.sub + ROW_GAP;
		}
	};
	place(top, PAD);

	// Branches: lanes under the tree. Each starts one column right of its form and runs right;
	// lanes whose spans don't meet share a row.
	const branches = sh.branches ?? {};
	const kin = sh.kin ?? {};
	const open = new Set(sh.open ?? []);
	const forms = nodes.filter((n) => (n.kind === 'form' || n.kind === 'root' || n.kind === 'word') && n.form && !n.id.endsWith('^'));
	const treeBottom = Math.max(...nodes.map((n) => n.y + n.h));
	type Lane = { from: LNode; items: (Branch['path'][number] & { word?: string })[]; hidden: number; x0: number; x1: number; h: number; id: string };
	const lanes: Lane[] = [];
	const depthOf = (n: LNode) => cx.findIndex((c) => Math.abs(c - (n.x + n.w / 2)) < 1);
	// The words that grew from the word itself come first: nothing stands between it and them.
	for (const n of forms.sort((a, b) => Number(b.kind === 'word') - Number(a.kind === 'word') || a.x - b.x || a.y - b.y)) {
		const key = keyOf(n.form!);
		const d = depthOf(n);
		(branches[key] ?? []).forEach((b, bi) => {
			const items = b.path.map((p, i) => ({ ...p, word: i === b.path.length - 1 ? b.id : undefined }));
			const hidden = hiddenSteps(`${n.id}>${bi}`, items.length, sh);
			// Each step stands clear of the one before it, however large their circles are.
			const x0 = n.x + n.w + COL_GAP;
			const xe = x0 + (hidden ? SKIP_W + COL_GAP : 0) + items.slice(hidden).reduce((a, it) => a + R(it.form) * 2 + COL_GAP, 0);
			const h = Math.max(...items.slice(hidden).map((it) => R(it.form))) * 2;
			lanes.push({ from: n, items, hidden, x0, x1: xe, h, id: `${n.id}>${bi}` });
		});
		const extra = kin[key];
		if (extra?.length) {
			// An opened list has a row as tall and as wide as it is, so nothing else lies on it.
			const x0 = (d - 1 >= 0 ? cx[d - 1] : cx[0]) - STUB_W / 2;
			const box = open.has(`${n.id}+`) ? listBox(extra.length) : null;
			lanes.push({ from: n, items: [], hidden: 0, x0, x1: x0 + Math.max(STUB_W + 40, box ? 24 + box.cols * LIST_COL : 0), h: box ? 34 + 8 + box.per * 40 : 34, id: `${n.id}+` });
		}
	}
	// Pack lanes into rows above and below the tree, nearest rows first, so a branch stays close
	// to the form it leaves. A new row goes on whichever side is shorter.
	const rows: { y: number; h: number; spans: [number, number][]; up: boolean }[] = [];
	const treeTop = Math.min(...nodes.map((n) => n.y));
	let yNext = treeBottom + BAND_GAP;
	let yUp = treeTop - BAND_GAP;
	// The first of them goes straight on from it: that side of the tree is empty.
	const on = lanes.find((l) => l.from.kind === 'word' && l.items.length);
	if (on) {
		const y = on.from.y + on.from.h / 2 - on.h / 2;
		rows.push({ y, h: on.h, spans: [], up: false });
		yNext = Math.max(yNext, y + on.h + BAND_GAP);
		yUp = Math.min(yUp, y - BAND_GAP);
	}
	const [yDown0, yUp0] = [yNext, yUp];
	for (const ln of lanes) {
		const fits = rows.filter((r) => r.spans.every(([a, b]) => ln.x1 < a || ln.x0 > b) && r.h >= ln.h);
		let row = ln === on ? rows[0] : fits.filter((r) => !on || r !== rows[0]).sort((a, b) => Math.abs(a.y - ln.from.y) - Math.abs(b.y - ln.from.y))[0];
		if (!row) {
			const up = ln.items.length > 0 && yNext - yDown0 > yUp0 - yUp;
			if (up) {
				yUp -= ln.h;
				row = { y: yUp, h: ln.h, spans: [], up };
				yUp -= ROW_GAP;
			} else {
				row = { y: yNext, h: ln.h, spans: [], up };
				yNext += ln.h + ROW_GAP;
			}
			rows.push(row);
		}
		row.spans.push([ln.x0, ln.x1]);
		const cy = row.y + row.h / 2;
		if (!ln.items.length) {
			// The words not drawn: one dotted pill, a list when opened.
			const words = kin[keyOf(ln.from.form!)];
			const px = ln.x0;
			const isOpen = open.has(ln.id);
			const py = isOpen ? row.y : cy - 17;
			nodes.push({ id: ln.id, kind: 'more', x: px, y: py, w: STUB_W + 40, h: 34, count: words.length });
			edges.push({ id: ln.id, from: ln.from.id, to: ln.id, kinds: [], uncertain: false, dotted: true });
			if (isOpen) {
				const { per } = listBox(words.length);
				words.forEach((k, i) => {
					nodes.push({ id: `${ln.id}${i}`, kind: 'kin', x: px + 24 + Math.floor(i / per) * LIST_COL, y: py + 34 + 8 + (i % per) * 40, w: STUB_W + 16, h: 34, word: k.id });
				});
			}
			continue;
		}
		let prev = ln.from.id;
		let at = ln.x0;
		const step = (w: number) => {
			at += w + COL_GAP;
			return at - COL_GAP - w / 2;
		};
		// The steps before the one it is folded at stand behind "…", until opened.
		if (ln.hidden) {
			const sid = `${ln.id}~`;
			nodes.push({ id: sid, kind: 'skip', x: step(SKIP_W) - SKIP_W / 2, y: cy - 17, w: SKIP_W, h: 34, count: ln.hidden, word: ln.items[ln.items.length - 1].word });
			edges.push({ id: sid, from: prev, to: sid, kinds: [], uncertain: false, dotted: true });
			prev = sid;
		}
		ln.items.forEach((it, i) => {
			if (i < ln.hidden) return;
			const id = `${ln.id}.${i}`;
			const behind = i === ln.hidden && ln.hidden > 0;
			circle(id, it.word ? 'kin' : 'form', step(R(it.form) * 2), cy, R(it.form), { form: it.form, word: it.word });
			edges.push({ id, from: prev, to: id, kinds: behind ? [] : it.kinds, uncertain: !!(it.u || it.form.u), dotted: behind });
			prev = id;
		});
	}
	const minY = Math.min(...nodes.map((n) => n.y));
	if (minY !== PAD) for (const n of nodes) n.y += PAD - minY;
	const w = Math.max(...nodes.map((n) => n.x + n.w)) + PAD;
	const h = Math.max(...nodes.map((n) => n.y + n.h)) + PAD;
	return { nodes, edges, w, h };
}

/** From how many words on they stand in a ring around the root they all come from straight. */
const RING_FROM = 5;
/** A root with its words around it, each next to the last, and those not drawn in a list under the ring. */
function ringOf(sh: CircleShown, own: Branch[], r0: number, R: (f: EtyForm) => number): Layout {
	const rs = own.map((b) => R(b.path[0].form));
	const angles = (ring: number) => rs.map((r, i) => 2 * Math.asin(Math.min(1, (r + rs[(i + 1) % rs.length] + ROW_GAP) / 2 / ring)));
	// The smallest ring that holds them all, with room for the arrows' names.
	let ring = r0 + COL_GAP + Math.max(...rs);
	while (angles(ring).reduce((a, x) => a + x, 0) > 2 * Math.PI) ring += 8;
	const gaps = angles(ring);
	const spare = (2 * Math.PI - gaps.reduce((a, x) => a + x, 0)) / rs.length;
	const nodes: LNode[] = [{ id: 'w', kind: 'word', x: -r0, y: -r0, w: r0 * 2, h: r0 * 2, form: sh.word, oldest: true }];
	const edges: LEdge[] = [];
	let a = -Math.PI / 2;
	own.forEach((b, i) => {
		const id = `w>${i}.0`;
		const { form, kinds, u } = b.path[0];
		nodes.push({ id, kind: 'kin', x: Math.cos(a) * ring - rs[i], y: Math.sin(a) * ring - rs[i], w: rs[i] * 2, h: rs[i] * 2, form, word: b.id });
		edges.push({ id, from: 'w', to: id, kinds, uncertain: !!(u || form.u), dotted: false });
		a += gaps[i] + spare;
	});
	const words = sh.kin?.[keyOf(sh.word)] ?? [];
	if (words.length) {
		const y = Math.max(...nodes.map((n) => n.y + n.h)) + BAND_GAP;
		const isOpen = !!sh.open?.includes('w+');
		const { cols, per } = listBox(words.length);
		const x = isOpen ? -(24 + cols * LIST_COL) / 2 : -(STUB_W + 40) / 2;
		nodes.push({ id: 'w+', kind: 'more', x, y, w: STUB_W + 40, h: 34, count: words.length });
		if (isOpen) words.forEach((k, i) => nodes.push({ id: `w+${i}`, kind: 'kin', x: x + 24 + Math.floor(i / per) * LIST_COL, y: y + 42 + (i % per) * 40, w: STUB_W + 16, h: 34, word: k.id }));
	}
	const [x0, y0] = [Math.min(...nodes.map((n) => n.x)) - PAD, Math.min(...nodes.map((n) => n.y)) - PAD];
	for (const n of nodes) [n.x, n.y] = [n.x - x0, n.y - y0];
	return { nodes, edges, w: Math.max(...nodes.map((n) => n.x + n.w)) + PAD, h: Math.max(...nodes.map((n) => n.y + n.h)) + PAD };
}

/** How deep the circle style shows a branch before it folds by default. */
export const CIRCLE_DEPTH = 5;

/** Mirrors a layout for right-to-left reading: the oldest form on the right. */
export function mirror(l: Layout): Layout {
	return { ...l, nodes: l.nodes.map((n) => ({ ...n, x: l.w - n.x - n.w })) };
}

/** Where an arrow between two circles starts and ends: on their rims, along the line between centres. */
export function circleEnds(from: LNode, to: LNode): { x1: number; y1: number; x2: number; y2: number } {
	const a = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
	const b = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const L = Math.hypot(dx, dy) || 1;
	const ra = from.kind === 'stub' || from.kind === 'more' || from.kind === 'skip' ? Math.min(from.w, Math.abs((from.w / 2) * (L / (Math.abs(dx) || 1)))) / 2 + 4 : from.w / 2 + 4;
	const rb = to.kind === 'stub' || to.kind === 'more' || to.kind === 'skip' || (to.kind === 'kin' && !to.form) ? Math.min(to.w / 2, Math.abs((to.h / 2) * (L / (Math.abs(dy) || 1)))) + 4 : to.w / 2 + 6;
	return { x1: a.x + (dx / L) * ra, y1: a.y + (dy / L) * ra, x2: b.x - (dx / L) * rb, y2: b.y - (dy / L) * rb };
}

/** The Wiktionary page for a form: reconstructions under Reconstruction:, Arabic-script and Latin forms without their marks. */
export function wiktionaryUrl(f: EtyForm, langName: string): string {
	let t = f.t.normalize('NFC');
	let page: string;
	if (t.startsWith('*') || /-pro$/.test(f.l)) page = `Reconstruction:${langName}/${t.replace(/^\*/, '')}`;
	else {
		if (/[\u0600-\u06ff]/.test(t)) t = t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
		if (f.l === 'la') t = t.normalize('NFD').replace(/[\u0304\u0306]/g, '').normalize('NFC');
		page = t;
	}
	return `https://en.wiktionary.org/wiki/${encodeURIComponent(page.replace(/ /g, '_')).replace(/%2F/g, '/').replace(/%3A/g, ':')}#${encodeURIComponent(langName.replace(/ /g, '_'))}`;
}
