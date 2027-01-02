<script lang="ts">
	import LinkSymbol from './LinkSymbol.svelte';
	import { onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { siteBase } from '#lib/base.ts';
	import { browser } from '$app/env';
	import { fill, LOCALES, LOCALE_DIR, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { displayLemma, equivalents, namedBy, readFor, senseOf } from '#lib/data.ts';
	import { glossOf, isUnlinked } from '#lib/db/pack.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import {
		adjacency,
		baseRadius,
		circleBounds,
		deepest,
		headAngle,
		heldBack,
		inRegion,
		nearestOk,
		onEdge,
		overlaps,
		labelSize,
		MAX_SCALE,
		MIN_SCALE,
		placeNew,
		radiusRange,
		refit,
		shareFor,
		tidyDrop,
		wordBox,
		wordFont,
		wordPlace,
		sharedParts,
		type Circle,
		type Placed
	} from '#lib/canvas.ts';
	import type { View } from '#lib/layout.ts';
	import { bubbleFor, closedText, flattenSized, groupMeanings, openZoom, opensAt, scaleSized, sizeBubble, type Member, type SizedBubble } from '#lib/bubbles.ts';
	import { declutter, enlarge, freeSpot, laidOut, type LaidOut, LEAST_TEXT, leaveZoom, stayPut, pocketSize, pocketText, ringLayout, ringsAround, TEXT, zoomStep, zoomStepUp, type RingItem } from '#lib/rings.ts';
	import { nowIds } from '#lib/ids.ts';
	import { EXAMPLES, ADDS, PATHS, boardCheck, moveCheck, type Check, boardQuery, inOrder, parseBoard, refKey, rightOf, withWaiting, type Item, type Kind, type Ref, type Screen } from '#lib/board.ts';
	import { cardIdParts, cardKey, cardZoom, cardSize, CardState, clearOfCards, roomy, type CardItem, type StepInfo } from '#lib/cards.svelte.ts';
	import { prefs, addHref, type StoreKey } from '#lib/prefs.svelte.ts';
	import { groupLabel, isHidden, keysInUse, lacksPicked, matchesPicked, prunePicked, senseTagsByGroup, tagLabel, TAG_GROUPS } from '#lib/tags.ts';
	import type { Data, Entry, Sense } from '#lib/types.ts';
	import Plane from './Plane.svelte';
	import BoardWorld, { type WBubble, type WCircle, type WGroup, type WLabel, type WLink, type WLod, type WPocket } from './BoardWorld.svelte';
	import MeaningCard from './MeaningCard.svelte';
	import WordCard from './WordCard.svelte';
	import StepCard from './StepCard.svelte';
	import { myIpa } from '#lib/myipa.svelte.ts';
	import { hints } from '#lib/hints.svelte.ts';
	import AddPopover from './AddPopover.svelte';
	import MeaningDialog from './MeaningDialog.svelte';
	import ZoomBar from './ZoomBar.svelte';
	import { spreadPointers, type Side4 } from '#lib/edges.ts';
	import { pop } from '#lib/motion.ts';
	import { look } from '#lib/look.svelte.ts';
	import QuickBar from './QuickBar.svelte';
	import Extras, { byCorner, EXTRA_SIZE, extraBox, type Extra } from './Extras.svelte';
	import CanvasCard from './CanvasCard.svelte';
	import SentenceBoard from './SentenceBoard.svelte';
	import { sentences } from '#lib/sentences.svelte.ts';
	import { said, saidText, rowsOf, type SentState } from '#lib/sentences.ts';
	import EtymologyTree from './EtymologyTree.svelte';
	import { formKey, isRootId, stepOfId, type EtyState } from '#lib/etymology.ts';
	import { adsOn } from '#lib/ads.ts';
	import { ads } from '#lib/ads.svelte.ts';
	import { OFFENSIVE_KEYS, OLD_KEYS, RARE_KEYS, settings, type ItemSettings } from '#lib/settings.svelte.ts';
	import { saved, type SavedItem, type SavedPreview } from '#lib/saved.svelte.ts';
	import Gloss from './Gloss.svelte';
	import ListView, { type ListDiagram, type ListSentence } from './ListView.svelte';
	import Marker from './Marker.svelte';
	import { markerOrder, type MarkerKind } from '#lib/markers.ts';

	const base = siteBase();

	/**
	 * The canvas of all three screens. Each screen adds its own kind of circle (a word,
	 * a word across, or a meaning), and any canvas can hold all three, so a pinned canvas
	 * carries everything from screen to screen. Every circle has the same head, knob and
	 * big text in the middle; only word circles overlap into Venn diagrams.
	 */
	let {
		locale,
		screen,
		store = screen,
		keep = '',
		editing = null,
		onsaveitem,
		single = false
	}: {
		locale: Locale;
		screen: Screen;
		/** Where this canvas is kept on the device: its screen's own place, or a saved item's while it is open. */
		store?: StoreKey;
		/** Query parameters kept in the address beside the circles, e.g. "open=s1" for a saved item. */
		keep?: string;
		/** Set when the canvas is a saved item opened on the Saved screen: no tip, no saving to the Saved screen from here. */
		editing?: { title: string; gone?: boolean } | null;
		/** In a saved item's own screen, Save writes back to that item. */
		onsaveitem?: () => void;
		/** A saved tree or note on its own screen: one thing, so nothing can be added beside it. */
		single?: boolean;
	} = $props();
	/** The address of this canvas with these circles. */
	const addr = (refs: Ref[]) => {
		const q = boardQuery(refs);
		return keep ? (q ? `${q}&${keep}` : `?${keep}`) : q;
	};
	const m = $derived(t(locale));
	const ldir = $derived(LOCALE_DIR[locale]);
	const rtl = $derived(ldir === 'rtl');
	/** What the Canvas screen adds next: a circle of any kind, a note or a shape. */
	type AddKind = Kind | Exclude<Extra['kind'], 'card'>;
	let chosen = $state<AddKind>('w');
	const adds = $derived<Kind>(screen === 'canvas' ? (chosen === 'w' || chosen === 'a' || chosen === 'c' ? chosen : 'w') : ADDS[screen]);
	/** Waiting for a click on the canvas that says where the next thing goes. */
	let placing = $state<AddKind | null>(null);
	let addMenuOpen = $state(false);
	/** Notes and shapes (Canvas screen). */
	let extras = $state<Extra[]>([]);
	/** A short message that something worked, shown for a moment. */
	let toast = $state('');
	let toastTimer: ReturnType<typeof setTimeout> | undefined;
	function say(text: string) {
		toast = text;
		notice = text;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = ''), 4000);
	}

	/** The words read so far; it changes as more arrive from the on-device dictionaries. */
	const data = $derived<Data | null>(dictionary.ready && dictionary.manifest ? (void dictionary.version, dictionary.view()) : null);
	const failed = $derived(dictionary.failed);
	/** Tags picked in the filter: only meanings that have them show. */
	let picked = $state(new Set<string>());
	/** Whether the filter shows only meanings with the picked tags, or hides them (note 27). */
	let filterMode = $state<'only' | 'hide'>('only');
	/** Meanings tagged rare, old or dead left out, from the button in the sort panel. */
	let dropRare = $state(false);
	/** The list stays open for this screen while the tab is open, so leaving and coming back finds it again. */
	const listKey = $derived(`list-mode:${store}`);
	let listMode = $state(untrack(() => typeof sessionStorage !== 'undefined' && sessionStorage.getItem(`list-mode:${store}`) === '1'));
	$effect(() => {
		try {
			if (listMode) sessionStorage.setItem(listKey, '1');
			else sessionStorage.removeItem(listKey);
		} catch {
			/* private mode: nothing to keep */
		}
	});
	let filterOpen = $state(false);
	let view = $state({ x: 0, y: 0, k: 1 });
	let plane: Plane | undefined = $state();
	let addPop: AddPopover | undefined = $state();
	let dialog: MeaningDialog | undefined = $state();
	let addBtn: HTMLButtonElement | undefined = $state();
	let filterBtn: HTMLButtonElement | undefined = $state();
	let stage: HTMLDivElement | undefined = $state();
	/** Just cleared: the status row offers to bring it back. */
	let cleared = $state(false);
	/** What changed, read out by screen readers only. */
	let notice = $state('');
	/** Why something was refused, shown in the pill. */
	let warn = $state('');

	/** Shown under a word when IPA is on but no dictionary records one for it. */
	const NO_IPA = '\u0000';
	const PALETTE = ['var(--a)', 'var(--b)', 'var(--l-it)', 'var(--l-fa)', 'var(--both)'];
	/** Words shown in one pocket of a word across; the meaning's card has them all. */
	const MAX_WORDS = 12;
	const EXAMPLE_MEANING_WORD = 'en:light';

	let circles = $state<Item[]>([]);
	let lastUid = $state<string | null>(null);
	let nextUid = 1;
	const newUid = () => `c${Date.now().toString(36)}${nextUid++}`;

	/* ---- What each circle holds ---- */

	const entryOf = (c: Ref) => (c.kind === 'c' ? null : (data?.entries.get(c.id) ?? null));
	const glossTextOf = (id: string) => glossOf(data?.concepts[id], locale, { original: settings.showOriginal });
	const gloss = (id: string) => glossTextOf(id).text || id;
	/** Markers on a gloss (a machine translation, say), shown beside it on the canvas. */
	const glossMarks = (id: string) => glossTextOf(id).marks;
	/** A gloss short enough for a label on the canvas; the meaning's card shows all of it. */
	const LABEL_MAX = 72;
	const short = (text: string) => {
		const chars = [...text];
		if (chars.length <= LABEL_MAX) return text;
		const cut = chars.slice(0, LABEL_MAX).join('');
		const at = cut.lastIndexOf(' ');
		return `${(at > LABEL_MAX * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.]+$/, '')}…`;
	};
	/** The language of a gloss when it isn't the site's (most dictionary glosses are English). */
	const glossLang = (id: string) => glossTextOf(id).lang;
	const valid = (r: Ref) => !!data && (r.kind === 'c' ? !!data.concepts[r.id] : !!data.entries.get(r.id) && !data.entries.get(r.id)!.partial);

	/** Languages a word across can show, saved languages first. */
	const targetsFor = (e: Entry) => prefs.order(LOCALES).filter((l) => l !== e.lang);
	function targetOf(r: Ref): Lang | undefined {
		const e = entryOf(r);
		if (!e) return undefined;
		return r.l && r.l !== e.lang ? r.l : targetsFor(e)[0];
	}

	const RARE = new Set([...RARE_KEYS, ...OLD_KEYS]);
	const OFFENSIVE = new Set(OFFENSIVE_KEYS);
	/** Old and dead uses when Advanced settings hide them. */
	const hiddenNow = $derived(new Set([...(settings.hideOld ? OLD_KEYS : []), ...(settings.hideOffensive && !editing ? OFFENSIVE_KEYS : [])]));
	/**
	 * A saved item opened on its own screen shows everything it was made with, so there "Hide offensive words"
	 * covers such meanings where they are instead of leaving them out. A press shows one; the button above, all.
	 */
	const covering = $derived(!!editing && settings.hideOffensive);
	/** Meanings the person had shown, and whether all are. */
	let uncovered = $state.raw(new Set<string>());
	let uncoverAll = $state(false);
	const offends = (senses: (Sense | undefined)[]) => senses.some((s) => !!s && isHidden(s, OFFENSIVE));
	/** For a word that has no such meaning itself: the meaning of another word that only names it. */
	const naming = (concept: string) => (data?.byConcept.get(concept) ?? []).flatMap((e) => e.senses).find((s) => s.concept === concept && s.names);
	const covers = (concept: string, senses: (Sense | undefined)[]) => covering && !uncoverAll && !uncovered.has(concept) && offends(senses.map((s) => s ?? naming(concept)));
	/** A meaning in a circle of its own is covered when every word for it is one to hide; a single rude word doesn't make it one. */
	const circleCovered = (c: Item) => {
		const ws = c.kind === 'c' && covering ? (shapes.get(c.uid)?.words ?? []) : [];
		return ws.length > 0 && ws.every((e) => covers(c.id, [data ? senseOf(data, e, c.id) : undefined]));
	};
	const uncover = (concept: string) => (uncovered = new Set([...uncovered, concept]));
	// Hidden again later, all of them are.
	$effect(() => {
		if (covering) return;
		uncovered = new Set();
		uncoverAll = false;
	});
	function toggleCovers() {
		uncoverAll = !uncoverAll;
		uncovered = new Set();
	}
	/** Meanings left by the filter: only the picked tags, and no old ones when those are hidden. */
	const shows = (s: Sense) => !isHidden(s, hiddenNow) && !(dropRare && isHidden(s, RARE)) && (filterMode === 'hide' ? lacksPicked(s, picked) : matchesPicked(s, picked));
	const visibleSenses = (e: Entry) => e.senses.filter(shows);

	/**
	 * The order meanings are laid out in: the ones tagged rare, old or dead after all the others. The rest
	 * keep the dictionary's order only so that it is always the same; it says nothing of how common they are.
	 */
	const rankOf = (s: Sense, i: number) => i + (isHidden(s, RARE) ? 10000 : 0);

	/** The pockets of a word across, in rings around the word, and its size at scale 1. */
	function across(e: Entry, l: Lang) {
		const pockets = e.senses
			.map((s, i) => ({ s, rank: rankOf(s, i) }))
			.filter((x) => shows(x.s))
			.sort((a, b) => a.rank - b.rank)
			.map(({ s }) => {
				const text = gloss(s.concept);
				const words = wordsFor(s.concept, l);
				const width = (textWidth(text) ?? [...text].length * 7.6) * 0.95;
				const wide = words.slice(0, MAX_WORDS).map((w) => (textWidth(readFor(w, s.concept)) ?? [...readFor(w, s.concept)].length * 9) * 1.27);
				return { concept: s.concept, sense: s, words, width, wide, ...pocketSize(width, words.length > MAX_WORDS ? [...wide, 30] : wide) };
			});
		const text = displayLemma(e);
		const guess = Math.sqrt(pockets.reduce((a, x) => a + (x.p + 7) ** 2, 0) * 1.4);
		const font = Math.round(Math.max(40, Math.min(96, guess * 0.15)));
		const middle = { x: 0, y: 0, w: Math.round([...text].length * font * 0.62 + 30), h: Math.round(font * 1.5 + 16) };
		const got = ringsAround(
			pockets.map((x) => ({ key: x.concept, w: x.p * 2, h: x.p * 2, lines: 1, round: true })),
			middle,
			(r) => [{ x: 0, y: -r, w: 290, h: 60 }],
			12,
			200
		);
		const at = new Map(got.placed.map((x) => [x.key, x]));
		return { pockets: pockets.map((x) => ({ ...x, x: at.get(x.concept)?.x ?? 0, y: at.get(x.concept)?.y ?? 0 })), R: got.r, font };
	}

	/** The words of a language for a meaning; not those offensive in it, when Advanced settings hide them. */
	const wordsFor = (concept: string, l: Lang) => equivalents(data!, concept, l).filter((w) => !settings.hideOffensive || !!editing || !w.senses.some((s) => s.concept === concept && isHidden(s, OFFENSIVE)));
	/** The words for a meaning in the shown languages. */
	const meaningWords = (concept: string) => prefs.shown(LOCALES).flatMap((l) => wordsFor(concept, l));

	// A meaning's box is sized from its text as the page draws it, once the fonts are in.
	let fontsReady = $state(0);
	let measureCtx: CanvasRenderingContext2D | null = null;
	/** The page's font, read once: reading it makes the browser bring every style up to date. */
	let bodyFont: string | null = null;
	/** Widths already measured, by direction and text; emptied when the fonts finish loading. */
	const widths = new Map<string, number>();
	function textWidth(text: string): number | null {
		if (!browser) return null;
		const key = `${rtl ? 1 : 0}${text}`;
		const known = widths.get(key);
		if (known !== undefined) return known;
		measureCtx ??= document.createElement('canvas').getContext('2d');
		if (!measureCtx) return null;
		// The weight of a shared meaning, the wider of the two.
		measureCtx.font = `650 ${rtl ? 16.5 : 15.5}px ${(bodyFont ??= getComputedStyle(document.body).fontFamily)}`;
		const w = measureCtx.measureText(text).width;
		widths.set(key, w);
		return w;
	}
	function measureAgain() {
		widths.clear();
		bodyFont = null;
		fontsReady++;
	}
	onMount(() => {
		// A script's font starts loading only once its first word is drawn, which can be after `ready`.
		document.fonts?.ready.then(measureAgain);
		document.fonts?.addEventListener('loadingdone', measureAgain);
		return () => document.fonts?.removeEventListener('loadingdone', measureAgain);
	});
	// Another font chosen in the settings.
	$effect(() => {
		void look.font;
		tick().then(measureAgain);
	});

	/** Which circles there are, without where they are: moving or resizing a circle leaves it the same. */
	const structure = $derived(circles.map((c) => `${c.uid}=${c.kind}:${c.id}~${c.l ?? ''}`).join(','));

	/** Everything about each circle that doesn't depend on where it is. */
	const shapes = $derived.by(() => {
		const out = new Map<string, { r0: number; min: number; entry: Entry | null; acr?: ReturnType<typeof across>; words?: Entry[] }>();
		void structure;
		if (!data) return out;
		void fontsReady;
		// Read without tracking, so a drag (which only changes positions) doesn't redo this on every frame.
		for (const c of untrack(() => $state.snapshot(circles))) {
			const e = entryOf(c);
			if (c.kind === 'w' && e) {
				// Meanings in bubbles need room for the dotted circles around them and their headings.
				// Only what shows counts, so a word with most of its meanings hidden isn't a big empty circle.
				const seen = visibleSenses(e);
				const nested = settings.bubbles && e.heads?.length ? seen.filter((x) => x.heads?.length) : [];
				const heads = new Set(nested.flatMap((x) => x.heads ?? [])).size;
				out.set(c.uid, { r0: baseRadius(seen.length + nested.length * 0.6 + heads * 1.2), min: MIN_SCALE, entry: e });
			}
			else if (c.kind === 'a' && e && c.l) {
				const acr = across(e, c.l);
				out.set(c.uid, { r0: acr.R, min: 1, entry: e, acr });
			} else if (c.kind === 'c' && data.concepts[c.id]) {
				const words = meaningWords(c.id);
				out.set(c.uid, { r0: baseRadius(words.length + 1), min: MIN_SCALE, entry: null, words });
			}
		}
		return out;
	});
	const radiusOf = (c: Item) => Math.round((shapes.get(c.uid)?.r0 ?? 250) * c.s);

	/* ---- The address, the stored layout and the circles in step ---- */

	// The address holds the circles, so a canvas can be bookmarked, shared and undone with Back.
	// Positions and sizes are kept on this device.
	const urlRefs = $derived(browser ? parseBoard(page.url.searchParams, screen) : []);
	const keyOf = (list: Ref[]) => list.map(refKey).join(',');
	/** The address whose words have been read: circles follow the address only once they are. */
	let readKey = $state<string | null>(null);
	const urlKey = $derived(keyOf(urlRefs));
	const urlRead = $derived(readKey === urlKey);
	const resolved = $derived<Ref[]>(
		data && urlRead ? urlRefs.filter(valid).map((r) => (r.kind === 'a' ? { kind: 'a', id: r.id, l: targetOf(r) } : { kind: r.kind, id: r.id })) : []
	);
	const missing = $derived(!!data && urlRead && urlRefs.some((r) => !valid(r)));
	/** The circles to keep: a word that couldn't be read (no connection, say) can't show, and still belongs to the canvas. */
	const whole = (list: Ref[]) => withWaiting(list, urlRefs, (r) => !valid(r) && dictionary.mayCome(r.id));

	// Ads show only beside words, and never beside one marked offensive (ads.ts). While other words are
	// being read, what was said of the last ones holds.
	const rudeIn = (concept: string, words: Entry[]) => words.some((e) => e.senses.some((s) => s.concept === concept && isHidden(s, OFFENSIVE)));
	const rude = (r: Ref) => {
		if (r.kind === 'c') return rudeIn(r.id, meaningWords(r.id));
		const l = r.kind === 'a' && targetOf(r);
		return !!entryOf(r)?.senses.some((s) => isHidden(s, OFFENSIVE) || (!!l && rudeIn(s.concept, wordsFor(s.concept, l))));
	};
	$effect(() => {
		if (screen === 'canvas' || !data || (urlRefs.length && !urlRead)) return;
		ads.words = !resolved.length ? 'none' : resolved.some(rude) ? 'offensive' : 'fine';
	});
	$effect(() => () => void (ads.words = 'none'));

	/** Reads the words and meanings a set of circles needs; a word's language then downloads in the background. */
	async function readRefs(refs: Ref[]) {
		const words = refs.filter((r) => r.kind !== 'c').map((r) => r.id);
		const meanings = refs.filter((r) => r.kind === 'c').map((r) => r.id);
		const owners = meanings.map((c) => dictionary.ownerOf(c)).filter((x): x is string => !!x);
		for (const id of [...words, ...owners]) {
			const l = id.slice(0, 2) as Lang;
			if ((LOCALES as readonly string[]).includes(l)) dictionary.use(l, true);
		}
		await dictionary.ensureEntries([...words, ...owners]);
		await dictionary.ensureConcepts(meanings.filter((c) => !isUnlinked(c)));
		if (needsTags) await readTags(refs);
	}
	/**
	 * The words around a meaning come from its list, which gives their names alone. Whether one is offensive its own
	 * entry says: for a person who hides those, and where an ad could stand beside them, the entries are read too,
	 * before the words show.
	 */
	const needsTags = $derived(settings.hideOffensive || (adsOn() && screen !== 'canvas'));
	const readTags = (refs: Ref[]) => {
		const around = (r: Ref): Entry[] => {
			if (!data || r.kind === 'w') return [];
			if (r.kind === 'c') return data.byConcept.get(r.id) ?? [];
			const l = targetOf(r);
			return l ? (data.entries.get(r.id)?.senses ?? []).flatMap((s) => equivalents(data!, s.concept, l)) : [];
		};
		return dictionary.ensureEntries(refs.flatMap(around).filter((e) => e.partial).map((e) => e.id));
	};
	// The same when it is switched on, or a circle takes another language, while they are there.
	const onCanvas = $derived(circles.map(refKey).join());
	$effect(() => {
		if (needsTags && onCanvas) untrack(() => readTags(circles.map(({ kind, id, l }) => ({ kind, id, l }))));
	});

	$effect(() => {
		const refs = urlRefs;
		const key = urlKey;
		if (!dictionary.ready || readKey === key) return;
		untrack(() => readRefs(refs)).then(() => {
			if (keyOf(urlRefs) === key) readKey = key;
		});
	});

	// A circle whose word or meaning wasn't found yet may be found once a download finishes.
	let triedWith = '';
	$effect(() => {
		const dbs = LOCALES.map((l) => `${dictionary.langs[l].db}:${dictionary.langs[l].version}`).join();
		if (!missing || dbs === triedWith) return;
		triedWith = dbs;
		untrack(() => readRefs(urlRefs.filter((r) => !valid(r))));
	});

	type Stored = { circles: (Item & { id: string })[]; lastUid: string | null; view?: View; extras?: Extra[]; moves?: Moves; r0?: Record<string, number> };
	/** Meanings the person moved by hand: where each sits from the middle of its circles (or of its bubble, b), in units of the first one's radius. */
	type Moves = Record<string, { dx: number; dy: number; b?: string }>;
	let labelMoves = $state<Moves>({});
	/** Each circle's radius at scale 1 when its place was last settled, to notice when its meanings change it. */
	let radii: Record<string, number> = {};

	/**
	 * Keeps the circles' places and sizes, and where the canvas was looked at. A circle still in the
	 * address but not read yet keeps its stored place, so it comes back where it was.
	 */
	function save() {
		const stored = prefs.layout<Stored>(store);
		const here = new Set(circles.map(refKey));
		const wanted = new Set(urlRefs.map((r) => `${r.kind}:${r.id}`));
		const waiting = (stored?.circles ?? []).filter((c) => !here.has(refKey(c)) && wanted.has(`${c.kind}:${c.id}`));
		// Until the circles are back on the plane, its view is only where it starts: keep the stored one.
		prefs.setLayout(store, {
			circles: [...circles, ...waiting],
			lastUid,
			moves: $state.snapshot(labelMoves),
			r0: radiiNow(),
			view: placed ? { ...view } : stored?.view,
			extras: extrasLoaded ? $state.snapshot(extras) : stored?.extras
		});
		record();
	}

	/** Circles found new places while one was being dragged: where the drag ends has to be looked at again. */
	let refitInDrag = false;
	const radiiNow = () => Object.fromEntries(circles.map((c) => [c.uid, radii[c.uid] ?? shapes.get(c.uid)?.r0 ?? 250]));

	// The filter, the settings or a finished download can change how many meanings a word shows, and so how
	// big its circle is: its neighbours keep their distance for the new size, so overlaps stay as they were.
	$effect(() => {
		const sh = shapes;
		untrack(() => {
			if (!placed || !sh.size) return;
			// What is being dragged goes on following the pointer, and finds its place when let go.
			const held = drag ? new Set([drag.uid, ...(drag.group?.circles.map((c) => c.uid) ?? [])]) : null;
			const was = geo.map((c) => ({ ...c, r: Math.round((radii[c.uid] ?? sh.get(c.uid)?.r0 ?? 250) * (circles.find((x) => x.uid === c.uid)?.s ?? 1)) }));
			const now = new Map(geo.map((c) => [c.uid, c.r]));
			const same = was.every((c) => now.get(c.uid) === c.r);
			for (const c of circles) radii[c.uid] = sh.get(c.uid)?.r0 ?? radii[c.uid];
			if (same) return;
			const at = new Map(refit(held ? was.filter((c) => !held.has(c.uid)) : was, now).map((c) => [c.uid, c]));
			circles = circles.map((c) => ({ ...c, x: at.get(c.uid)?.x ?? c.x, y: at.get(c.uid)?.y ?? c.y }));
			if (held) {
				refitInDrag = true;
				return;
			}
			// The person changed nothing on the canvas: this is no step to undo, and a saved canvas stays saved.
			if (current !== null) {
				const s = snapshot();
				if (savedSig === current) savedSig = s;
				current = s;
			}
			save();
		});
	});

	/** What a saved item's screen writes back to the item: the circles, their places, and its first tree or note. */
	export function savedState() {
		save();
		const ety = extras.find((x) => x.kind === 'ety' && x.ety);
		const note = extras.find((x) => x.kind === 'note');
		return {
			query: boardQuery(whole(circles)),
			layout: prefs.layout(store),
			sig: current ?? snapshot(),
			ety: ety?.ety ? $state.snapshot(ety.ety) : undefined,
			text: note?.text,
			preview: previewOf()
		};
	}
	/** Whether anything changed since the canvas opened or was last saved. Before it is back after a reload, what was so before counts; its settings can change already. */
	export function hasChanges(): boolean {
		return (current === null ? changedBefore() : savedSig !== current) || (!!editing && settings.itemChanged);
	}
	/** Waits for the canvas to be back as it was left; false when it isn't after a while (no connection, say). */
	export async function whenBack(): Promise<boolean> {
		for (let i = 0; current === null && i < 100; i++) await new Promise((r) => setTimeout(r, 50));
		return current !== null;
	}
	/** Whether the saved item that is open had changes when the page was reloaded. */
	const changedBefore = () => !!editing && !!leftWith()?.changed;
	const leftWith = () => prefs.getJSON<{ changed?: boolean; from?: string | null }>(`saved-sig:${store}`);

	/** A small picture of the canvas for the Saved screen: each circle with its name, and the notes, shapes and trees. */
	function previewOf(): SavedPreview {
		return {
			c: geo.map((c) => {
				const it = circles.find((x) => x.uid === c.uid);
				return { x: Math.round(c.x), y: Math.round(c.y), r: c.r, k: c.kind, t: it ? circleName(it) : '' };
			}),
			e: extras.map((e) => ({ k: e.kind, x: Math.round(e.x), y: Math.round(e.y), w: Math.round(e.w), h: Math.round(e.h), t: e.kind === 'note' ? (e.text ?? '').slice(0, 60) : e.card ? cardName(e.card) : (e.ety?.title ?? e.sent?.t) }))
		};
	}

	/* ---- Undo and redo: every change that is kept is a step ---- */

	/** The canvas as one string, without where it is looked at: two equal strings are the same canvas. */
	function snapshot(): string {
		const ex = (extrasLoaded ? $state.snapshot(extras) : []).map((e) => (byCorner(e) ? { ...e, w: 0, h: 0 } : e));
		return JSON.stringify({ c: $state.snapshot(circles), e: ex, mv: $state.snapshot(labelMoves), r: radiiNow() });
	}
	let past = $state<string[]>([]);
	let future = $state<string[]>([]);
	let current = $state<string | null>(null);
	let applying = false;
	/** The canvas as it was when it was last saved to the Saved screen; the save button shows it is saved until it changes. */
	let savedSig = $state<string | null>(null);
	/** The settings the canvas was last saved with: with others it isn't saved as it is now. */
	let savedWith = $state.raw<ItemSettings>({});
	const boardSaved = $derived(savedSig !== null && savedSig === current && !editing?.gone && (editing ? !settings.itemChanged : settings.match(savedWith)));
	const HISTORY = 100;
	// For a reload: whether the saved item that is open has changes, and the canvas it was saved as if that is another one now.
	$effect(() => {
		if (!editing || current === null) return;
		const other = savedSig !== current;
		const changed = other || settings.itemChanged;
		const from = savedSig ?? '';
		untrack(() => prefs.setJSON(`saved-sig:${store}`, changed ? { changed, from: other ? from : null } : null));
	});

	/** Which words and meanings a kept canvas has, whatever their places. */
	const circlesIn = (snap: string) => (JSON.parse(snap) as { c: Item[] }).c.map((c) => `${c.kind}:${c.id}`).sort().join();

	/** Called after every kept change: the canvas as it was becomes a step back. */
	function record() {
		if (applying || !placed) return;
		untrack(() => {
			const now = snapshot();
			if (current === null) {
				current = now;
				// A saved item opens as it was saved, unless it was changed before a reload.
				// Then it is compared with what it was saved as: changed back, it is saved again. With only its settings changed, the canvas is as saved.
				// (A note from before this version of the app doesn't say which: then it stays changed.)
				const left = leftWith();
				if (editing) savedSig = !left?.changed || left.from === null ? now : (left.from ?? '');
				return;
			}
			if (now === current) return;
			// The same circles, changed: the tip's example is the person's own canvas from here on.
			if (!editing && circlesIn(now) === circlesIn(current)) prefs.keepExample(screen);
			past = [...past.slice(-(HISTORY - 1)), current];
			future = [];
			current = now;
		});
	}

	async function applySnapshot(text: string) {
		const snap = JSON.parse(text) as { c: Item[]; e: Extra[]; mv?: Moves; r?: Record<string, number> };
		const was = new Map(extras.map((x) => [x.uid, x]));
		applying = true;
		current = text;
		// A tree or a card keeps the size it has now; its own layout sets it again.
		extras = snap.e.map((x) => (byCorner(x) ? { ...x, w: was.get(x.uid)?.w ?? EXTRA_SIZE[x.kind].w, h: was.get(x.uid)?.h ?? EXTRA_SIZE[x.kind].h } : x));
		labelMoves = snap.mv ?? {};
		radii = { ...(snap.r ?? {}) };
		warn = '';
		try {
			await setCircles(snap.c);
			await tick();
			// The circles may settle a little differently from how they were kept: that is still this step, not a new change.
			current = untrack(snapshot);
		} finally {
			applying = false;
		}
		save();
	}

	async function undoStep() {
		const prev = past.at(-1);
		if (prev === undefined || current === null) {
			notice = m.nothingToUndo;
			return;
		}
		past = past.slice(0, -1);
		future = [...future, current];
		await applySnapshot(prev);
		notice = m.undone;
	}

	async function redoStep() {
		const next = future.at(-1);
		if (next === undefined || current === null) return;
		future = future.slice(0, -1);
		past = [...past, current];
		await applySnapshot(next);
		notice = m.redone;
	}

	// Where the canvas is looked at is kept too, a moment after the last pan or zoom.
	let viewTimer: ReturnType<typeof setTimeout> | undefined;
	// Nothing is kept after the canvas closes (a saved item's own canvas is forgotten then).
	$effect(() => () => clearTimeout(viewTimer));
	/** Set once the circles have been put back: before that the view is only the plane's starting one. */
	let placed = false;
	/** Set once the notes and shapes have been read back, so a save never drops them. */
	let extrasLoaded = false;
	$effect(() => {
		void view.x;
		void view.y;
		void view.k;
		if (!browser || !data || !urlRead || !placed) return;
		clearTimeout(viewTimer);
		viewTimer = setTimeout(() => untrack(save), 300);
	});

	/** The view to go back to: set when a canvas opens with the very circles it had when it was left. */
	let held = $state<{ key: string; view: View } | null>(null);

	const geoOf = (list: Item[]): (Circle & { kind: Kind })[] => list.map((c) => ({ uid: c.uid, kind: c.kind, x: c.x, y: c.y, r: radiusOf(c) }));

	function rebuild(refs: Ref[]) {
		const stored = prefs.layout<Stored>(store);
		const first = !circles.length;
		const pool = [...(stored?.circles ?? []).map((c) => ({ ...c, kind: c.kind ?? 'w' })), ...circles];
		const used = new Set<string>();
		const out: Item[] = [];
		for (const r of refs) {
			const prev = pool.find((c) => refKey(c) === refKey(r) && !used.has(c.uid)) ?? pool.find((c) => c.kind === r.kind && c.id === r.id && !used.has(c.uid));
			const c: Item = prev ? { ...prev, ...r } : { uid: newUid(), ...r, x: 0, y: 0, s: 1 };
			used.add(c.uid);
			out.push(c);
			if (!prev) {
				circles = out.slice();
				const p = spotFor(c, out.slice(0, -1), null);
				out[out.length - 1] = { ...c, ...p };
			}
		}
		// Opening a canvas (on this screen or carried from another) with every circle where it was left:
		// show it as it was left, instead of fitting it to the screen again.
		// With one of them alone, that view would leave it to the side, or cut off.
		const same = (list: { kind?: Kind; id: string }[], c: { kind?: Kind; id: string }) => list.some((x) => (x.kind ?? 'w') === (c.kind ?? 'w') && x.id === c.id);
		if (first && stored?.view && (out.length || extras.length) && out.every((c) => stored.circles.some((x) => x.uid === c.uid)) && stored.circles.every((c) => same(urlRefs, c)))
			held = { key: 'some|0', view: stored.view };
		if (first) radii = { ...(stored?.r0 ?? {}) };
		circles = out;
		lastUid = stored?.lastUid && out.some((c) => c.uid === stored.lastUid) ? stored.lastUid : (out[out.length - 1]?.uid ?? null);
		save();
		placed = true;
		ready = true;
		// The canvas as it opened is the first step back, and what a saved item's changes are measured from.
		record();
	}

	$effect(() => {
		const refs = resolved;
		if (!data || !urlRead) return;
		// Only a new address rebuilds: circles set for a moment before the address follows them (a word
		// being added, a saved item put down) must not be rebuilt from the old address and lose their place.
		// A canvas with no circles (a saved tree or note alone) is put back too, so its changes are counted.
		const bare = !placed && !refs.length && !untrack(() => prefs.layout<Stored>(store)?.circles?.length);
		if (keyOf(refs) !== untrack(() => keyOf(circles)) || bare) untrack(() => rebuild(refs));
	});

	// The canvas kept for next time is the whole address: a circle whose word isn't read yet (its language
	// still downloading, say) stays in it, so going to another screen and back never drops it.
	$effect(() => {
		if (!browser || !data || !urlRead) return;
		const kept = urlRefs.map((r) => (r.kind === 'a' && valid(r) ? { kind: 'a' as const, id: r.id, l: targetOf(r) } : r));
		prefs.remember(store, boardQuery(kept));
	});

	/** `all`: also those that wait for their word go, as when the canvas is cleared. */
	function setCircles(next: Item[], all = false) {
		circles = inOrder(next);
		save();
		const q = addr(all ? [] : whole(circles));
		card.close(false);
		return goto(q || page.url.pathname, { reset: false });
	}

	async function load() {
		await dictionary.start(fetch, base);
		// The start tip's example meaning comes from this word.
		dictionary.ensureEntries([EXAMPLE_MEANING_WORD]);
	}
	onMount(() => {
		prefs.load();
		settings.load();
		saved.load();
		extras = prefs.layout<Stored>(store)?.extras ?? [];
		labelMoves = prefs.layout<Stored>(store)?.moves ?? {};
		extrasLoaded = true;
		// Opened from the Saved screen or a word card with an etymology to show: the canvas comes
		// back as it was and the tree joins it in the middle.
		const ety = screen === 'canvas' ? nowIds(page.url.searchParams.get('ety') ?? '') : null;
		// "Add to the study board" from a saved item: the board comes back as it was, and a click says where the item goes.
		const place = screen === 'canvas' ? page.url.searchParams.get('place') : null;
		const toPlace = place ? saved.get(place) : undefined;
		// "Open on its own screen" for a note or a tree: the board comes back as it was, with it in the middle.
		const put = screen === 'canvas' && !editing ? page.url.searchParams.get('put') : null;
		askedPut = put ? (saved.get(put) ?? null) : null;
		const withKeep = (q: string) => (keep ? (q ? `${q}&${keep}` : `?${keep}`) : q);
		if (toPlace) {
			listMode = false;
			placingSaved = toPlace;
			// On a saved board's own screen the address already holds its circles.
			const q = withKeep(editing ? boardQuery(parseBoard(page.url.searchParams, screen)) : prefs.restore(store));
			goto(q || page.url.pathname, { replace: true, reset: false });
		} else if (put) {
			const q = withKeep(prefs.restore(store));
			goto(q || page.url.pathname, { replace: true, reset: false });
		} else if (ety) {
			askedEty = ety;
			const q = withKeep(prefs.restore(store));
			goto(q || page.url.pathname, { replace: true, reset: false });
		} else if (!parseBoard(page.url.searchParams, screen).length && !editing) {
			// Opened without circles: bring back this screen's canvas.
			const q = prefs.restore(store);
			if (q) goto(withKeep(q), { replace: true, reset: false });
		}
		load();
	});

	let askedPut: SavedItem | null = null;
	$effect(() => {
		if (!data || !urlRead || !ready || !askedPut) return;
		const x = askedPut;
		askedPut = null;
		untrack(async () => {
			await insertSaved(x, treeSpot(undefined, x.kind === 'note' ? EXTRA_SIZE.note.w : undefined) ?? viewMiddle());
			const e = extras.at(-1);
			if (e) await showNew(e.uid);
		});
	});

	let askedEty: string | null = null;
	$effect(() => {
		if (!data || !urlRead || !ready || !askedEty || !dictionary.manifest) return;
		const id = askedEty;
		askedEty = null;
		untrack(() => {
			const e = data?.entries.get(id);
			pendingAt = treeSpot();
			spawnEty(id, e ? displayLemma(e) : (stepOfId(id)?.t ?? id.slice(3)));
		});
	});

	/* ---- Geometry ---- */

	const geo = $derived(geoOf(circles));
	// While a circle is dragged or resized, the text inside keeps its place; it settles on release.
	let frozen = $state.raw<(Circle & { kind: Kind })[] | null>(null);
	const settled = $derived(frozen ?? geo);

	/** Where a new circle goes: next to the last word for a word, otherwise to the right of everything. */
	function spotFor(c: Item, others: Item[], at: { x: number; y: number } | null) {
		const all = geoOf(others);
		const r = radiusOf(c);
		const fits = (p: { x: number; y: number }) => boardCheck([...all, { uid: c.uid, kind: c.kind, x: p.x, y: p.y, r }]) === 'ok';
		if (at && fits(at)) return at;
		// The nearest free spot to where it was asked for, rather than somewhere else on the board.
		if (at) {
			for (let d = r * 0.2; d <= r * 4; d += r * 0.2) {
				const n = Math.max(8, Math.round((2 * Math.PI * d) / (r * 0.3)));
				for (let i = 0; i < n; i++) {
					const p = { x: at.x + d * Math.cos((i / n) * 2 * Math.PI), y: at.y + d * Math.sin((i / n) * 2 * Math.PI) };
					if (fits(p)) return p;
				}
			}
		}
		if (c.kind === 'w') {
			const words = all.filter((x) => x.kind === 'w');
			const last = words.find((x) => x.uid === lastUid)?.uid;
			if (words.length) {
				// As much overlap as the two words share meanings.
				const mine = entryOf(c);
				const share = (o: Circle) => {
					const it = others.find((x) => x.uid === o.uid);
					const e = it ? entryOf(it) : null;
					if (!mine || !e) return 0.3;
					const a = new Set(visibleSenses(mine).map((s) => s.concept));
					const b = visibleSenses(e).map((s) => s.concept);
					const said = namedBy(mine, [e]).length + namedBy(e, [mine]).length;
					return shareFor(b.filter((x) => a.has(x)).length + said, a.size, b.length);
				};
				const p = placeNew(words, r, last, share);
				if (fits(p)) return p;
			}
		}
		return all.length ? rightOf(all, r) : { x: 0, y: 0 };
	}

	/** A nested meaning's own part, after the headings Wiktionary joins in front of it with ".; ". */
	const ownPart = (text: string) => text.split(/(?<=\.); (?=[A-Z\u00C0-\u00DE"“(‘'])/).pop()!;

	/* ---- What is drawn where: worked out from the circles and the words alone, never from the zoom ---- */

	// What shows follows the zoom only once a zoom gesture settles: while the wheel or a pinch is moving,
	// the plane is just scaled, so each step costs a frame and not a new layout.
	let settledK = $state(1);
	let settleTimer: ReturnType<typeof setTimeout> | undefined;
	let settledOnce = false;
	$effect(() => {
		const k = view.k;
		clearTimeout(settleTimer);
		if (!settledOnce) {
			settledOnce = true;
			settledK = k;
			return;
		}
		settleTimer = setTimeout(() => (settledK = k), 160);
	});
	$effect(() => () => clearTimeout(settleTimer));
	const stepK = $derived(zoomStep(settledK));

	const WORD_MIN = 17;
	/** Size of a meaning's text at scale 1: the scripts written from the right are drawn a little larger. */
	const textBase = $derived(rtl ? 16.5 : TEXT);

	/** Which meanings are left out first when there is no room: rare, old and dead ones, then the longest. */
	const byKeeping = (a: { drop: number; w: number }, b: { drop: number; w: number }) => a.drop - b.drop || a.w - b.w;

	type Labels = Omit<WLabel, 'x' | 'y' | 'w' | 'h' | 'lines' | 'key' | 'tags' | 'fs'> & { rank: number };
	/** A part of the diagram: one circle, or the common part of circles that overlap. */
	type Part = { uids: string[]; ins: Circle[]; outs: Circle[] };

	/** Where each circle's own text lies, from one layout to the next. */
	const lastLaid = new Map<string, LaidOut>();

	const model = $derived.by(() => {
		if (!data) return null;
		void fontsReady;
		const d = data;
		void structure;
		// Positions come from `settled`, which holds still during a drag, so the layout of the text is not redone on every frame.
		const by = new Map(untrack(() => $state.snapshot(circles)).map((c) => [c.uid, c]));
		const g = settled.filter((c) => by.has(c.uid) && shapes.has(c.uid));
		const gmap = new Map(g.map((c) => [c.uid, c]));
		const words = g.filter((c) => c.kind === 'w');
		const partOf = (uids: string[]): Part => {
			const ins = uids.map((u) => gmap.get(u)!);
			return { uids, ins, outs: words.filter((c) => !uids.includes(c.uid) && ins.some((i) => i.kind === 'w' && overlaps(i, c))) };
		};
		// Shared meanings: for each meaning, every common part of the word circles that have it.
		const holders = new Map<string, { uid: string; entry: Entry; sense: Sense; rank: number }[]>();
		const onCanvas = words.map((c) => shapes.get(c.uid)!.entry!);
		for (const c of words) {
			const e = shapes.get(c.uid)!.entry!;
			e.senses.forEach((s, i) => {
				if (!shows(s)) return;
				const list = holders.get(s.concept) ?? [];
				list.push({ uid: c.uid, entry: e, sense: s, rank: rankOf(s, i) });
				holders.set(s.concept, list);
			});
			// A meaning of another word here that says only this word is in both circles.
			for (const s of namedBy(e, onCanvas)) if (shows(s)) holders.set(s.concept, [...(holders.get(s.concept) ?? []), { uid: c.uid, entry: e, sense: s, rank: 0 }]);
		}
		type It = RingItem & { uids: string[] };
		const items: It[] = [];
		const info = new Map<string, Labels>();
		for (const [concept, list] of holders) {
			for (const group of sharedParts(
				list.map((x) => x.uid),
				words
			)) {
				const key = `${concept}|${group.join('+')}`;
				const text = short(gloss(concept));
				items.push({ key, uids: group, ...labelSize(text, rtl, textWidth(text)) });
				const sides = list.filter((x) => group.includes(x.uid));
				// The same word twice on the canvas is one side.
				const unique = sides.filter((x, i) => sides.findIndex((y) => y.entry.id === x.entry.id) === i);
				info.set(key, { card: 'm:' + key, concept, text, glang: glossLang(concept), marks: glossMarks(concept), sides: unique.map(({ entry, sense }) => ({ entry, sense })), rank: Math.min(...sides.map((x) => x.rank)), drop: sides.every((x) => x.rank >= 10000) ? 1 : 0 });
			}
		}
		// Words for a meaning, around its circle's middle like the meanings of a word: the most common of each language nearest.
		for (const c of g.filter((x) => x.kind === 'c')) {
			const concept = by.get(c.uid)!.id;
			const nth = new Map<string, number>();
			for (const e of shapes.get(c.uid)!.words ?? []) {
				const key = `${c.uid}|${e.id}`;
				const text = readFor(e, concept);
				const sense = data && senseOf(data, e, concept);
				if (!sense) continue;
				const n = nth.get(e.lang) ?? 0;
				nth.set(e.lang, n + 1);
				items.push({ key, uids: [c.uid], w: Math.max(70, Math.round([...text].length * 12 + 28)), h: 50, lines: 1 });
				info.set(key, { card: `v:${c.uid}|${concept}|${e.id}`, concept, text, sides: [{ entry: e, sense }], entry: e, sub: m.langName[e.lang], rank: n * 10 + nth.size, drop: n });
			}
		}
		// The big text sits in the middle of the part of its circle no other circle covers.
		const centres = new Map<string, Omit<WCircle['centre'], 'card'>>();
		const fixed: { x: number; y: number; w: number; h: number }[] = [];
		for (const c of g) {
			const it = by.get(c.uid)!;
			const sh = shapes.get(c.uid)!;
			let box: Omit<WCircle['centre'], 'card'>;
			if (it.kind === 'c') {
				const text = gloss(it.id);
				const font = Math.round(Math.min(40, Math.max(26, c.r * 0.1)));
				const w = Math.round(Math.min(c.r * 1.15, [...text].length * font * 0.56 + 36));
				const lines = Math.min(3, Math.max(1, Math.ceil(([...text].length * font * 0.56) / (w - 24))));
				const use = d.concepts[it.id]?.kind === 'use';
				box = { x: c.x, y: c.y, w, h: Math.round(lines * font * 1.32 + 18 + (use ? 26 : 0)), font, text, lang: glossLang(it.id), sub: use ? m.useBadge : undefined, gloss: true };
			} else if (it.kind === 'a') {
				const text = displayLemma(sh.entry!);
				const font = Math.round(sh.acr!.font * it.s);
				const ipa = settings.ipaUnder ? (sh.entry!.ipa ?? myIpa.get(sh.entry!.id) ?? NO_IPA) : undefined;
				box = { x: c.x, y: c.y, w: Math.round([...text].length * font * 0.62 + 30), h: Math.round(font * 1.5 + 16 + (ipa ? font * 0.45 : 0)), font, text, lang: sh.entry!.lang, gloss: false, ipa };
			} else {
				const text = displayLemma(sh.entry!);
				const ipa = settings.ipaUnder ? (sh.entry!.ipa ?? myIpa.get(sh.entry!.id) ?? NO_IPA) : undefined;
				const wb = wordBox(text, c.r);
				const font = wordFont(c.r);
				const h = wb.h + (ipa ? Math.round(font * 0.45) : 0);
				const at = wordPlace(c, words, wb.w, h);
				box = { x: at.x, y: at.y, w: wb.w * at.s, h: h * at.s, font: font * at.s, text, lang: sh.entry!.lang, gloss: false, ipa };
			}
			centres.set(c.uid, box);
			fixed.push({ x: box.x, y: box.y, w: box.w, h: box.h });
			const h = onEdge(c, headAngle(c, words));
			fixed.push({ x: h.x, y: h.y, w: it.kind === 'a' ? 290 : 170, h: 46 });
		}
		// Bubbles: in each word's own region, meanings nested under one heading are drawn inside a
		// dotted circle. A meaning shared with another word stays in the overlap, with a dotted line
		// back to its bubble; when the shared meaning is the heading itself, the bubble loses its heading
		// and moves next to the overlap.
		const bubbleSized = new Map<string, SizedBubble>();
		const headless = new Set<string>();
		const nearKey = new Map<string, string>();
		const pendingLinks: { from: string; uid: string; heads: number[]; head?: number }[] = [];
		// Inside a bubble a meaning takes its narrowest size, so bubbles stay small.
		const sizes = new Map(items.map((it) => [it.key, it.alt?.length ? it.alt[it.alt.length - 1] : { w: it.w, h: it.h, lines: it.lines }]));
		for (const c of words) {
			const e = shapes.get(c.uid)!.entry!;
			if (!e.heads?.length || !settings.bubbles) continue;
			const members: Member[] = [];
			for (const it of items) {
				const meta = info.get(it.key);
				const side = meta?.sides.find((x) => x.entry.id === e.id);
				if (!side) continue;
				const sense = side.sense;
				if (it.uids.length === 1 && it.uids[0] === c.uid) {
					if (sense.heads?.length || sense.isHead !== undefined) members.push({ key: it.key, heads: sense.heads ?? [], isHead: sense.isHead, w: it.w, h: it.h, lines: it.lines });
				} else if (it.uids.includes(c.uid) && (sense.heads?.length || sense.isHead !== undefined)) {
					pendingLinks.push({ from: it.key, uid: c.uid, heads: sense.heads ?? [], head: sense.isHead });
				}
			}
			if (!members.length) continue;
			const { bubbles } = groupMeanings(c.uid, members);
			if (!bubbles.length) continue;
			const inside = new Set<string>();
			const walk = (b: (typeof bubbles)[number]) => {
				if (b.headKey) inside.add(b.headKey);
				b.items.forEach((k) => inside.add(k));
				b.bubbles.forEach(walk);
			};
			bubbles.forEach(walk);
			// Inside a bubble a meaning shows only its own part: its heading already sits above it
			// ("A beginning or end.; The bow of a vessel." reads "The bow of a vessel.").
			for (const k of inside) {
				const meta = info.get(k);
				const full = meta ? gloss(meta.concept) : '';
				const own = meta && ownPart(full) !== full ? short(ownPart(full)) : (meta?.text ?? '');
				if (!meta || own === meta.text) continue;
				info.set(k, { ...meta, text: own });
				const ls = labelSize(own, rtl, textWidth(own));
				sizes.set(k, ls.alt.length ? ls.alt[ls.alt.length - 1] : ls);
			}
			// The heading of a bubble that is a meaning shared with another word: it goes to the overlap.
			for (const l of pendingLinks)
				if (l.uid === c.uid && l.head !== undefined) {
					headless.add(`${c.uid}#${l.head}`);
					nearKey.set(`${c.uid}#${l.head}`, l.from);
				}
			const headText = (b: (typeof bubbles)[number]) => (headless.has(b.id) ? '' : b.headKey ? (info.get(b.headKey)?.text ?? '') : short(e.heads![b.head] ?? ''));
			for (let i = items.length - 1; i >= 0; i--) if (inside.has(items[i].key)) items.splice(i, 1);
			const rankIn = (b: (typeof bubbles)[number]): number => Math.min(b.headKey ? info.get(b.headKey)!.rank : Infinity, ...b.items.map((k) => info.get(k)!.rank), ...b.bubbles.map(rankIn));
			const sortIn = (b: (typeof bubbles)[number]) => {
				b.items.sort((p, q) => info.get(p)!.rank - info.get(q)!.rank);
				b.bubbles.forEach(sortIn);
			};
			for (const b of bubbles) {
				sortIn(b);
				const sz = sizeBubble(b, 0, (k) => sizes.get(k) ?? { w: 120, h: 50 }, headText);
				bubbleSized.set(b.id, sz);
				items.push({ key: `b:${b.id}`, uids: [c.uid], w: sz.r * 2, h: sz.r * 2, lines: 1, first: true, round: true });
				info.set(`b:${b.id}`, { card: '', concept: '', text: '', sides: [], rank: rankIn(b), drop: 0 });
			}
		}
		// Each part of the diagram is laid out on its own, overlaps first: a bubble can want to sit beside one of their meanings.
		const parts = new Map<string, { part: Part; items: It[] }>();
		for (const it of items) {
			const gk = it.uids.join('+');
			if (!parts.has(gk)) parts.set(gk, { part: partOf(it.uids), items: [] });
			parts.get(gk)!.items.push(it);
		}
		const spot = new Map<string, Placed>();
		const placed: (Placed & { fs: number; b?: string; heading?: boolean })[] = [];
		const bubblesOf = new Map<string, WBubble[]>();
		const shownBubbles = new Map<string, { x: number; y: number; r: number }>();
		for (const [gk, { part, items: its }] of [...parts].sort((a, b) => b[1].part.uids.length - a[1].part.uids.length)) {
			its.sort((a, b) => info.get(a.key)!.rank - info.get(b.key)!.rank);
			let centre: { x: number; y: number };
			if (part.uids.length === 1) centre = centres.get(gk)!;
			else {
				const { ins, outs } = part;
				centre = deepest(ins, outs, Math.max(...ins.map((c) => c.x - c.r)), Math.min(...ins.map((c) => c.x + c.r)), Math.max(...ins.map((c) => c.y - c.r)), Math.min(...ins.map((c) => c.y + c.r)), 8);
			}
			for (const it of its) {
				const nk = it.key.startsWith('b:') ? nearKey.get(it.key.slice(2)) : undefined;
				const p = nk ? spot.get(nk) : undefined;
				if (p) it.near = { x: p.x, y: p.y };
			}
			// A circle's own meanings stay where they are when another circle joins it, leaves it or moves over it.
			const region = { ...part, centre, fixed };
			const own = part.uids.length === 1 ? part.ins[0] : null;
			const before = own ? lastLaid.get(own.uid) : undefined;
			const laid = (before && stayPut(region, its, before)) ?? ringLayout(region, its);
			if (own) lastLaid.set(own.uid, laidOut(own, laid));
			const { placed: got, s } = laid;
			for (const p of got) {
				spot.set(p.key, p);
				if (!p.key.startsWith('b:')) {
					placed.push({ ...p, fs: s });
					continue;
				}
				const sz = scaleSized(bubbleSized.get(p.key.slice(2))!, p.w / 2 / bubbleSized.get(p.key.slice(2))!.r);
				const uid = part.uids[0];
				const e = shapes.get(uid)!.entry!;
				const flat = flattenSized(sz, p.x, p.y);
				const list = bubblesOf.get(uid) ?? [];
				for (const b of flat.bubbles) {
					shownBubbles.set(b.id, { x: b.x, y: b.y, r: b.r });
					const own = headless.has(b.id) ? '' : b.headKey ? (info.get(b.headKey)?.text ?? '') : short(e.heads![b.head] ?? '');
					const asMeaning = !!b.headKey && !headless.has(b.id);
					list.push({ key: b.id, x: b.x, y: b.y, r: b.r, fs: b.fs ?? 1, count: b.count, text: own, asMeaning, parent: b.parent, sized: b, label: { x: b.x + b.label.x, y: b.y + b.label.y, w: b.label.w, h: b.label.h } });
					// A bubble whose heading is one of the word's meanings: open, the heading is that meaning's button.
					if (asMeaning) placed.push({ key: b.headKey!, uids: [uid], x: b.x + b.label.x, y: b.y + b.label.y, w: b.label.w, h: b.label.h, lines: b.cap ? 3 : 2, fs: b.fs ?? 1, b: b.id, heading: true });
				}
				for (const it of flat.items) placed.push({ key: it.key, uids: [uid], x: it.x, y: it.y, w: it.w, h: it.h, lines: it.lines, fs: sz.fs ?? 1, b: it.bubble });
				bubblesOf.set(uid, list);
			}
		}
		// Meanings moved by hand go where they were put. The others never make room for them: were one put
		// where another meaning now is (its circle changed since), it takes the nearest free spot instead.
		for (const p of placed) {
			const mv = labelMoves[p.key];
			if (!mv || p.heading) continue;
			const { part } = parts.get(p.uids.join('+')) ?? { part: partOf(p.uids) };
			const home = mv.b ? shownBubbles.get(mv.b) : undefined;
			if ((mv.b ?? '') !== (p.b ?? '') || (mv.b && !home)) continue;
			const mid = home ?? { x: part.ins.reduce((a, c) => a + c.x, 0) / part.ins.length, y: part.ins.reduce((a, c) => a + c.y, 0) / part.ins.length, r: part.ins[0].r };
			const want = { x: mid.x + mv.dx * mid.r, y: mid.y + mv.dy * mid.r };
			const got = freeSpot(want, p, home ? [{ uid: 'b', ...home }] : part.ins, home ? [] : part.outs, takenFor(p, placed, fixed, bubblesOf));
			if (got) Object.assign(p, got);
		}
		// Dotted lines from a shared meaning in the overlap back to the bubble it belongs to.
		const links: WLink[] = [];
		const shownIds = new Set(shownBubbles.keys());
		for (const l of pendingLinks) {
			const from = placed.find((p) => p.key === l.from);
			const id = l.head !== undefined && shownIds.has(`${l.uid}#${l.head}`) ? `${l.uid}#${l.head}` : bubbleFor(l.uid, l.heads, shownIds);
			const to = id ? shownBubbles.get(id) : undefined;
			if (!from || !to) continue;
			const dx = to.x - from.x;
			const dy = to.y - from.y;
			const dist = Math.hypot(dx, dy) || 1;
			// From the edge of the meaning's box to the bubble's rim.
			const f = Math.min(dx ? from.w / 2 / Math.abs(dx) : Infinity, dy ? from.h / 2 / Math.abs(dy) : Infinity) + 6 / dist;
			if (f * dist >= dist - to.r) continue;
			links.push({ key: `${l.from}>${id}`, from: l.from, x1: from.x + dx * f, y1: from.y + dy * f, x2: to.x - (dx / dist) * (to.r + 4), y2: to.y - (dy / dist) * (to.r + 4) });
		}
		// One labelled list per region: a single circle, or a group of word circles.
		const groups = new Map<string, WGroup & { part: Part }>();
		const nameOf = (uid: string) => {
			const it = by.get(uid)!;
			return it.kind === 'c' ? gloss(it.id) : displayLemma(shapes.get(uid)!.entry!);
		};
		placed.sort((a, b) => info.get(a.key)!.rank - info.get(b.key)!.rank);
		for (const p of placed) {
			const gk = p.uids.join('+');
			const { rank: _rank, ...meta } = info.get(p.key)!;
			const tags = meta.entry
				? ''
				: meta.sides
						.map((s) => {
							const tg = senseTagsByGroup(d, s.sense, locale);
							return [...tg.grammar, ...tg.usage, ...tg.field].map((x) => x.label).join(', ');
						})
						.filter(Boolean)
						.join('; ');
			if (!groups.has(gk)) {
				const names = p.uids.map(nameOf).join(', ');
				const it = by.get(p.uids[0])!;
				const head = it.kind === 'c' ? names : p.uids.length > 1 ? fill(m.sharedBy, { a: names }) : names;
				const part = parts.get(gk)?.part ?? partOf(p.uids);
				groups.set(gk, { key: gk, label: head, labels: [], bubbles: bubblesOf.get(gk), part, ...midOf(part.ins) });
			}
			groups.get(gk)!.labels.push({ ...meta, key: p.key, x: p.x, y: p.y, w: p.w, h: p.h, lines: p.lines, tags, fs: p.fs, b: p.b, ...(p.heading ? { heading: true } : {}) });
		}
		for (const gr of groups.values()) {
			const it = by.get(gr.key.split('+')[0])!;
			gr.label += `: ${it.kind === 'c' ? m.words(gr.labels.length) : m.meanings(gr.labels.length)}`;
		}
		return { centres, groups: [...groups.values()], settled: gmap, words, links, fixed };
	});

	/** The middle of the circles a part belongs to: its text is placed from there, so the two always move together. */
	const midOf = (cs: { x: number; y: number }[]) => ({ ox: cs.reduce((a, c) => a + c.x, 0) / cs.length, oy: cs.reduce((a, c) => a + c.y, 0) / cs.length });

	/** What a moved meaning can't be put on: the other text of its part, the words, and the bubbles that don't hold it. */
	function takenFor(p: { key: string; uids: string[]; b?: string }, all: (Placed & { b?: string })[], fixed: { x: number; y: number; w: number; h: number }[], bubbles: Map<string, WBubble[]>) {
		const gk = p.uids.join('+');
		return [
			...fixed,
			...all.filter((o) => o.key !== p.key && o.uids.join('+') === gk && (o.b ?? '') === (p.b ?? '')),
			...(bubbles.get(gk) ?? []).filter((b) => (b.parent ?? '') === (p.b ?? '')).map((b) => ({ x: b.x, y: b.y, w: b.r * 2, h: b.r * 2, round: true }))
		];
	}

	/** Size of a circle's head against its usual one: it shrinks and grows with the zoom less than the circle does, and never outgrows it. */
	const headZoom = (k: number, r: number, kind: Kind) => Math.min(Math.min(1.12, Math.max(0.72, k)) / k, (r * 1.9) / (kind === 'a' ? 290 : 160));

	/** A title inside its bubble has only so much room to grow in. */
	const TITLE_MOST = 1.15;
	const titleGrow = (b: WBubble, k: number) => Math.min(TITLE_MOST, enlarge(15.2 * b.fs, k));

	/**
	 * What shows at this zoom. Everything keeps its place; text too small to read is drawn larger where it
	 * is. While a circle or a diagram isn't wholly on the screen, all its meanings stay; farther out, what
	 * then has no room is left out, meanings tagged rare or old first.
	 */
	/** Which things are linked, without where they are. */
	const linkedKey = $derived(circles.map((c) => c.g ?? '').join());
	/** For each circle, the zoom under which its meanings may start to leave: that of the whole diagram, and of what it is linked with. */
	const leaveAt = $derived.by(() => {
		const out = new Map<string, number>();
		if (!model) return out;
		void linkedKey;
		const g = new Map(untrack(() => circles.map((c) => [c.uid, c.g] as const)));
		const all = [...model.settled.values()];
		const adj = adjacency(model.words);
		const screen = { w: stageSize.w - 48, h: stageSize.h - 64 - (narrow ? 120 : 52) };
		for (const c of all) {
			if (out.has(c.uid)) continue;
			const comp = new Set([c]);
			for (const a of comp) for (const b of all) if (!comp.has(b) && ((g.get(a.uid) && g.get(a.uid) === g.get(b.uid)) || (a.kind === 'w' && b.kind === 'w' && adj(a.uid, b.uid)))) comp.add(b);
			const z = leaveZoom([...comp], screen);
			for (const a of comp) out.set(a.uid, z);
		}
		return out;
	});

	const lod = $derived.by((): WLod => {
		const out: WLod = { labels: {}, bubbles: {}, words: {}, heads: {} };
		if (!model) return out;
		const k = stepK;
		const taken: { x: number; y: number; w: number; h: number; round?: boolean }[] = [];
		for (const c of model.settled.values()) {
			const box = model.centres.get(c.uid)!;
			const e = Math.max(1, Math.min(enlarge(box.font, k, box.gloss ? 14 : WORD_MIN), (c.r * 1.9) / box.w));
			out.words[c.uid] = e;
			taken.push({ x: box.x, y: box.y, w: box.w * e, h: box.h * e });
			const z = headZoom(k, c.r, c.kind);
			out.heads[c.uid] = z;
			const h = onEdge(c, headAngle(c, model.words));
			taken.push({ x: h.x, y: h.y, w: (c.kind === 'a' ? 280 : 150) * z, h: 40 * z });
		}
		for (const gr of model.groups) {
			const here = [...taken];
			for (const b of gr.bubbles ?? []) {
				const up = b.parent ? out.bubbles[b.parent] : undefined;
				const hidden = !!up && (!up.open || up.out);
				const open = !hidden && opensAt(b.sized, k);
				const text = closedText(b.text, b.r, k);
				out.bubbles[b.key] = { open, out: hidden, ...text, e: titleGrow(b, k) };
				if (hidden) continue;
				if (!open) here.push({ x: b.x, y: b.y, w: b.r * 2, h: b.r * 2, round: true });
				else if (b.text && !b.asMeaning) here.push({ ...b.label, w: b.label.w * titleGrow(b, k), h: b.label.h * titleGrow(b, k) });
			}
			const homes = new Map((gr.bubbles ?? []).map((b) => [b.key, b]));
			const list = gr.labels.map((l) => ({ key: l.key, x: l.x, y: l.y, w: l.w, h: l.h, b: l.b, heading: l.heading, drop: l.drop, e: l.heading ? Math.min(TITLE_MOST, enlarge((l.entry ? 19 : textBase) * (l.fs ?? 1), k)) : enlarge((l.entry ? 19 : textBase) * (l.fs ?? 1), k), least: Math.max(1, LEAST_TEXT / ((l.entry ? 19 : textBase) * (l.fs ?? 1) * k)) }));
			const whole = gr.key.split('+').every((u) => k < (leaveAt.get(u) ?? 0));
			const shut = (l: (typeof list)[number]) => !!l.b && !out.bubbles[l.b].open;
			// The headings of open bubbles first: they name what is under them.
			const order = [...list.filter((l) => l.heading), ...list.filter((l) => !l.heading).sort(byKeeping)].filter((l) => !shut(l));
			const show = declutter(order, here, (x, y, w, h, l) => {
				if (l.heading) return true;
				const home = l.b ? homes.get(l.b) : undefined;
				return home ? inRegion(x, y, w, h, [{ uid: 'b', x: home.x, y: home.y, r: home.r }], [], 0) : inRegion(x, y, w, h, gr.part.ins, gr.part.outs, 0);
			}, !whole);
			for (const l of list) out.labels[l.key] = { e: show.get(l.key) ?? l.e, out: !show.has(l.key) };
		}
		return out;
	});

	/** A press on a bubble zoomed too far out to show what it holds: the canvas zooms in to it. */
	function openBubble(key: string) {
		const b = model?.groups.flatMap((g) => g.bubbles ?? []).find((x) => x.key === key);
		if (!b) return;
		const { w, h } = stageSize;
		const fitK = w ? Math.min(w, h - 130) / (b.r * 2.1) : 1;
		plane?.lookAt(b.x, b.y, Math.max(zoomStepUp(openZoom(b.sized)) * 1.005, Math.min(fitK, 1.6)));
	}

	// What is drawn: circles where they are now, each with its own text moving along.
	const drawn = $derived.by(() => {
		if (!model) return null;
		const wc: WCircle[] = [];
		const live = new Map(geo.map((c) => [c.uid, c]));
		let wi = 0;
		for (const c of circles) {
			const sh = shapes.get(c.uid);
			const now = live.get(c.uid);
			const was = model.settled.get(c.uid);
			const centre = model.centres.get(c.uid);
			if (!sh || !now || !was || !centre) continue;
			const e = sh.entry;
			let color: string;
			let pockets: WPocket[] | undefined;
			let target: WCircle['target'];
			if (c.kind === 'w') color = PALETTE[wi++ % PALETTE.length];
			else if (c.kind === 'c') color = 'var(--both)';
			else {
				color = `var(--l-${e!.lang})`;
				const acr = sh.acr!;
				const f = was.r / acr.R;
				pockets = acr.pockets.map((pk) => ({
					key: pk.concept,
					concept: pk.concept,
					sense: pk.sense,
					gloss: gloss(pk.concept),
					glang: glossLang(pk.concept),
					marks: glossMarks(pk.concept),
					x: pk.x * f,
					y: pk.y * f,
					r: pk.p * f,
					text: pocketText(pk.p * f, pk.w * f, pk.width, pk.wide, stepK),
					color: `var(--l-${c.l})`,
					words: pk.words.slice(0, MAX_WORDS).map((w) => ({ card: `v:${c.uid}|${pk.concept}|${w.id}`, entry: w })),
					more: Math.max(0, pk.words.length - MAX_WORDS)
				}));
				target = { value: c.l!, options: targetsFor(e!) };
			}
			const card = c.kind === 'c' ? 'k:' + c.uid : 'w:' + c.uid;
			wc.push({
				uid: c.uid,
				kind: c.kind,
				x: now.x,
				y: now.y,
				r: now.r,
				s: c.s,
				min: sh.min,
				color,
				name: shownCircle(c),
				headText: c.kind === 'c' ? m.thisMeaning : c.kind === 'a' ? `${m.langName[e!.lang]} →` : m.langName[e!.lang],
				marked: c.kind === 'c' ? !!glossMarks(c.id)?.length : visibleSenses(e!).some((s) => glossMarks(s.concept)?.length),
				centre: { ...centre, x: centre.x - was.x, y: centre.y - was.y, card, ...(circleCovered(c) ? { covers: c.id } : {}) },
				head: headAngle(was, model.words),
				target,
				pockets,
				link: linkStateOf(c.uid),
				selected: selected === c.uid
			});
		}
		// Where each list of text is now: the middle of its circles, wherever they have been dragged.
		const origins: Record<string, { x: number; y: number }> = {};
		for (const gr of model.groups) {
			const cs = gr.key.split('+').map((u) => live.get(u)!).filter(Boolean);
			if (cs.length) origins[gr.key] = { x: midOf(cs).ox, y: midOf(cs).oy };
		}
		return { circles: wc, groups: model.groups, origins, links: drag ? [] : model.links };
	});

	/* ---- The list view: everything on the canvas as data, whatever there is room to draw ---- */

	const lists = $derived.by(() => {
		if (!listMode || !data) return null;
		const here = circles.filter((c) => shapes.has(c.uid));
		const words = here.filter((c) => c.kind === 'w');
		const at = new Map(geo.map((c) => [c.uid, c]));
		const placed = geo.filter((c) => c.kind === 'w');
		const adj = adjacency(placed);
		const entry = (u: string) => shapes.get(u)!.entry!;
		const color = new Map(words.map((c, i) => [c.uid, PALETTE[i % PALETTE.length]]));
		// Diagrams: word circles joined through overlaps.
		const seen = new Set<string>();
		const diagrams: ListDiagram[] = [];
		for (const w of words) {
			if (seen.has(w.uid)) continue;
			const comp: string[] = [];
			const stack = [w.uid];
			while (stack.length) {
				const u = stack.pop()!;
				if (seen.has(u)) continue;
				seen.add(u);
				comp.push(u);
				for (const o of words) if (!seen.has(o.uid) && adj(u, o.uid)) stack.push(o.uid);
			}
			// Each meaning goes to the part of the diagram every circle that has it shares.
			const order = words.map((x) => x.uid).filter((u) => comp.includes(u));
			const holders = new Map<string, string[]>();
			const here2 = order.map(entry);
			const all = new Map(order.map((u) => [u, [...visibleSenses(entry(u)), ...namedBy(entry(u), here2).filter(shows)]]));
			for (const [u, ss] of all) for (const s of ss) holders.set(s.concept, [...(holders.get(s.concept) ?? []), u]);
			const parts = new Map<string, { uids: string[]; items: ListDiagram['cols'][number]['items'] }>(order.map((u) => [u, { uids: [u], items: [] }]));
			for (const [concept, uids] of holders)
				for (const g of sharedParts(uids, placed)) {
					const key = g.join('+');
					if (!parts.has(key)) parts.set(key, { uids: g, items: [] });
					const sides = g.map((u) => ({ entry: entry(u), sense: all.get(u)!.find((s) => s.concept === concept)! }));
					parts.get(key)!.items.push({ concept, sides: sides.filter((x, i) => sides.findIndex((y) => y.entry.id === x.entry.id) === i) });
				}
			const pos = (us: string[]) => (us.reduce((a, u) => a + order.indexOf(u), 0) / us.length) * 2 - us.length * 0.01;
			diagrams.push({
				key: comp.join('+'),
				words: order.map(entry),
				circles: order.map((u) => ({ uid: u, x: at.get(u)!.x, y: at.get(u)!.y, r: at.get(u)!.r, color: color.get(u)!, name: displayLemma(entry(u)) })),
				cols: [...parts.entries()].sort((a, b) => pos(a[1].uids) - pos(b[1].uids)).map(([key, p]) => ({ key, words: p.uids.map(entry), items: p.items }))
			});
		}
		return {
			diagrams,
			across: here.filter((c) => c.kind === 'a').map((c) => ({ uid: c.uid, entry: entry(c.uid), l: c.l!, pockets: visibleSenses(entry(c.uid)).map((s) => ({ concept: s.concept, sense: s, words: wordsFor(s.concept, c.l!) })) })),
			meanings: here.filter((c) => c.kind === 'c').map((c) => ({ uid: c.uid, concept: c.id, covered: circleCovered(c), words: shapes.get(c.uid)!.words ?? [] })),
			sentences: sentItems.flatMap((e): ListSentence[] => {
				const s = e.sent.own ?? sentences.find(e.sent.id);
				if (!s) return e.sent.t ? [{ uid: e.uid, l: null, text: e.sent.t, to: [] }] : [];
				return [{
					uid: e.uid,
					l: s.lang,
					text: saidText(said(s.words, null, s.lang, s.end)),
					to: prefs.shown(LOCALES).flatMap((l) => (l === s.lang ? [] : (s.to[l] ?? []).map((w, i) => ({ l, texts: rowsOf(w, settings.allOrders, e.sent.rows?.[`${l}.${i}`]).map((o) => saidText(said(w.words, w.orders[o].o, l, s.end))) }))))
				}];
			}),
			etymologies: etyItems.map((e) => ({ uid: e.uid, ety: e.ety })),
			notes: extras.filter((e) => e.kind === 'note' && e.text?.trim()).map((e) => ({ uid: e.uid, text: e.text! }))
		};
	});
	/** Cards say no more than the list does, so they are not in it. */
	const listable = $derived(circles.length > 0 || extras.some((e) => !e.card));
	/** Opens or closes the list. The canvas comes back at the place and zoom it was left at. */
	function toggleList() {
		if (!listMode) held = { key: 'some|0', view: { ...view } };
		listMode = !listMode;
	}
	let listBtn: HTMLButtonElement | undefined = $state();
	async function closeList() {
		listMode = false;
		await tick();
		listBtn?.focus();
	}

	/** The marks of the meaning pointed at, or with the focus: their names show in the corner only then. A tap opens its card, which says it too. */
	let marksHere = $state<MarkerKind[]>([]);
	function lookAtMarks(ev: Event) {
		const item = look.aiMarks !== 'none' ? (ev.target as Element).closest?.('.meaning, .pk-item') : null;
		const kinds = item ? [...item.querySelectorAll<HTMLElement>('[data-mark]')].map((x) => x.dataset.mark as MarkerKind) : [];
		if (kinds.join() !== marksHere.join()) marksHere = markerOrder(kinds);
	}

	/** A tree or a card, with this much above it; a tree with the arrows pulled off its words, which can end outside it. */
	function cornerBox(e: Extra, top: number) {
		const loose = e.ety ? (treeEls[e.uid]?.looseEnds() ?? []) : [];
		const s = e.ety?.s ?? 1;
		const xs = loose.flatMap((p) => [e.x + p.x * s - 12, e.x + p.x * s + 12]);
		const ys = loose.flatMap((p) => [e.y + p.y * s - 12, e.y + p.y * s + 12]);
		return { x0: Math.min(e.x, ...xs), y0: Math.min(e.y - top, ...ys), x1: Math.max(e.x + e.w, ...xs), y1: Math.max(e.y + e.h, ...ys) };
	}
	const bounds = $derived.by(() => {
		const round = circleBounds([...geo, ...extras.filter((e) => !byCorner(e)).map((e) => ({ uid: e.uid, ...extraBox(e) }))]);
		// A tree is a wide box, with its name and buttons above it; a card is a box too.
		const boxes = [...(round ? [round] : []), ...extras.filter(byCorner).map((e) => cornerBox(e, 12))];
		if (!boxes.length) return null;
		return { x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)), x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)) };
	});
	/** Set once the canvas has been put back, notes and circles together. */
	let ready = $state(false);
	// The view is fitted only when a canvas opens, or gets its first thing: later adds and removals, and the
	// app's language, leave it where the person has it.
	const fitKey = $derived(ready && circles.length + extras.length ? 'some|0' : 'none');

	/** Moves the view just enough to show something new, at the zoom the person has. */
	async function showNew(uid: string) {
		await tick();
		const c = geo.find((x) => x.uid === uid);
		if (c) return plane?.ensure({ x0: c.x - c.r, y0: c.y - c.r - 30, x1: c.x + c.r, y1: c.y + c.r });
		const e = extras.find((x) => x.uid === uid);
		if (!e) return;
		if (byCorner(e)) plane?.ensure(cornerBox(e, e.ety ? 40 : 0));
		else if (e.kind !== 'line') plane?.ensure({ x0: e.x - e.w / 2, y0: e.y - e.h / 2 - 40, x1: e.x + e.w / 2, y1: e.y + e.h / 2 });
	}

	/* ---- Adding, removing, moving and resizing circles ---- */

	let pendingAt: { x: number; y: number } | null = null;
	const lastEntry = $derived.by(() => {
		const list = circles.filter((c) => c.kind !== 'c');
		const c = list.find((x) => x.uid === lastUid) ?? list[list.length - 1];
		return c ? entryOf(c) : null;
	});

	/** The name of each thing the Canvas screen can add, as its add list shows it. */
	const ADD_KINDS: AddKind[] = ['w', 'a', 'c', 'ety', 'sent', 'note', 'square', 'circle', 'line'];
	const kindLabel = $derived<Record<AddKind, string>>({
		w: m.addKindWord,
		a: m.addKindAcross,
		c: m.addKindMeaning,
		ety: m.addKindEty,
		sent: m.addKindSentence,
		note: m.addKindNote,
		square: m.addKindSquare,
		circle: m.addKindCircle,
		line: m.addKindLine
	});
	/** The Add button's words, whatever the settings say of the other buttons' names: only it says what a press adds. */
	const addText = $derived(screen === 'canvas' ? `${kindLabel[chosen]} +` : adds === 'c' ? m.addMeaningPlus : m.addPlus);
	let menuBtn: HTMLButtonElement | undefined = $state();

	async function choose(k: AddKind) {
		chosen = k;
		addMenuOpen = false;
		startPlacing();
	}

	/** On the Canvas screen every add waits for a click that says where it goes. */
	async function startPlacing() {
		// The click goes to the canvas, which the list would hide.
		listMode = false;
		placing = chosen;
		dismissHint(false);
		await tick();
		// Focus waits on the canvas, where Enter puts the thing in the middle.
		stage?.querySelector<HTMLElement>('.plane')?.focus();
	}

	function stopPlacing(focus = true) {
		placing = null;
		placingSaved = null;
		if (focus) addBtn?.focus();
	}

	/** A saved item waiting for a click that says where on the study board it goes. */
	let placingSaved = $state<SavedItem | null>(null);

	/**
	 * Puts a saved item on this canvas at a point: its circles, notes, shapes and trees keep their places
	 * relative to one another; if they would land on something, they go to the right of everything instead.
	 */
	async function insertSaved(item: SavedItem, at: { x: number; y: number }) {
		placingSaved = null;
		cleared = false;
		const title = item.title;
		if (item.type === 'etymology') {
			const st = item.ety as EtyState | undefined;
			if (st) {
				const e: Extra = { uid: newUid(), kind: 'ety', x: Math.round(at.x - EXTRA_SIZE.ety.w / 2), y: Math.round(at.y - EXTRA_SIZE.ety.h / 2), ...EXTRA_SIZE.ety, ety: st };
				extras = [...extras, e];
				save();
				growingEty = e.uid;
				growingUntil = performance.now() + 4000;
			} else {
				pendingAt = at;
				const id = new URLSearchParams(item.query).get('ety');
				// It says itself how that went.
				if (id) await spawnEty(id, title);
				return;
			}
			say(fill(m.itemAdded, { a: title }));
			return;
		}
		if (item.type === 'element' && item.kind === 'note') {
			const e: Extra = { uid: newUid(), kind: 'note', x: Math.round(at.x), y: Math.round(at.y), ...EXTRA_SIZE.note, text: item.text ?? '' };
			extras = [...extras, e];
			save();
			say(fill(m.itemAdded, { a: title }));
			return;
		}
		const refs = parseBoard(item.query, item.screen);
		const lay = item.layout as Stored | undefined;
		await readRefs(refs);
		const fresh = refs.filter((r) => valid(r) && (r.kind === 'w' || !circles.some((c) => refKey(c) === refKey(r))));
		const from = (lay?.circles ?? []).map((c) => ({ ...c, kind: c.kind ?? 'w' }));
		const used = new Set<string>();
		const twin = new Map<string, string>();
		let added: Item[] = fresh.map((r) => {
			const prev = from.find((c) => refKey(c) === refKey(r) && !used.has(c.uid));
			const uid = newUid();
			if (prev) {
				used.add(prev.uid);
				twin.set(prev.uid, uid);
			}
			return { uid, ...r, x: prev?.x ?? 0, y: prev?.y ?? 0, s: prev?.s ?? 1, ...(prev?.g ? { g: prev.g } : {}) };
		});
		// Everything gets new names here, and what the things say of one another (moved meanings) follows them.
		const names: Record<string, string> = {};
		const rename = (id: string) => (names[id] ??= newUid());
		from.forEach((c) => used.has(c.uid) && (names[c.uid] = twin.get(c.uid)!));
		for (const e of lay?.extras ?? []) rename(e.uid);
		const exAdded: Extra[] = (lay?.extras ?? []).map((e) => ({
			...e,
			uid: names[e.uid],
			...(e.g ? { g: rename(e.g) } : {})
		}));
		for (const c of added) if (c.g) c.g = rename(c.g);
		// Centred on the click, as the item was laid out.
		const pts = [...added.map((c) => ({ x: c.x, y: c.y })), ...exAdded.map((e) => ({ x: e.x, y: e.y }))];
		const cx = pts.length ? pts.reduce((a, p) => a + p.x, 0) / pts.length : 0;
		const cy = pts.length ? pts.reduce((a, p) => a + p.y, 0) / pts.length : 0;
		let dx = at.x - cx;
		let dy = at.y - cy;
		const before = circles;
		const tryAt = () => [...before, ...added.map((c) => ({ ...c, x: c.x + dx, y: c.y + dy }))];
		circles = tryAt();
		await tick();
		// Saved while the filter hid some meanings, its circles were another size: they find their places for this one.
		const now = geoOf(added);
		const old = now.map((c, i) => {
			const from = [...twin].find(([, uid]) => uid === c.uid)?.[0];
			const r0 = from ? lay?.r0?.[from] : undefined;
			return r0 ? { ...c, r: Math.round(r0 * added[i].s) } : c;
		});
		if (old.some((c, i) => c.r !== now[i].r)) {
			const fit = refit(old, new Map(now.map((c) => [c.uid, c.r])));
			added = added.map((c, i) => ({ ...c, x: fit[i].x, y: fit[i].y }));
			circles = tryAt();
			await tick();
		}
		if (boardCheck(geo) !== 'ok' && before.length) {
			// Clear of everything already there.
			const mine = geoOf(added.map((c) => ({ ...c, x: c.x + dx, y: c.y + dy })));
			const left = Math.min(...mine.map((c) => c.x - c.r));
			const right = Math.max(...geoOf(before).map((c) => c.x + c.r));
			dx += right + 120 - left;
		}
		extras = [...extras, ...exAdded.map((e) => ({ ...e, x: Math.round(e.x + dx), y: Math.round(e.y + dy) }))];
		const renamed = (key: string) => key.replace(/[0-9a-z]+/g, (x) => names[x] ?? x);
		const moves = Object.entries(lay?.moves ?? {}).map(([k, v]) => [renamed(k), v.b ? { ...v, b: renamed(v.b) } : v] as const);
		if (moves.length) labelMoves = { ...labelMoves, ...Object.fromEntries(moves) };
		lastUid = added.at(-1)?.uid ?? lastUid;
		await setCircles(tryAt());
		say(fill(m.itemAdded, { a: title }));
	}

	/** Puts the chosen thing at a point of the stage (screen units), or in the middle of the view. */
	function placeAt(px: number, py: number) {
		if (placingSaved && stage) {
			insertSaved(placingSaved, { x: (px - view.x) / view.k, y: (py - view.y) / view.k });
			return;
		}
		const k = placing;
		if (!k || !stage) return;
		placing = null;
		pendingAt = { x: (px - view.x) / view.k, y: (py - view.y) / view.k };
		pendingEty = k === 'ety';
		if (k === 'c') dialog?.open();
		// Just below the point, so the pointer doesn't rest on the list and pick from it.
		else if (k === 'w' || k === 'a' || k === 'ety') addPop?.openAt(px, py + 12, addBtn);
		else addExtra(k, pendingAt);
	}

	function placeInMiddle() {
		if (!stage) return;
		const r = stage.getBoundingClientRect();
		placeAt(r.width / 2, r.height / 2);
	}

	function onstageclick(ev: MouseEvent) {
		if (!stage) return;
		const tgt = ev.target as Element;
		// A press anywhere on an etymology tree, a step of it included, picks the tree; while linking it joins or leaves the pick.
		const uid = !placing && !placingSaved ? pressedTree(ev) : null;
		if (uid && !tgt.closest('.bar')) {
			if (linkPick) {
				if (!tgt.closest('button, a')) onLink(uid);
			} else {
				selected = linkFrom = uid;
				lastPicked = `e:${uid}`;
			}
			return;
		}
		if (!tgt.closest('.plane') || tgt.closest('button, a, input, select, textarea, [data-no-pan], .region')) return;
		const s = stage.getBoundingClientRect();
		if (!placing && !placingSaved) {
			selected = linkPick ? null : bodyAt(worldPoint(ev.clientX, ev.clientY));
			linkFrom = selected;
			if (selected) lastPicked = `${circles.some((c) => c.uid === selected) ? 'c' : 'x'}:${selected}`;
			return;
		}
		placeAt(ev.clientX - s.left, ev.clientY - s.top);
	}

	/** A sentence as large as reads well now, whole on the screen where it fits; it opens on its list of sentences. */
	function addSentence(at: { x: number; y: number }) {
		const k = view.k;
		const wide = stageSize.w >= 860 || !stageSize.w;
		const w = wide ? 980 : 350;
		const s = (wide ? Math.min(1, Math.max(0.8, (stageSize.w - 32) / w)) : Math.min(1.1, (stageSize.w - 24) / w)) / k;
		// The place pressed is the middle of the sentence itself, with its translations around and under it.
		const e: Extra = { uid: newUid(), kind: 'sent', x: Math.round(at.x - (w * s) / 2), y: Math.round(at.y - 60 * s), w: Math.round(w * s), h: Math.round(300 * s), sent: { id: '', t: '', s } };
		extras = [...extras, e];
		pendingAt = null;
		frontCard = e.uid;
		lastPicked = `x:${e.uid}`;
		save();
		notice = fill(m.itemAdded, { a: kindLabel.sent });
		sentences.load(locale).then(async () => {
			await tick();
			showSentence(e.uid);
			sentEls[e.uid]?.focus();
		});
	}
	const sentItems = $derived(extras.filter((e): e is Extra & { sent: SentState } => e.kind === 'sent' && !!e.sent));
	/** Brings a sentence and its translations into view, with room under them for what explains them; where that is taller than the screen, from the sentence down. */
	function showSentence(uid: string) {
		const e = extras.find((x) => x.uid === uid);
		if (!e?.sent) return;
		// On a phone the buttons stand in two rows, over the top of the canvas.
		const top = stageSize.w <= 640 ? 56 / view.k : 0;
		plane?.ensure({ x0: e.x, y0: e.y - top, x1: e.x + e.w, y1: e.y - top + Math.min(e.h + top + (e.sent.id ? 300 * e.sent.s : 0), (stageSize.h - 200) / view.k) });
	}
	const sentEls: Record<string, SentenceBoard | undefined> = {};
	function addExtra(kind: Exclude<Extra['kind'], 'card'>, at: { x: number; y: number }) {
		if (kind === 'sent') return addSentence(at);
		const size = EXTRA_SIZE[kind];
		const e: Extra = { uid: newUid(), kind, x: Math.round(at.x), y: Math.round(at.y), ...size, ...(kind === 'note' ? { text: '' } : {}) };
		if (kind === 'line') e.x = Math.round(at.x - size.w / 2);
		extras = [...extras, e];
		pendingAt = null;
		save();
		notice = fill(m.itemAdded, { a: kindLabel[kind] });
		tick().then(() => {
			const els = stage?.querySelectorAll<HTMLElement>(kind === 'note' ? '.extras textarea' : '.extras .grip');
			els?.[els.length - 1]?.focus();
		});
	}

	function changeExtra(uid: string, patch: Partial<Extra>) {
		const cur = extras.find((e) => e.uid === uid);
		const box = !!cur && cur.kind !== 'line' && !byCorner(cur);
		// A linked circle at its largest or smallest size holds the shape back too: they resize as one.
		let f = 1;
		if (cur?.g && box && patch.w !== undefined && patch.w !== cur.w && cur.w) {
			f = groupFactor(circles.filter((c) => c.g === cur.g), patch.w / cur.w);
			patch = heldBack(cur, patch, f);
		}
		extras = extras.map((e) => (e.uid === uid ? { ...e, ...patch } : e));
		lastExtra = { uid, sized: patch.w !== undefined || patch.h !== undefined };
		// Linked things follow: the same growth, or the same move.
		if (!cur?.g) return;
		const [was, now] = [cur.card?.s ?? cur.sent?.s, patch.card?.s ?? patch.sent?.s];
		if (was && now && now !== was) {
			scaleGroup(cur.g, new Set([uid]), now / was, cur);
			// From right to left a card grows to the left: its corner moves, and they go with it.
			if (patch.x !== undefined && patch.x !== cur.x) shiftGroup(cur.g, uid, patch.x - cur.x, 0);
			return;
		}
		scaleGroup(cur.g, new Set([uid]), f, cur);
		// Dragged by one edge, its middle moves too, and they go with it.
		if (box || patch.w === undefined) {
			const dx = (patch.x ?? cur.x) - cur.x;
			const dy = (patch.y ?? cur.y) - cur.y;
			if (dx || dy) shiftGroup(cur.g, uid, dx, dy);
		}
	}
	/** A tree's own measure of itself, as its branches arrive. No one changed it: what they are dragging stays the one that `commitExtra` lands. */
	function measureTree(uid: string, w: number, h: number) {
		extras = extras.map((e) => (e.uid === uid ? { ...e, w, h } : e));
		// A new tree grows for a moment; the view keeps taking it in until then.
		if (uid === growingEty && performance.now() < growingUntil) {
			// Alone on the canvas and larger than the view, all of it is shown.
			if (extras.length === 1 && !circles.length && untrack(() => stageSize.w > 0 && (w * view.k > stageSize.w || h * view.k > stageSize.h - 80))) tick().then(() => plane?.fit());
			else showNew(uid);
		}
	}
	/** The note, shape or tree changed last, until the change is kept. */
	let lastExtra: { uid: string; sized: boolean } | null = null;
	/** A note, shape or tree let go: what is linked with it must still have an allowed place. */
	function commitExtra() {
		const g = lastExtra ? groupOf(lastExtra.uid) : undefined;
		if (g && circles.some((c) => c.g === g)) land(new Set(circles.filter((c) => c.g === g).map((c) => c.uid)), g);
		lastExtra = null;
		save();
	}

	/* ---- Linking: things linked together move and resize as one ---- */

	/** What is being picked to link, while the person chooses. */
	let linkPick = $state<string[] | null>(null);
	/** Linking needs two things on the canvas. */
	const canLink = $derived(circles.length + extras.length > 1);
	const groupOf = (uid: string) => circles.find((c) => c.uid === uid)?.g ?? extras.find((e) => e.uid === uid)?.g;
	const membersOf = (g: string) => [...circles.filter((c) => c.g === g).map((c) => c.uid), ...extras.filter((e) => e.g === g).map((e) => e.uid)];
	function linkStateOf(uid: string): 'none' | 'linked' | 'picked' {
		if (linkPick?.includes(uid)) return 'picked';
		const g = groupOf(uid);
		return g && membersOf(g).length > 1 ? 'linked' : 'none';
	}
	function nameOfThing(uid: string): string {
		const c = circles.find((x) => x.uid === uid);
		if (c) return circleName(c);
		const e = extras.find((x) => x.uid === uid);
		return e?.card ? fill(m.cardOf, { a: cardName(e.card) }) : e?.ety ? e.ety.title : e?.sent?.t ? e.sent.t : e?.kind === 'note' ? m.note : e ? kindLabel[e.kind as AddKind] ?? '' : '';
	}
	/** While linking, a press on a thing's move handle picks it, or unpicks it. */
	function onLink(uid: string) {
		if (!linkPick) return;
		// A square or a circle drawn around things takes them with it.
		const all = new Set([uid, ...insideOf(uid)]);
		linkPick = linkPick.includes(uid) ? linkPick.filter((u) => !all.has(u)) : [...new Set([...linkPick, ...all])];
		notice = m.linkPick(linkPick.length);
	}
	/** Everything whose middle is inside a square or circle shape. */
	function insideOf(uid: string): string[] {
		const s = extras.find((e) => e.uid === uid);
		if (!s || (s.kind !== 'square' && s.kind !== 'circle')) return [];
		const has = (x: number, y: number) => inShape(s, x, y);
		return [
			...geo.filter((c) => has(c.x, c.y)).map((c) => c.uid),
			...extras.filter((e) => e.uid !== uid && has(...(byCorner(e) || e.kind === 'line' ? ([e.x + e.w / 2, e.y + e.h / 2] as const) : ([e.x, e.y] as const)))).map((e) => e.uid)
		];
	}
	const inShape = (e: Extra, x: number, y: number) =>
		e.kind === 'circle' ? ((x - e.x) / (e.w / 2)) ** 2 + ((y - e.y) / (e.h / 2)) ** 2 <= 1 : Math.abs(x - e.x) <= e.w / 2 && Math.abs(y - e.y) <= e.h / 2;
	/** Starts with the thing the person has just pressed, if any. */
	function startLinking(uid: string | null = null) {
		card.close(false);
		linkPick = uid ? [...new Set([uid, ...insideOf(uid)])] : [];
		notice = m.linkPick(linkPick.length);
	}
	/** The thing pressed last on the canvas, or reached with Tab: the link button is there while there is one. */
	let linkFrom = $state<string | null>(null);
	const linkable = $derived(canLink && !!linkFrom && (circles.some((c) => c.uid === linkFrom) || extras.some((e) => e.uid === linkFrom)));
	const linkItem = (uid: string): CtxItem[] => (canLink ? [{ label: m.linkWith, run: () => startLinking(uid) }] : []);
	/** Takes the picked things out of their groups; a group left with one thing is no group. */
	function unlinkThem() {
		if (!linkPick?.length) return;
		const groups = new Set(linkPick.map(groupOf).filter((g): g is string => !!g));
		setGroup(linkPick, undefined);
		for (const g of groups) {
			const rest = membersOf(g);
			if (rest.length === 1) setGroup(rest, undefined);
		}
		linkPick = null;
		save();
		say(m.unlinked);
	}
	/** The unlink mark on one thing: that thing leaves its group. */
	function unlinkOne(uid: string) {
		const g = groupOf(uid);
		setGroup([uid], undefined);
		if (g && membersOf(g).length === 1) setGroup(membersOf(g), undefined);
		save();
		say(m.unlinked);
	}
	const pickedLinked = $derived(!!linkPick?.some((u) => !!groupOf(u) && membersOf(groupOf(u)!).length > 1));
	function setGroup(uids: string[], g: string | undefined) {
		const set = new Set(uids);
		circles = circles.map((c) => (set.has(c.uid) ? { ...c, g } : c));
		extras = extras.map((e) => (set.has(e.uid) ? { ...e, g } : e));
	}
	function linkThem() {
		if (!linkPick || linkPick.length < 2) return;
		const all = new Set(linkPick);
		for (const u of linkPick) {
			const g = groupOf(u);
			if (g) for (const x of membersOf(g)) all.add(x);
		}
		setGroup([...all], `g${newUid()}`);
		linkPick = null;
		save();
		say(m.linked(all.size));
	}
	/** Moves every other member of a group by the same amount. */
	function shiftGroup(g: string, except: string, dx: number, dy: number) {
		circles = circles.map((c) => (c.g === g && c.uid !== except ? { ...c, x: c.x + dx, y: c.y + dy } : c));
		extras = extras.map((e) => (e.g === g && e.uid !== except ? { ...e, x: Math.round(e.x + dx), y: Math.round(e.y + dy) } : e));
	}
	const clampScale = (c: Item, s: number) => Math.min(MAX_SCALE, Math.max(shapes.get(c.uid)?.min ?? MIN_SCALE, Math.round(s * 100) / 100));
	/** One thing of a group grown by f around a point, so the group keeps its shape. */
	const growExtra = (e: Extra, f: number, at: { x: number; y: number }): Extra => {
		const p = { x: Math.round(at.x + (e.x - at.x) * f), y: Math.round(at.y + (e.y - at.y) * f) };
		if (e.kind === 'ety' && e.ety) return { ...e, ...p, ety: { ...e.ety, s: Math.min(2.5, Math.max(0.4, Math.round((e.ety.s ?? 1) * f * 100) / 100)) } };
		if (e.card) return { ...e, ...p, w: Math.round(e.w * f), h: Math.round(e.h * f), card: { ...e.card, s: e.card.s * f } };
		if (e.sent) return { ...e, ...p, w: Math.round(e.w * f), h: Math.round(e.h * f), sent: { ...e.sent, s: e.sent.s * f } };
		if (e.kind === 'line') return { ...e, ...p, w: Math.round(e.w * f), h: Math.round(e.h * f) };
		return { ...e, ...p, w: Math.max(60, Math.round(e.w * f)), h: Math.max(40, Math.round(e.h * f)) };
	};
	const growCircle = (c: Item, f: number, at: { x: number; y: number }): Item => ({ ...c, x: at.x + (c.x - at.x) * f, y: at.y + (c.y - at.y) * f, s: clampScale(c, c.s * f) });
	/** The nearest factor to f that no circle of the group has to stop short of. */
	function groupFactor(cs: Item[], f: number): number {
		for (const c of cs) {
			const min = shapes.get(c.uid)?.min ?? MIN_SCALE;
			f = f > 1 ? Math.min(f, Math.max(1, MAX_SCALE / c.s)) : Math.max(f, Math.min(1, min / c.s));
		}
		return f;
	}
	/** The nearest factor to f that the circles linked with a thing can take. */
	const holdBack = (uid: string, f: number) => {
		const g = groupOf(uid);
		return g ? groupFactor(circles.filter((c) => c.g === g), f) : f;
	};
	/** Grows or shrinks every other member of a group by the same factor, around the one that led. */
	function scaleGroup(g: string, except: Set<string>, f: number, at: { x: number; y: number }) {
		if (!isFinite(f) || f <= 0 || f === 1) return;
		circles = circles.map((c) => (c.g === g && !except.has(c.uid) ? growCircle(c, f, at) : c));
		extras = extras.map((e) => (e.g === g && !except.has(e.uid) ? growExtra(e, f, at) : e));
	}
	/** The tree just added, and until when its growth still moves the view. */
	let growingEty: string | null = null;
	let growingUntil = 0;

	function removeExtra(uid: string) {
		const e = extras.find((x) => x.uid === uid);
		// Asked before it goes: afterwards nothing knows its name.
		const name = e?.ety ? fill(m.etyTitle, { w: e.ety.title }) : shownName(uid);
		extras = extras.filter((x) => x.uid !== uid);
		save();
		if (e) notice = fill(m.itemRemoved, { a: name });
		addBtn?.focus();
	}

	/* ---- Etymology trees (Canvas screen) ---- */

	/** Set while the word search is open for an etymology rather than a circle. */
	let pendingEty = $state(false);
	const etySource = dictionary.etymology;
	const etyItems = $derived(extras.filter((e): e is Extra & { ety: EtyState } => e.kind === 'ety' && !!e.ety));

	/**
	 * Puts a word's etymology on the canvas: a copy of the tree as the dictionary has it now, so
	 * what the user changes stays theirs. From another tree it goes beside that one, as large, and is its own from then on.
	 */
	async function spawnEty(wordId: string, title: string, from?: string) {
		pendingEty = false;
		const at = pendingAt ?? viewMiddle();
		pendingAt = null;
		if (!etySource.available) {
			say(m.etyNoData);
			return;
		}
		say(m.etyLoading);
		// An earlier form or a root, not one of the app's words: its tree is what lies before it, and its words are what grew from it.
		const step = stepOfId(wordId);
		const form = step ? await etySource.form(wordId).catch(() => null) : undefined;
		const trees = step ? form && [{ p: [], e: form.e ?? [] }] : await etySource.trees(wordId).catch(() => null);
		if (!trees) {
			say(m.etyFailed);
			return;
		}
		if (!trees.length) {
			say(fill(m.etyNone, { w: title }));
			return;
		}
		const src = from ? extras.find((x) => x.uid === from) : undefined;
		const e: Extra = {
			uid: newUid(),
			kind: 'ety',
			x: Math.round(src ? src.x + src.w + 80 : at.x - EXTRA_SIZE.ety.w / 2),
			y: Math.round(src ? src.y : at.y - EXTRA_SIZE.ety.h / 2),
			...EXTRA_SIZE.ety,
			ety: { word: wordId, lang: step?.l ?? wordId.slice(0, 2), title, ...(form ? { form: { ...form, e: undefined } } : {}), ...(isRootId(wordId) ? { open: ['w+'] } : {}), trees: $state.snapshot(trees) as EtyState['trees'], n: 0, s: src?.ety?.s ?? 1 }
		};
		extras = [...extras, e];
		save();
		say(fill(m.itemAdded, { a: fill(m.etyTitle, { w: title }) }));
		// Once the tree has its size, the view takes it in.
		growingEty = e.uid;
		growingUntil = performance.now() + 4000;
		await tick();
		await new Promise((r) => requestAnimationFrame(r));
		await showNew(e.uid);
		selected = e.uid;
		stage?.querySelector<HTMLElement>(`[data-ety="${e.uid}"] .grip`)?.focus();
	}

	function viewMiddle(): { x: number; y: number } {
		const r = stage?.getBoundingClientRect();
		return r ? { x: (r.width / 2 - view.x) / view.k, y: (r.height / 2 - view.y) / view.k } : { x: 0, y: 0 };
	}

	/** A tree's own size; what the person linked it with grows by as much. */
	function scaleEty(uid: string, s: number) {
		const was = extras.find((x) => x.uid === uid);
		if (!was?.ety) return;
		extras = extras.map((x) => (x.uid === uid && x.ety ? { ...x, ety: { ...x.ety, s } } : x));
		if (was.g) scaleGroup(was.g, new Set([uid]), s / (was.ety.s ?? 1), was);
		lastExtra = { uid, sized: true };
	}

	/** From a saved tree's own screen, another tree opens on the study board. */
	const goTree = (id: string) => goto(`${base}/${locale}/${PATHS.canvas}?ety=${encodeURIComponent(id)}`);

	/** Where a new tree covers nothing: to the right of everything, level with a height; none on an empty canvas. */
	function treeSpot(y = geo[0]?.y ?? 0, w = EXTRA_SIZE.ety.w): { x: number; y: number } | null {
		const all = [...geo.map((x) => x.x + x.r), ...extras.map((x) => (byCorner(x) || x.kind === 'line' ? x.x + x.w : x.x + x.w / 2))];
		return all.length ? { x: Math.max(...all) + 170 + w / 2, y } : null;
	}

	/** The Etymology button on a step's card: that step's own tree, to the right of everything here. */
	function openStep(id: string, title: string) {
		if (single) return goTree(id);
		pendingAt = treeSpot();
		card.close(false);
		return spawnEty(id, title);
	}

	/** A word card's Etymology button: the tree joins this canvas, beside the word it was asked from. */
	function showEty(e: Entry) {
		if (single) return goTree(e.id);
		const c = geo.find((x) => circles.some((y) => y.uid === x.uid && y.kind !== 'c' && y.id === e.id));
		pendingAt = treeSpot(c?.y);
		card.close(false);
		return spawnEty(e.id, displayLemma(e));
	}

	/** A tree is saved as the person left it: its folds, moved arrows and chosen tree. */
	const etySaveItem = (e: Extra & { ety: EtyState }) => ({
		type: 'etymology' as const,
		title: e.ety.title,
		...((LOCALES as readonly string[]).includes(e.ety.lang) ? { lang: e.ety.lang as Lang } : {}),
		screen: 'canvas' as const,
		query: `?ety=${encodeURIComponent(e.ety.word)}`,
		ety: $state.snapshot(e.ety),
		settings: settings.forItem()
	});
	function saveEty(uid: string) {
		const e = extras.find((x) => x.uid === uid);
		if (!e?.ety) return;
		if (single && etySaved(e as Extra & { ety: EtyState }, true)) return saveBoard();
		saved.add(etySaveItem(e as Extra & { ety: EtyState }));
		say(m.savedIt);
	}
	/** The tree of an item open on its own screen isn't saved as it is while the item's settings are changed; `same`: only whether it is that tree. */
	const etySaved = (e: Extra & { ety: EtyState }, same = false) => saved.has(etySaveItem(e)) && (same || !(single && settings.itemChanged));

	const noteSaveItem = (e: Extra) => ({
		type: 'element' as const,
		kind: 'note' as const,
		title: (e.text ?? '').trim().split('\n')[0].slice(0, 80),
		screen: 'canvas' as const,
		query: '',
		text: e.text ?? '',
		settings: settings.forItem()
	});
	function saveNote(uid: string) {
		const e = extras.find((x) => x.uid === uid);
		if (!e || e.kind !== 'note' || !e.text?.trim()) return;
		if (single && noteSaved(e, true)) return saveBoard();
		saved.add(noteSaveItem(e));
		say(m.savedIt);
	}
	const noteSaved = (e: Extra, same = false) => !!e.text?.trim() && saved.has(noteSaveItem(e)) && (same || !(single && settings.itemChanged));

	/** Keeps the whole canvas or diagram on the Saved screen, as it is now. */
	function saveBoard() {
		if (onsaveitem) {
			onsaveitem();
			savedSig = current;
			say(m.savedIt);
			return;
		}
		const title = circles.map(circleName).filter(Boolean).join(' · ') || titles[screen];
		save();
		const sig = current ?? snapshot();
		const item = saved.add({ type: screen === 'canvas' ? 'canvas' : 'diagram', title, screen, query: boardQuery(whole(circles)), layout: prefs.layout(store), sig, settings: settings.forItem(), preview: previewOf() });
		savedWith = item.settings ?? {};
		savedFrom = item.id;
		savedSig = sig;
		prefs.setJSON(`saved-sig:${store}`, { sig, id: item.id });
		say(m.savedIt);
	}
	/** The saved item this canvas was last saved as: saving again updates it instead of adding another. */
	let savedFrom = $state<string | undefined>(undefined);
	onMount(() => {
		const s = prefs.getJSON<{ sig: string; id: string }>(`saved-sig:${store}`);
		const item = s && saved.items.find((x) => x.id === s.id);
		if (s && item) {
			savedWith = item.settings ?? {};
			savedSig = s.sig;
			savedFrom = s.id;
		}
	});

	/** A linked group saved on its own, as a small study board of just those things, where they are. */
	function saveGroup(g: string) {
		const cs = circles.filter((c) => c.g === g);
		const ex = extras.filter((e) => e.g === g);
		if (cs.length + ex.length < 2) return;
		const names = [...cs.map(circleName), ...ex.map((e) => nameOfThing(e.uid))].filter(Boolean);
		const ids = new Set(cs.map((c) => c.uid));
		// What was moved by hand inside these circles alone stays where it is; the key of each names its circles.
		const on = new Set(circles.map((c) => c.uid));
		const inside = (key: string) => {
			const uids = key.split(/[|+]/).filter((u) => on.has(u));
			return uids.length > 0 && uids.every((u) => ids.has(u));
		};
		const moves = Object.fromEntries(Object.entries($state.snapshot(labelMoves)).filter(([key]) => inside(key)));
		saved.add({
			type: 'canvas',
			title: names.join(' · ') || titles.canvas,
			screen: 'canvas',
			query: boardQuery(cs),
			// Their sizes too: some meanings may be left out here that show where the group is opened.
			layout: { circles: $state.snapshot(cs), lastUid: cs.at(-1)?.uid ?? null, extras: $state.snapshot(ex), moves, r0: Object.fromEntries(Object.entries(radiiNow()).filter(([u]) => ids.has(u))) },
			settings: settings.forItem(),
			preview: {
				c: geo.filter((c) => ids.has(c.uid)).map((c) => {
					const it = cs.find((x) => x.uid === c.uid);
					return { x: Math.round(c.x), y: Math.round(c.y), r: c.r, k: c.kind, t: it ? circleName(it) : '' };
				}),
				e: ex.map((e) => ({ k: e.kind, x: Math.round(e.x), y: Math.round(e.y), w: Math.round(e.w), h: Math.round(e.h), t: e.kind === 'note' ? (e.text ?? '').slice(0, 60) : e.card ? cardName(e.card) : (e.ety?.title ?? e.sent?.t) }))
			}
		});
		say(m.savedIt);
	}

	function saveWord(e: Entry) {
		saved.add({ type: 'element', kind: 'word', title: displayLemma(e), lang: e.lang, screen: 'compare', query: boardQuery([{ kind: 'w', id: e.id }]), settings: settings.forItem() });
		say(m.savedIt);
	}
	function saveMeaning(concept: string) {
		saved.add({ type: 'element', kind: 'meaning', title: gloss(concept), screen: 'meaning', query: boardQuery([{ kind: 'c', id: concept }]), settings: settings.forItem() });
		say(m.savedIt);
	}

	function openAdd(ev: MouseEvent) {
		pendingAt = null;
		if (screen === 'canvas') {
			startPlacing();
			return;
		}
		if (adds === 'c') {
			dialog?.open();
			return;
		}
		if (!stage) return;
		const s = stage.getBoundingClientRect();
		const b = addBtn?.getBoundingClientRect();
		// From the keyboard there is no pointer: open under the button.
		const x = ev.detail === 0 && b ? b.left - s.left : ev.clientX - s.left;
		const y = ev.detail === 0 && b ? b.bottom - s.top + 6 : ev.clientY - s.top + 12;
		addPop?.openAt(x, y, addBtn);
	}

	/** A tree whose list was asked to move it: the next drag on it does, and its corners resize it. */
	let treeMode = $state<{ uid: string } | null>(null);
	const treeEls: Record<string, ReturnType<typeof EtymologyTree> | undefined> = $state({});
	/** The tree under the pointer. The plane takes the pointer on a press, so a click between the steps names only the plane: there the boxes decide, the one drawn last first. */
	function treeAt(ev: MouseEvent): string | null {
		const tgt = ev.target as Element;
		if (!tgt.closest('.plane')) return null;
		const at = tgt.closest<HTMLElement>('[data-ety]')?.dataset.ety;
		if (at) return at;
		if (!tgt.classList.contains('plane')) return null;
		const p = worldPoint(ev.clientX, ev.clientY);
		return etyItems.findLast((e) => p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h)?.uid ?? null;
	}
	/** The tree a press is meant for: between its steps, a circle or shape there that is smaller than it goes first. */
	function pressedTree(ev: MouseEvent): string | null {
		const uid = treeAt(ev);
		if (!uid || linkPick || !(ev.target as Element).classList.contains('plane')) return uid;
		return bodyAt(worldPoint(ev.clientX, ev.clientY), extras.find((x) => x.uid === uid)) ? null : uid;
	}
	/** What can be done with a tree: the same list for a double click and a right click. */
	function treeItems(uid: string): CtxItem[] {
		const x = extras.find((e): e is Extra & { ety: EtyState } => e.uid === uid && !!e.ety);
		if (!x) return [];
		const ask = () => {
			selected = uid;
			treeMode = { uid };
			notice = m.etyMoveHint;
			// The arrow keys do it too, from the handle.
			tick().then(() => stage?.querySelector<HTMLElement>(`[data-ety="${uid}"] .grip`)?.focus({ preventScroll: true }));
		};
		const g = groupOf(uid);
		return [
			{ label: m.etyMove, run: ask },
			...linkItem(uid),
			{ label: m.saveShort, run: () => saveEty(uid) },
			...(treeEls[uid]?.isChanged() ? [{ label: m.etyReset, run: () => treeEls[uid]?.reset() }] : []),
			...(g && membersOf(g).length > 1 ? [{ label: m.saveGroup, run: () => saveGroup(g) }] : []),
			{ label: m.close, run: () => removeExtra(uid), danger: true }
		];
	}

	/** Where a double click asked to add something: a small + waits there until it is pressed (note 20). */
	let plusAt = $state<{ x: number; y: number } | null>(null);
	let plusEl: HTMLButtonElement | undefined = $state();
	function onstagedbl(ev: MouseEvent) {
		const tgt = ev.target as Element;
		if (!stage || placing || placingSaved || linkPick) return;
		const uid = pressedTree(ev);
		if (uid) {
			if (tgt.closest('a, button:not(.form), .hint, .bar')) return;
			const s = stage.getBoundingClientRect();
			selected = uid;
			openCtx(ev.clientX - s.left, ev.clientY - s.top, treeItems(uid));
			return;
		}
		if (single || !tgt.closest('.plane') || tgt.closest('button, a, input, select, [data-no-pan], .region')) return;
		plusAt = worldPoint(ev.clientX, ev.clientY);
		tick().then(() => plusEl?.focus({ preventScroll: true }));
	}
	/** The + pressed: what a double click there adds. */
	function addAtPlus() {
		if (!plusAt || !stage) return;
		const at = plusAt;
		plusAt = null;
		addThere(at.x * view.k + view.x, at.y * view.k + view.y);
	}
	function addThere(px: number, py: number) {
		// On the study board it adds the kind of thing the Add button has chosen.
		if (screen === 'canvas') {
			placing = chosen;
			placeAt(px, py);
			return;
		}
		pendingAt = { x: (px - view.x) / view.k, y: (py - view.y) / view.k };
		if (adds === 'c') dialog?.open();
		else addPop?.openAt(px, py, document.querySelector<HTMLElement>('.plane'));
	}

	async function add(r: Ref, label: string) {
		if (!data) return;
		cleared = false;
		warn = '';
		dismissHint(false);
		// Its card's Etymology button is one press away.
		if (r.kind !== 'c') etySource.early([r.id]);
		// The same word across or meaning twice adds nothing new: show the one already there.
		const same = r.kind !== 'w' ? circles.find((c) => refKey(c) === refKey(r)) : undefined;
		if (same) {
			pendingAt = null;
			notice = label;
			return;
		}
		await readRefs([r]);
		if (!valid(r)) {
			warn = m.notFound;
			return;
		}
		// A word that joins a diagram of words starts bigger, and bigger again when the diagram already
		// has two or more, so its own meanings keep room beside the overlaps (notes P1, P14).
		const words = !pendingAt && r.kind === 'w' ? circles.filter((x) => x.kind === 'w').length : 0;
		const c: Item = { uid: newUid(), ...r, x: 0, y: 0, s: words >= 2 ? 1.6 : words === 1 ? 1.3 : 1 };
		circles = [...circles, c];
		const p = spotFor(c, circles.slice(0, -1), pendingAt);
		pendingAt = null;
		lastUid = c.uid;
		await setCircles(circles.map((x) => (x.uid === c.uid ? { ...x, ...p } : x)));
		showNew(c.uid);
		notice = fill(m.wordAdded, { a: label });
	}

	const addEntry = (e: Entry) => (pendingEty ? spawnEty(e.id, displayLemma(e)) : add({ kind: 'w', id: e.id }, displayLemma(e)));
	/** The app's words from an Arabic root, those with the most meanings first. */
	async function rootWords(root: string): Promise<string[]> {
		// A word with several readings from the root is listed once for each.
		const ids = [...new Set((await dictionary.root(root)).flatMap((w) => (w.id ? [w.id] : [])))];
		await dictionary.ensureEntries(ids).catch(() => {});
		const many = (id: string) => data?.entries.get(id)?.senses.length ?? 0;
		return ids.sort((a, b) => many(b) - many(a));
	}
	/** An earlier form or a root found in the etymology search. */
	function addForm(id: string, title: string) {
		pendingEty = false;
		void spawnEty(id, title);
	}
	const addAcross = (e: Entry, l: Lang) => add({ kind: 'a', id: e.id, l }, displayLemma(e));
	const addMeaning = (id: string) => add({ kind: 'c', id }, gloss(id));

	/** A saved word, word across or etymology picked from the add list: it goes where the add was asked for. */
	async function pickSaved(x: SavedItem): Promise<Entry | void> {
		const at = pendingAt ?? viewMiddle();
		if (x.type === 'etymology') {
			pendingEty = false;
			pendingAt = null;
			return insertSaved(x, at);
		}
		const r = parseBoard(x.query, x.screen)[0];
		if (!r) return;
		if (adds !== 'a') return void add({ kind: 'w', id: r.id }, x.title);
		// A word saved with its language goes straight in; a word on its own is asked where it goes.
		if (r.l) return void add({ kind: 'a', id: r.id, l: r.l }, x.title);
		await readRefs([r]);
		return data?.entries.get(r.id);
	}

	/** "Add to compare" on a word's card: here when this canvas is the compare one or the shared one, otherwise on the compare screen. */
	function addToCompare(e: Entry) {
		if (screen === 'compare' || screen === 'canvas') {
			card.close(false);
			return add({ kind: 'w', id: e.id }, displayLemma(e));
		}
		return goto(addHref(base, locale, 'compare', { kind: 'w', id: e.id }));
	}
	const meaningHref = (concept: string) => addHref(base, locale, 'meaning', { kind: 'c', id: concept });

	async function setTarget(uid: string, l: Lang) {
		const i = circles.findIndex((c) => c.uid === uid);
		if (i < 0) return;
		const next = circles.map((c) => (c.uid === uid ? { ...c, l } : c));
		await setCircles(next);
		await tick();
		// The pockets may have grown into a neighbour: move the circle clear of it.
		const j = circles.findIndex((c) => c.uid === uid);
		if (j >= 0 && boardCheck(geo) !== 'ok') {
			const p = rightOf(geoOf(circles.filter((c) => c.uid !== uid)), radiusOf(circles[j]));
			circles[j] = { ...circles[j], ...p };
			save();
		}
	}

	async function remove(uid: string) {
		const c = circles.find((x) => x.uid === uid);
		if (!c) return;
		const name = c.kind === 'c' ? gloss(c.id) : entryOf(c) ? displayLemma(entryOf(c)!) : '';
		if (lastUid === uid) lastUid = circles.filter((x) => x.uid !== uid).at(-1)?.uid ?? null;
		warn = '';
		await setCircles(circles.filter((x) => x.uid !== uid));
		notice = fill(m.wordRemoved, { a: name });
		await tick();
		addBtn?.focus();
	}

	async function clearAll() {
		if (!circles.length && !extras.length) return;
		cleared = true;
		extras = [];
		labelMoves = {};
		linkPick = null;
		warn = '';
		picked = new Set();
		dropRare = false;
		await setCircles([], true);
		notice = m.cleared;
		await tick();
		addBtn?.focus();
	}

	async function restore() {
		cleared = false;
		await undoStep();
		await tick();
		addBtn?.focus();
	}

	type Drag = {
		uid: string;
		mode: 'move' | 'size';
		sx: number;
		sy: number;
		ox: number;
		oy: number;
		os: number;
		d0: number;
		moved: number;
		/** The pointer that drags: a second finger on the canvas moves nothing. */
		pid: number;
		/** Linked things as they were when the drag began: they follow it. */
		group?: { circles: Item[]; extras: Extra[] };
	};
	let drag = $state<Drag | null>(null);

	function worldPoint(cx: number, cy: number) {
		const s = stage!.getBoundingClientRect();
		return { x: (cx - s.left - view.x) / view.k, y: (cy - s.top - view.y) / view.k };
	}

	function start(uid: string, mode: Drag['mode'], ev: PointerEvent) {
		// A drag can also start from a move (a big word dragged): only a press says which button.
		if (ev.type === 'pointerdown' && ev.pointerType === 'mouse' && ev.button !== 0) return;
		const c = circles.find((x) => x.uid === uid);
		if (!c || !stage) return;
		ev.preventDefault();
		ev.stopPropagation();
		(ev.currentTarget as Element | null)?.setPointerCapture?.(ev.pointerId);
		const p = worldPoint(ev.clientX, ev.clientY);
		// The same array the layout was made from, so starting a drag doesn't redo the layout of the text.
		frozen = geo;
		const g = c.g && membersOf(c.g).length > 1 ? c.g : undefined;
		drag = {
			uid,
			mode,
			sx: ev.clientX,
			sy: ev.clientY,
			ox: c.x,
			oy: c.y,
			os: c.s,
			d0: Math.max(20, Math.hypot(p.x - c.x, p.y - c.y)),
			moved: 0,
			pid: ev.pointerId,
			group: g ? { circles: $state.snapshot(circles.filter((x) => x.g === g && x.uid !== uid)) as Item[], extras: $state.snapshot(extras.filter((x) => x.g === g)) as Extra[] } : undefined
		};
	}

	// Pointer moves can come faster than the screen redraws; apply only the latest one, once per frame.
	let moveFrame = 0;
	let lastMove: { clientX: number; clientY: number } | null = null;
	function ondragmove(ev: PointerEvent) {
		if (!drag || ev.pointerId !== drag.pid) return;
		// Let go where the page didn't hear it: drop here instead of dragging on with no button held.
		if (ev.pointerType === 'mouse' && ev.buttons === 0) return ondragend();
		lastMove = { clientX: ev.clientX, clientY: ev.clientY };
		if (!moveFrame) moveFrame = requestAnimationFrame(applyMove);
	}
	function applyMove() {
		moveFrame = 0;
		const ev = lastMove;
		if (!drag || !ev) return;
		const i = circles.findIndex((x) => x.uid === drag!.uid);
		if (i < 0) return;
		drag.moved = Math.max(drag.moved, Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy));
		// Only a real drag: a press on a picked circle leaves its open card open.
		if (drag.moved >= 4 && card.active) card.close(false);
		if (drag.mode === 'move') {
			const dx = (ev.clientX - drag.sx) / view.k;
			const dy = (ev.clientY - drag.sy) / view.k;
			circles[i] = { ...circles[i], x: drag.ox + dx, y: drag.oy + dy };
			if (drag.group) moveGroupFrom(drag.group, dx, dy);
		} else {
			const p = worldPoint(ev.clientX, ev.clientY);
			const d = Math.hypot(p.x - drag.ox, p.y - drag.oy);
			let f = (drag.os * d) / drag.d0 / drag.os;
			if (drag.group) f = groupFactor([{ ...circles[i], s: drag.os }, ...drag.group.circles], f);
			const s = drag.group ? clampScale(circles[i], drag.os * f) : fitScale(circles[i], drag.os * f);
			circles[i] = { ...circles[i], s };
			if (drag.group) sizeGroupFrom(drag.group, s / drag.os, { x: drag.ox, y: drag.oy });
		}
	}

	/** Linked things at their places from the start of the drag, moved by (dx, dy). */
	function moveGroupFrom(gr: { circles: Item[]; extras: Extra[] }, dx: number, dy: number) {
		const cs = new Map(gr.circles.map((c) => [c.uid, c]));
		const es = new Map(gr.extras.map((e) => [e.uid, e]));
		circles = circles.map((c) => (cs.has(c.uid) ? { ...c, x: cs.get(c.uid)!.x + dx, y: cs.get(c.uid)!.y + dy } : c));
		extras = extras.map((e) => (es.has(e.uid) ? { ...e, x: Math.round(es.get(e.uid)!.x + dx), y: Math.round(es.get(e.uid)!.y + dy) } : e));
	}
	/** Linked things at their sizes from the start of the drag, grown by f around the circle that leads. */
	function sizeGroupFrom(gr: { circles: Item[]; extras: Extra[] }, f: number, at: { x: number; y: number }) {
		const cs = new Map(gr.circles.map((c) => [c.uid, c]));
		const es = new Map(gr.extras.map((e) => [e.uid, e]));
		circles = circles.map((c) => (cs.has(c.uid) ? growCircle(cs.get(c.uid)!, f, at) : c));
		extras = extras.map((e) => (es.has(e.uid) ? growExtra(es.get(e.uid)!, f, at) : e));
	}

	const why = (check: Check) => (check === 'three' ? m.maxThree : check === 'covered' ? m.noCover : check === 'overlap' ? m.noOverlap : '');

	/**
	 * Something was put down: it stays there when that is allowed, and otherwise goes to the nearest place
	 * that is, saying why. What was dragged never jumps back to where it came from.
	 */
	function land(moving: Set<string>, g?: string): boolean {
		const all = geo;
		const check = moveCheck(all, moving);
		if (check === 'ok') {
			warn = '';
			return true;
		}
		const r = Math.max(...all.filter((c) => moving.has(c.uid)).map((c) => c.r));
		const got = nearestOk((dx, dy) => moveCheck(all.map((c) => (moving.has(c.uid) ? { ...c, x: c.x + dx, y: c.y + dy } : c)), moving) === 'ok', r * 8, Math.max(8, r / 30));
		warn = why(check);
		if (!got) return false;
		circles = circles.map((c) => (moving.has(c.uid) ? { ...c, x: c.x + got.dx, y: c.y + got.dy } : c));
		if (g) extras = extras.map((e) => (e.g === g ? { ...e, x: Math.round(e.x + got.dx), y: Math.round(e.y + got.dy) } : e));
		return true;
	}

	function ondragend(ev?: PointerEvent) {
		if (!drag || (ev && ev.pointerId !== drag.pid)) return;
		// Apply the last position before letting go, so the release lands where the pointer is.
		if (moveFrame) {
			cancelAnimationFrame(moveFrame);
			applyMove();
		}
		lastMove = null;
		const d = drag;
		drag = null;
		const before = frozen ?? geo;
		frozen = null;
		if (d.moved < 4) return putBack(d);
		refitInDrag = false;
		settle(d.uid, before, d.mode === 'move', { x: d.ox, y: d.oy, s: d.os }, d);
	}
	/** Everything a drag moved, as it was when it began. */
	function putBack(d: Drag) {
		const i = circles.findIndex((x) => x.uid === d.uid);
		if (i >= 0) circles[i] = { ...circles[i], x: d.ox, y: d.oy, s: d.os };
		if (d.group) {
			const cs = new Map(d.group.circles.map((c) => [c.uid, c]));
			const es = new Map(d.group.extras.map((e) => [e.uid, e]));
			circles = circles.map((c) => cs.get(c.uid) ?? c);
			extras = extras.map((e) => es.get(e.uid) ?? e);
		}
		if (!refitInDrag) return;
		refitInDrag = false;
		land(new Set([d.uid, ...(d.group?.circles.map((c) => c.uid) ?? [])]), circles[i]?.g);
		save();
	}
	/** A second finger came down while one was dragging: the two zoom instead, and nothing has moved. */
	function cancelDrag() {
		if (!drag) return;
		if (moveFrame) cancelAnimationFrame(moveFrame);
		moveFrame = 0;
		lastMove = null;
		const d = drag;
		drag = null;
		frozen = null;
		putBack(d);
	}

	/** After a move or resize: join or part it clearly, find it an allowed place, and say what changed. */
	function settle(uid: string, before: Circle[], tidy: boolean, was: { x: number; y: number; s: number }, d?: Drag) {
		const i = circles.findIndex((x) => x.uid === uid);
		if (i < 0) return;
		const kind = circles[i].kind;
		const g = circles[i].g && membersOf(circles[i].g!).length > 1 ? circles[i].g : undefined;
		const moving = new Set(g ? circles.filter((c) => c.g === g).map((c) => c.uid) : [uid]);
		const joinedTo = (cs: Circle[]) => {
			const ws = cs.filter((c) => circles.find((x) => x.uid === c.uid)?.kind === 'w');
			const adj = adjacency(ws);
			return ws.filter((c) => c.uid !== uid && adj(c.uid, uid)).map((c) => c.uid);
		};
		const pre = kind === 'w' ? joinedTo(before) : [];
		if (circles[i].s !== was.s) {
			// Resized into something it can't touch: the largest size that is allowed.
			const check = moveCheck(geo, moving, !!g);
			if (check === 'ok') warn = '';
			else {
				const to = circles[i].s;
				const size = (s: number) => {
					circles[i] = { ...circles[i], s: Math.round(s * 100) / 100 };
					if (d?.group) sizeGroupFrom(d.group, circles[i].s / was.s, was);
					return moveCheck(geo, moving, !!g) === 'ok';
				};
				let ok = false;
				if (d?.group || !g) for (let n = 1; n <= 20 && !ok; n++) ok = size(to + ((was.s - to) * n) / 20);
				if (!ok) land(moving, g);
				warn = why(check);
			}
		} else {
			if (tidy && kind === 'w' && !g) {
				const p = tidyDrop(
					geo.filter((c) => c.kind === 'w'),
					uid,
					new Set(pre)
				);
				circles[i] = { ...circles[i], x: p.x, y: p.y };
			}
			if (!land(moving, g)) {
				if (d) putBack(d);
				else circles[i] = { ...circles[i], ...was };
			}
		}
		const post = kind === 'w' ? joinedTo(geo) : [];
		const e = entryOf(circles[i]);
		const other = circles.find((c) => c.uid === post.find((u) => !pre.includes(u)));
		const oe = other ? entryOf(other) : null;
		if (e && oe) notice = fill(m.mergedWith, { a: displayLemma(e), b: displayLemma(oe) });
		else if (e && pre.length && !post.length) notice = fill(m.separated, { a: displayLemma(e) });
		lastUid = uid;
		save();
	}

	let nudgeTimer: ReturnType<typeof setTimeout> | undefined;
	let nudgeFrom: { uid: string; before: Circle[]; was: { x: number; y: number; s: number } } | null = null;
	/** Presses of the arrow keys on one circle are one move, put down once they stop. */
	function endNudge() {
		clearTimeout(nudgeTimer);
		const f = nudgeFrom;
		nudgeFrom = null;
		if (f) settle(f.uid, f.before, false, f.was);
	}
	function nudge(uid: string, dx: number, dy: number) {
		if (nudgeFrom && nudgeFrom.uid !== uid) endNudge();
		const i = circles.findIndex((x) => x.uid === uid);
		if (i < 0) return;
		if (!nudgeFrom) nudgeFrom = { uid, before: geo.map((x) => ({ ...x })), was: { x: circles[i].x, y: circles[i].y, s: circles[i].s } };
		circles[i] = { ...circles[i], x: circles[i].x + dx, y: circles[i].y + dy };
		if (circles[i].g) shiftGroup(circles[i].g!, uid, dx, dy);
		clearTimeout(nudgeTimer);
		nudgeTimer = setTimeout(endNudge, 350);
	}

	/**
	 * The nearest scale to `s` at which a word circle neither covers another word circle nor
	 * disappears inside one, so growing stops at the edge instead of swallowing a neighbour. The other
	 * kinds only keep to the smallest and largest size.
	 */
	function fitScale(c: Item, s: number): number {
		if (c.kind !== 'w') return clampScale(c, s);
		const r0 = shapes.get(c.uid)?.r0 ?? 250;
		const me = { uid: c.uid, x: c.x, y: c.y, r: radiusOf(c) };
		const [lo, hi] = radiusRange(
			me,
			geo.filter((o) => o.kind === 'w' && o.uid !== c.uid)
		);
		const min = shapes.get(c.uid)?.min ?? MIN_SCALE;
		const want = Math.min(MAX_SCALE, Math.max(min, s));
		// Scales are kept to two decimals: round toward the allowed side of a limit.
		if (want * r0 > hi) return Math.max(min, Math.floor((hi / r0) * 100) / 100);
		if (want * r0 < lo) return Math.min(MAX_SCALE, Math.ceil((lo / r0) * 100) / 100);
		return Math.round(want * 100) / 100;
	}

	function rescale(uid: string, s: number) {
		const i = circles.findIndex((x) => x.uid === uid);
		if (i < 0) return;
		const c = circles[i];
		const was = { x: c.x, y: c.y, s: c.s };
		const before = geo.map((x) => ({ ...x }));
		if (c.g && was.s) {
			const f = groupFactor(circles.filter((x) => x.g === c.g), s / was.s);
			circles[i] = { ...c, s: clampScale(c, was.s * f) };
			scaleGroup(c.g, new Set([uid]), circles[i].s / was.s, was);
		} else circles[i] = { ...c, s: fitScale(c, s) };
		settle(uid, before, false, was);
	}

	/**
	 * A meaning held and dropped somewhere: it stays there, or at the nearest free spot of its own part of
	 * the diagram, and nothing else moves.
	 */
	function moveLabel(key: string, x: number, y: number) {
		if (!model) return;
		const gr = model.groups.find((g) => g.labels.some((l) => l.key === key));
		const l = gr?.labels.find((x) => x.key === key);
		if (!gr || !l || l.heading) return;
		const home = l.b ? gr.bubbles?.find((b) => b.key === l.b) : undefined;
		const ins: Circle[] = home ? [{ uid: 'b', x: home.x, y: home.y, r: home.r }] : gr.part.ins;
		const outs = home ? [] : gr.part.outs;
		const at = { uids: gr.key.split('+') };
		const others = gr.labels.map((o) => ({ ...o, uids: at.uids }));
		const e = lod.labels[key]?.e ?? 1;
		const taken = takenFor({ key, uids: at.uids, b: l.b }, others, model.fixed, new Map([[gr.key, gr.bubbles ?? []]]));
		// Kept clear of the others as they show now too, larger when zoomed out.
		for (const o of others) if (o.key !== key && !lod.labels[o.key]?.out) taken.push({ ...o, w: o.w * lod.labels[o.key].e, h: o.h * lod.labels[o.key].e });
		const p = freeSpot({ x, y }, { w: l.w * e, h: l.h * e }, ins, outs, taken) ?? freeSpot({ x, y }, l, ins, outs, []);
		warn = !p || !inRegion(x, y, 2, 2, ins, outs, 0) ? m.meaningMoveRefused : '';
		if (!p) return;
		const c = home ?? { x: ins.reduce((a, c) => a + c.x, 0) / ins.length, y: ins.reduce((a, c) => a + c.y, 0) / ins.length, r: ins[0].r };
		labelMoves = { ...labelMoves, [key]: { dx: (p.x - c.x) / c.r, dy: (p.y - c.y) / c.r, ...(home ? { b: home.key } : {}) } };
		save();
		notice = fill(m.meaningMoved, { a: covers(l.concept, l.sides.map((x) => x.sense)) ? m.covered : l.text });
	}

	/* ---- Pressing a circle or a shape anywhere picks it; dragging it from there then moves it ---- */

	/** The circle ("c:uid" things) or shape picked with a press on its body. */
	let selected = $state<string | null>(null);
	/** The smallest circle or shape under a point of the canvas. */
	function bodyAt(p: { x: number; y: number }, within?: Extra): string | null {
		const hits = [
			...geo.filter((c) => Math.hypot(p.x - c.x, p.y - c.y) <= c.r).map((c) => ({ uid: c.uid, size: Math.PI * c.r * c.r })),
			...extras.filter((e) => (e.kind === 'square' || e.kind === 'circle') && inShape(e, p.x, p.y)).map((e) => ({ uid: e.uid, size: e.w * e.h }))
		];
		const got = hits.sort((a, b) => a.size - b.size)[0];
		return got && (!within || got.size < within.w * within.h) ? got.uid : null;
	}
	/** A press on the empty canvas: on the body of the picked circle or shape it starts moving it, and the canvas stays still. */
	function onpress(ev: PointerEvent): boolean {
		if (!selected || placing || placingSaved || linkPick || !stage) return false;
		const p = worldPoint(ev.clientX, ev.clientY);
		const c = geo.find((x) => x.uid === selected);
		if (c && Math.hypot(p.x - c.x, p.y - c.y) <= c.r) {
			start(c.uid, 'move', ev);
			return true;
		}
		const e = extras.find((x) => x.uid === selected);
		if (e && !byCorner(e) && inShape(e, p.x, p.y)) {
			extrasEl?.grab(e.uid, ev);
			return true;
		}
		return false;
	}
	let extrasEl: Extras | undefined = $state();

	/* ---- Cards next to a word or a meaning ---- */

	let cardEl: HTMLElement | null = $state(null);
	const card: CardState = new CardState(
		() => stage,
		(id) => centreOf(id),
		() => Math.min(3, cardZoom(view.k) * cardSize.z(activeWord ? 'word' : activeStep ? 'step' : 'meaning'))
	);

	/** Screen point at the middle of the circles an item belongs to, so its card opens facing away from them. */
	function centreOf(id: string): { x: number; y: number } | null {
		if (!stage) return null;
		let { uids } = cardIdParts(id);
		if (!id.startsWith('m:')) {
			const uid = uids[0];
			const ws = geo.filter((c) => c.kind === 'w');
			const adj = adjacency(ws);
			// A "Translate a word" circle has the same kind of card, and stands apart from the word circles.
			uids = [uid, ...(id.startsWith('w:') && ws.some((c) => c.uid === uid) ? ws.filter((c) => adj(c.uid, uid)).map((c) => c.uid) : [])];
		}
		const cs = geo.filter((c) => uids.includes(c.uid));
		if (!cs.length) return null;
		const s = stage.getBoundingClientRect();
		const wx = cs.reduce((a, c) => a + c.x, 0) / cs.length;
		const wy = cs.reduce((a, c) => a + c.y, 0) / cs.length;
		return { x: s.left + view.x + wx * view.k, y: s.top + view.y + wy * view.k };
	}

	/** The meaning card that is open: a shared meaning, a pocket, or the middle of a meaning circle. */
	const activeMeaning = $derived.by((): { concept: string; sides: { entry: Entry; sense: Sense }[]; link: boolean } | null => {
		const id = card.active;
		if (!id || !drawn || !data) return null;
		if (id.startsWith('m:')) {
			for (const g of drawn.groups) for (const l of g.labels) if (l.card === id) return covers(l.concept, l.sides.map((x) => x.sense)) ? null : { concept: l.concept, sides: l.sides, link: true };
			return null;
		}
		if (id.startsWith('p:')) {
			const { uids, concept } = cardIdParts(id);
			const c = circles.find((x) => x.uid === uids[0]);
			const e = c ? entryOf(c) : null;
			const sense = e?.senses.find((s) => s.concept === concept);
			return e && sense && concept && !covers(concept, [sense]) ? { concept, sides: [{ entry: e, sense }], link: true } : null;
		}
		if (id.startsWith('k:')) {
			const c = circles.find((x) => x.uid === id.slice(2));
			if (!c || circleCovered(c)) return null;
			// One word for each language, so the card stays short.
			const words = (shapes.get(c.uid)?.words ?? []).filter((e) => !data || !covers(c.id, [senseOf(data, e, c.id)])).filter((e, i, all) => all.findIndex((x) => x.lang === e.lang) === i);
			return { concept: c.id, sides: words.flatMap((entry) => { const sense = data && senseOf(data, entry, c.id); return sense ? [{ entry, sense }] : []; }), link: false };
		}
		return null;
	});

	/** The word card that is open: a word circle's word, or a word for a meaning. */
	const activeWord = $derived.by((): { entry: Entry; sense?: Sense; add: boolean } | null => {
		const id = card.active;
		if (!id || !data) return null;
		if (id.startsWith('w:')) {
			const c = circles.find((x) => x.uid === id.slice(2));
			const e = c ? entryOf(c) : null;
			return e ? { entry: e, add: c!.kind === 'a' } : null;
		}
		if (id.startsWith('v:')) {
			const { concept, word } = cardIdParts(id);
			const e = word ? data.entries.get(word) : undefined;
			const sense = e && concept ? senseOf(data, e, concept) : undefined;
			return e && !(concept && covers(concept, [sense])) ? { entry: e, sense, add: true } : null;
		}
		return null;
	});
	// Hidden from another tab, or by the button, while its card was open: the card goes for good, not only while it is covered.
	$effect(() => {
		if (covering && data && card.active && !card.active.startsWith('s:') && !activeMeaning && !activeWord) untrack(() => card.close(false));
	});

	/** The step of an etymology whose card is open: "s:", the tree and the step. */
	function stepFor(id: string): StepInfo | null {
		const at = id.indexOf('|');
		return id.startsWith('s:') ? (treeEls[id.slice(2, at)]?.stepOf(id.slice(at + 1)) ?? null) : null;
	}
	const activeStep = $derived(card.active ? stepFor(card.active) : null);

	/* ---- Cards the person pressed open: things of the canvas until they delete them ---- */

	const wordSaved = (id: string) => saved.has({ type: 'element', kind: 'word', title: '', screen: 'compare', query: boardQuery([{ kind: 'w', id }]) });
	const meaningSaved = (id: string) => saved.has({ type: 'element', kind: 'meaning', title: '', screen: 'meaning', query: boardQuery([{ kind: 'c', id }]) });

	const cardItems = $derived(extras.filter((e): e is Extra & { card: CardItem } => e.kind === 'card' && !!e.card));
	const cardEls: Record<string, CanvasCard | undefined> = {};
	let frontCard = $state<string | null>(null);
	/** What each card was opened from, for the focus to go back to. */
	const openedFrom = new Map<string, HTMLElement>();
	/** Set while a preview turns into a card of the canvas, so that nothing fades in between. */
	let keeping = $state(false);
	/** The words on the canvas that have a meaning: its card names them too. */
	const alsoWith = (concept: string) => circles.filter((c) => c.kind === 'w' && entryOf(c)?.senses.some((s) => s.concept === concept)).map((c) => c.id);
	/** Whether a card is about an offensive meaning, or was opened from one. */
	const sensesOf = (c: CardItem) => {
		const concept = c.k === 'meaning' ? c.id : c.c;
		return (c.k === 'meaning' ? [...(c.words ?? []), ...alsoWith(c.id)] : [c.id]).map((id) => data?.entries.get(id)?.senses.find((s) => s.concept === concept));
	};
	const cardOffends = (e: { card: CardItem }) => offends(sensesOf(e.card));
	/** What a thing is called where the person reads it: a covered card doesn't say what it hides. */
	function shownName(uid: string): string {
		const c = extras.find((x) => x.uid === uid)?.card;
		const concept = c && (c.k === 'meaning' ? c.id : c.c);
		return c && concept && covers(concept, sensesOf(c)) ? m.covered : nameOfThing(uid);
	}
	function cardName(c: CardItem): string {
		if (c.k === 'meaning') return gloss(c.id);
		if (c.k === 'step') return c.step?.form.t || c.id.split('|')[0];
		const e = data?.entries.get(c.id);
		return e ? displayLemma(e) : c.id.slice(3);
	}
	/** What a card opened by this item on the canvas is about. */
	function cardKeyOf(id: string): string | null {
		const { uids, concept, word } = cardIdParts(id);
		const of = circles.find((c) => c.uid === uids[0]);
		if (id.startsWith('w:')) return of ? cardKey({ k: 'word', id: of.id }) : null;
		if (id.startsWith('k:')) return of ? cardKey({ k: 'meaning', id: of.id }) : null;
		if (id.startsWith('s:')) {
			const step = stepFor(id);
			return step ? cardKey({ k: 'step', id: formKey(step.form.l, step.form.t) }) : null;
		}
		if (id.startsWith('v:')) return word ? cardKey({ k: 'word', id: word }) : null;
		return concept ? cardKey({ k: 'meaning', id: concept }) : null;
	}
	const keptCard = (id: string) => {
		const key = cardItems.length ? cardKeyOf(id) : null;
		return key ? cardItems.find((e) => cardKey(e.card) === key) : undefined;
	};

	/** A press on a word or a meaning: its card joins the canvas, or the one already there comes into view. */
	async function pressCard(id: string, el: HTMLElement) {
		const there = keptCard(id);
		if (!there) {
			await card.open(id, el);
			return keepCard(card.pos, el);
		}
		card.close(false);
		openedFrom.set(there.uid, el);
		frontCard = there.uid;
		lastPicked = `x:${there.uid}`;
		await tick();
		// The same press picked the tree the step is in; Delete is for the card.
		lastPicked = `x:${there.uid}`;
		cardEls[there.uid]?.focus();
		showCard(there.uid);
	}

	/** A card dragged by its head or its corner joins the canvas; sized by hand, the next one of its kind opens as large. */
	function dropCard(at: { x: number; y: number }, z: number, sized = false) {
		if (sized) {
			cardSize.set(activeWord ? 'word' : activeStep ? 'step' : 'meaning', z / cardZoom(view.k));
			cardSize.keep();
		}
		return keepCard(at, card.anchor, z);
	}

	/** Moves the view just enough for a card to be seen whole, its head clear of the buttons above. */
	function showCard(uid: string) {
		const e = extras.find((x) => x.uid === uid);
		if (!e || !stage) return;
		const s = stage.getBoundingClientRect();
		// Where it is going to be, not where it is drawn: the canvas may still be gliding from the last move.
		const r = new DOMRect(s.left + view.x + e.x * view.k, s.top + view.y + e.y * view.k, e.w * view.k, e.h * view.k);
		const bar = stage.querySelector('.controls')?.getBoundingClientRect();
		const top = bar && bar.left < r.right && bar.right > r.left ? bar.bottom + 8 : s.top + 8;
		const dx = r.left < s.left + 8 || r.width > s.width - 16 ? s.left + 8 - r.left : Math.min(0, s.right - 8 - r.right);
		const dy = r.top < top || r.height > s.bottom - 8 - top ? top - r.top : Math.min(0, s.bottom - 8 - r.bottom);
		if (Math.abs(dx) > 1 || Math.abs(dy) > 1) plane?.panBy(dx, dy);
	}

	/** The card shown beside an item becomes a thing of the canvas, where it is on the screen and as large. */
	async function keepCard(at: { x: number; y: number }, el: HTMLElement | null = card.anchor, z = card.z) {
		const node = cardEl;
		const about = activeWord
			? { k: 'word' as const, id: activeWord.entry.id, ...(activeWord.sense ? { c: activeWord.sense.concept } : {}) }
			: activeMeaning
				? { k: 'meaning' as const, id: activeMeaning.concept, words: activeMeaning.sides.map((x) => x.entry.id) }
				: activeStep
					? { k: 'step' as const, id: formKey(activeStep.form.l, activeStep.form.t), step: activeStep }
					: null;
		if (!node || !about) return;
		const body = node.querySelector('.hc-body');
		const s = z / view.k;
		const [w, h] = [node.offsetWidth, node.offsetHeight];
		// Cut short by a phone's screen: it keeps that height and scrolls. On a computer it is as tall as what it says.
		const tall = !roomy() && !!body && body.scrollHeight > body.clientHeight + 1;
		// Its size has a zoom of its own; its place is the canvas's.
		const k = view.k;
		const box = { x: (at.x - view.x) / k, y: (at.y - view.y) / k, w: w * s, h: h * s };
		const seen = { x: (8 - view.x) / k, y: (8 - view.y) / k, w: (stageSize.w - 16) / k, h: (stageSize.h - 16) / k };
		const spot = clearOfCards(box, cardItems, seen, 12 / k, 46 / k);
		const e: Extra = { uid: newUid(), kind: 'card', x: Math.round(spot.x), y: Math.round(spot.y), w: Math.round(box.w), h: Math.round(box.h), card: { ...about, s, w, ...(tall ? { h } : {}) } };
		keeping = true;
		await tick();
		// Pressed twice in a hurry: one card.
		if (cardItems.some((x) => cardKey(x.card) === cardKey(about))) {
			keeping = false;
			return card.close(false);
		}
		extras = [...extras, e];
		card.close(false);
		frontCard = e.uid;
		// It has the focus: Delete is for it, not for the circle it was opened from.
		lastPicked = `x:${e.uid}`;
		if (el) openedFrom.set(e.uid, el);
		save();
		await tick();
		keeping = false;
		cardEls[e.uid]?.focus();
		showCard(e.uid);
	}
	/** Its drawn size, for fitting the canvas and what lies beside it; no step to undo. */
	function measureCard(uid: string, w: number, h: number) {
		const e = extras.find((x) => x.uid === uid);
		if (e && (Math.abs(e.w - w) > 1 || Math.abs(e.h - h) > 1)) extras = extras.map((x) => (x.uid === uid ? { ...x, w, h } : x));
	}
	function leaveCard(uid: string) {
		const el = openedFrom.get(uid);
		(el?.isConnected ? el : stage?.querySelector<HTMLElement>('.plane'))?.focus({ preventScroll: true });
	}
	function removeCard(uid: string) {
		const el = openedFrom.get(uid);
		removeExtra(uid);
		openedFrom.delete(uid);
		if (el?.isConnected) el.focus({ preventScroll: true });
	}
	// The words and meanings of the cards are read with the canvas, whether their circles are there or not.
	const cardIds = $derived(cardItems.flatMap((e) => (e.card.k === 'word' ? [e.card.id] : (e.card.words ?? []))).join('\n'));
	const cardConcepts = $derived(cardItems.filter((e) => e.card.k === 'meaning' && !isUnlinked(e.card.id)).map((e) => e.card.id).join('\n'));
	const canRead = $derived(!!data && urlRead);
	$effect(() => {
		const [ids, concepts] = [cardIds, cardConcepts];
		// Asked again once a language is downloaded: it may hold what wasn't found before.
		for (const l of LOCALES) void dictionary.langs[l].db;
		if (!canRead) return;
		untrack(() => {
			if (ids) dictionary.ensureEntries(ids.split('\n'));
			if (concepts) dictionary.ensureConcepts(concepts.split('\n'));
		});
	});

	// A word known only from a meaning's list of words is read in full when its card opens.
	$effect(() => {
		const e = activeWord?.entry;
		if (e?.partial) untrack(() => dictionary.ensureEntries([e.id]));
	});

	$effect(() => {
		void view.x;
		void view.y;
		void view.k;
		if (card.active) requestAnimationFrame(() => card.place());
	});

	/* ---- Right click: the options for what is under the pointer, or what can be added there ---- */
	type CtxItem = { label: string; run: () => unknown; danger?: boolean };
	let ctx = $state<{ x: number; y: number; items: CtxItem[] } | null>(null);
	let ctxEl = $state<HTMLElement | null>(null);
	/** Whether the pointer is on the text that is selected. */
	function onSelection(ev: MouseEvent): boolean {
		const sel = getSelection();
		if (!sel || sel.isCollapsed || !sel.rangeCount) return false;
		return [...sel.getRangeAt(0).getClientRects()].some((r) => ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom);
	}
	function oncontext(ev: MouseEvent) {
		const tgt = ev.target as Element;
		if (!stage || !tgt.closest('.plane') || tgt.closest('input, textarea, select, a, #card-panel')) return;
		// Text selected in a card: the browser's own menu, with Copy.
		if (tgt.closest('.card-host') && onSelection(ev)) return;
		const s = stage.getBoundingClientRect();
		const px = ev.clientX - s.left;
		const py = ev.clientY - s.top;
		// Between a tree's steps the press reaches the canvas: it is still the tree's, unless a smaller circle or shape is there.
		const tree = pressedTree(ev);
		const pick = tgt.closest('[data-pick]')?.getAttribute('data-pick') ?? (tree ? `e:${tree}` : null);
		const items: CtxItem[] = [];
		if (pick) {
			const kind = pick.slice(0, 1);
			const uid = pick.slice(2);
			if (kind === 'c') {
				const c = circles.find((x) => x.uid === uid);
				if (!c) return;
				const el = stage.querySelector<HTMLElement>(`.bigword[data-pick="c:${uid}"]`);
				const e = c.kind !== 'c' ? entryOf(c) : null;
				if (el) items.push({ label: m.ctxDetails, run: () => pressCard(c.kind === 'c' ? 'k:' + uid : 'w:' + uid, el) });
				if (e) items.push({ label: m.saveWord, run: () => saveWord(e) }, { label: fill(m.etyShowTree, { w: displayLemma(e) }), run: () => showEty(e) });
				else if (c.kind === 'c') items.push({ label: m.saveMeaning, run: () => saveMeaning(c.id) });
				items.push(...linkItem(uid), { label: fill(m.removeItem, { a: shownCircle(c) }), run: () => remove(uid), danger: true });
			} else if (kind === 'e') {
				ev.preventDefault();
				selected = uid;
				return openCtx(px, py, treeItems(uid));
			} else {
				const x = extras.find((e) => e.uid === uid);
				if (!x) return;
				if (x.kind === 'note') items.push({ label: m.etySave, run: () => saveNote(uid) });
				items.push(...linkItem(uid), { label: fill(m.removeItem, { a: shownName(uid) }), run: () => removeExtra(uid), danger: true });
			}
		} else if (single) {
			return;
		} else if (screen === 'canvas') {
			for (const k of ADD_KINDS) items.push({ label: kindLabel[k], run: () => ((placing = k), (chosen = k), placeAt(px, py)) });
		} else {
			items.push({ label: m.ctxAddHere, run: () => addThere(px, py) });
		}
		if (pick) {
			const g = groupOf(pick.slice(2));
			if (g && membersOf(g).length > 1) items.splice(items.length - 1, 0, { label: m.saveGroup, run: () => saveGroup(g) });
		}
		if (!items.length) return;
		ev.preventDefault();
		openCtx(px, py, items);
	}
	const insideStage = (x: number, y: number, el: HTMLElement) => ({ x: Math.max(8, Math.min(x, stage!.clientWidth - el.offsetWidth - 8)), y: Math.max(8, Math.min(y, stage!.clientHeight - el.offsetHeight - 8)) });
	function openCtx(px: number, py: number, items: CtxItem[]) {
		if (!stage || !items.length) return;
		card.close(false);
		ctx = { x: px, y: py, items };
		tick().then(() => {
			// Kept inside the canvas, measured once drawn.
			if (ctx && ctxEl) ctx = { ...ctx, ...insideStage(px, py, ctxEl) };
			ctxEl?.querySelector<HTMLElement>('button')?.focus();
		});
	}
	function ctxKey(ev: KeyboardEvent) {
		const btns = [...(ctxEl?.querySelectorAll<HTMLElement>('button') ?? [])];
		const i = btns.indexOf(document.activeElement as HTMLElement);
		if (ev.key === 'Escape') {
			ev.preventDefault();
			ev.stopPropagation();
			ctx = null;
		} else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
			ev.preventDefault();
			btns[(i + (ev.key === 'ArrowDown' ? 1 : btns.length - 1)) % btns.length]?.focus();
		}
	}

	/* ---- Pointers on the edge of the canvas to what is out of view ---- */
	let stageSize = $state({ w: 0, h: 0 });
	$effect(() => {
		if (!stage || typeof ResizeObserver === 'undefined') return;
		const el = stage;
		const ro = new ResizeObserver(() => (stageSize = { w: el.clientWidth, h: el.clientHeight }));
		ro.observe(el);
		return () => ro.disconnect();
	});
	// A menu or a card that is open keeps inside the canvas when that gets smaller.
	$effect(() => {
		const { w, h } = stageSize;
		if (!w || !h) return;
		untrack(() => {
			if (ctx && ctxEl) ctx = { ...ctx, ...insideStage(ctx.x, ctx.y, ctxEl) };
			if (card.active) requestAnimationFrame(() => card.place());
		});
	});
	const EDGE_MAX = 12;
	const offscreen = $derived.by(() => {
		const { w, h } = stageSize;
		if (!w || !h || listMode || !settings.edgePointers) return [];
		const k = view.k;
		const things: { key: string; label: string; x: number; y: number; rw: number; rh: number }[] = [];
		for (const c of geo) {
			const it = circles.find((x) => x.uid === c.uid);
			things.push({ key: c.uid, label: it ? shownCircle(it) : '', x: c.x, y: c.y, rw: c.r, rh: c.r });
		}
		for (const e of extras) {
			const cx = byCorner(e) ? e.x + e.w / 2 : e.kind === 'line' ? e.x + e.w / 2 : e.x;
			const cy = byCorner(e) ? e.y + e.h / 2 : e.kind === 'line' ? e.y + e.h / 2 : e.y;
			things.push({ key: e.uid, label: shownName(e.uid), x: cx, y: cy, rw: Math.abs(e.w) / 2, rh: Math.abs(e.h) / 2 });
		}
		const mx = w / 2;
		const my = h / 2;
		const out: { key: string; label: string; x: number; y: number; side: Side4; angle: number; sx: number; sy: number; d: number }[] = [];
		for (const t of things) {
			const sx = view.x + t.x * k;
			const sy = view.y + t.y * k;
			// Only a sliver at the edge is as good as gone.
			const ex = t.rw * k - Math.min(40, t.rw * k * 0.5);
			const ey = t.rh * k - Math.min(40, t.rh * k * 0.5);
			if (sx + ex > 0 && sx - ex < w && sy + ey > 0 && sy - ey < h) continue;
			const dx = sx - mx;
			const dy = sy - my;
			// Where the line from the middle to the thing meets the edge: the pointer sits against that edge.
			const fx = mx / Math.abs(dx || 1e-6);
			const fy = my / Math.abs(dy || 1e-6);
			const side: Side4 = fx < fy ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'top' : 'bottom';
			const f = Math.min(fx, fy);
			out.push({ key: t.key, label: t.label, x: mx + dx * f, y: my + dy * f, side, angle: (Math.atan2(dy, dx) * 180) / Math.PI, sx, sy, d: Math.hypot(dx, dy) });
		}
		if (!out.length) return out;
		const s = stage!.getBoundingClientRect();
		const taken = [...stage!.querySelectorAll('.cluster')].filter((el) => !el.closest('.plane')).map((el) => {
			const r = el.getBoundingClientRect();
			return { x0: r.left - s.left, y0: r.top - s.top, x1: r.right - s.left, y1: r.bottom - s.top };
		});
		// Nor over the head of a card, where its cross is.
		for (const e of cardItems) taken.push({ x0: view.x + e.x * k, y0: view.y + e.y * k, x1: view.x + (e.x + e.w) * k, y1: view.y + (e.y + 60 * e.card.s) * k });
		return spreadPointers(out.sort((a, b) => a.d - b.d).slice(0, EDGE_MAX), w, h, taken);
	});

	/** What the pointer last pressed on the canvas ("c:uid" a circle, "x:uid" a note or shape, "e:uid" a tree), for the Delete key. */
	let lastPicked: string | null = null;

	/* ---- Filter by tag group: the meanings of word circles and words across ---- */

	const allSenses = $derived(circles.filter((c) => c.kind !== 'c').flatMap((c) => entryOf(c)?.senses ?? []));
	const filterKeys = $derived(data ? keysInUse(data, allSenses) : null);
	/** Whether an offensive meaning is on this item's canvas, covered or shown: the button for all of them is there then. */
	const anyCovered = $derived(
		covering &&
			!!data &&
			(offends(allSenses) ||
				circles.some((c) =>
					c.kind === 'c'
						? (shapes.get(c.uid)?.words ?? []).some((e) => offends([e.senses.find((s) => s.concept === c.id)]))
						: c.kind === 'a' && (shapes.get(c.uid)?.acr?.pockets ?? []).some((p) => p.words.some((e) => offends([e.senses.find((s) => s.concept === p.concept)])))
				) ||
				cardItems.some(cardOffends))
	);
	const hiddenCount = $derived(allSenses.filter((s) => !shows(s)).length);

	function toggleTag(key: string) {
		const next = new Set(picked);
		if (next.has(key)) next.delete(key);
		else next.add(key);
		picked = next;
	}
	// Sorting down to a few meanings shrinks the circles. When that leaves none large enough to read, the view comes
	// closer; and back out once the sorting is taken off. At any other time the view stays where the person left it.
	let cameCloser = false;
	$effect(() => {
		const on = picked.size > 0 || dropRare;
		void filterMode;
		const timer = setTimeout(
			() =>
				untrack(() => {
					const seen = [...Object.values(lod.labels), ...Object.values(lod.bubbles)];
					if (on && seen.length && seen.every((v) => v.out)) {
						cameCloser = true;
						plane?.fit();
					} else if (!on && cameCloser) {
						cameCloser = false;
						plane?.fit();
					}
				}),
			350
		);
		return () => clearTimeout(timer);
	});
	// A picked tag that no meaning on the canvas has any more (its word removed, the canvas cleared) is unpicked.
	$effect(() => {
		if (!filterKeys) return;
		const next = prunePicked(untrack(() => picked), filterKeys);
		if (next !== untrack(() => picked)) picked = next;
	});
	$effect(() => {
		if (hiddenCount) notice = m.hidden(hiddenCount);
	});

	/* ---- Tip and layout helpers ---- */

	let narrow = $state(false);
	onMount(() => {
		const mq = matchMedia('(max-width: 640px)');
		const apply = () => (narrow = mq.matches);
		apply();
		mq.addEventListener('change', apply);
		return () => mq.removeEventListener('change', apply);
	});

	const HELP_KEY: Record<Screen, string> = { compare: 'help-seen', across: 'help-across-seen', meaning: 'help-meaning-seen', canvas: 'help-canvas-seen' };
	// One hint at a time in the whole app (hints.svelte.ts): this one asks while there is little on the canvas.
	const wantsHint = $derived(browser && !!data && !failed && !placing && !placingSaved && !editing && circles.length + extras.length < (screen === 'compare' ? 2 : 1));
	$effect(() => {
		const key = HELP_KEY[screen];
		if (!wantsHint) return;
		untrack(() => hints.ask(key));
		return () => hints.drop(key);
	});
	const showHint = $derived(wantsHint && hints.showing === HELP_KEY[screen]);
	function dismissHint(focus = true) {
		if (hints.seen(HELP_KEY[screen])) return;
		hints.done(HELP_KEY[screen]);
		if (focus) addBtn?.focus();
	}

	/** A first canvas to try, from the tip. */
	const example = $derived.by((): Ref[] | null => {
		if (EXAMPLES[screen]) return EXAMPLES[screen];
		const id = data?.entries.get(EXAMPLE_MEANING_WORD)?.senses[0]?.concept;
		return id ? [{ kind: 'c', id }] : null;
	});

	async function tryExample(ev: MouseEvent) {
		if (!data || !example || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button !== 0) return;
		ev.preventDefault();
		dismissHint(false);
		if (!circles.length) prefs.markExample(screen, boardQuery(example));
		await goto(addr(whole([...circles, ...example])), { reset: false });
		await tick();
		document.querySelector<HTMLElement>('.plane')?.focus();
	}

	const titles = $derived({ compare: m.compareTitle, across: m.acrossTitle, meaning: m.meaningTitle, canvas: m.canvasTitle });
	const helps = $derived({ compare: m.compareIntro, across: m.acrossHelp2, meaning: m.meaningHelpText, canvas: m.canvasHelp });
	const circleName = (c: Item) => (c.kind === 'c' ? gloss(c.id) : entryOf(c) ? displayLemma(entryOf(c)!) : '');
	/** The same where the person reads it: a covered circle doesn't say what it hides. */
	const shownCircle = (c: Item) => (circleCovered(c) ? m.covered : circleName(c));
</script>

<svelte:head>
	<title>{circles.length && data ? `${circles.map(shownCircle).join(' · ')} — ${m.titleSuffix}` : `${titles[screen]} — ${m.titleSuffix}`}</title>
	<meta name="description" content={helps[screen]} />
	<!-- The two small files every visit starts with (dictionary.svelte.ts), asked for along with the page's code instead of after it. -->
	<link rel="preload" as="fetch" crossorigin="anonymous" href="{base}/data/manifest.json" />
	<link rel="preload" as="fetch" crossorigin="anonymous" href="{base}/data/tags.json" />
</svelte:head>

<svelte:window
	onpointermove={ondragmove}
	onpointerup={ondragend}
	onpointercancel={ondragend}
	onpointerdown={(ev) => {
		const tgt = ev.target as Element;
		if (drag && ev.pointerId !== drag.pid) cancelDrag();
		growingUntil = 0;
		if (ctx && !tgt.closest('.ctx')) ctx = null;
		if (plusAt && !tgt.closest('.plus-here')) plusAt = null;
		// The item last pressed: the Delete key removes it.
		lastPicked = tgt.closest?.('[data-pick]')?.getAttribute('data-pick') ?? null;
		if (tgt.closest?.('.plane')) linkFrom = lastPicked?.slice(2) ?? null;
		// The card pressed last lies over the others.
		const pressed = tgt.closest?.('.card-host')?.getAttribute('data-pick')?.slice(2);
		if (pressed) frontCard = pressed;
		if (filterOpen && !tgt.closest('.filter-wrap')) filterOpen = false;
		if (addMenuOpen && !tgt.closest('.add-menu, .add-group')) addMenuOpen = false;
	}}
	onkeydown={(ev) => {
		// Something under the focus used the key already (an arrow of a tree deleted, a menu closed).
		if (ev.defaultPrevented) return;
		const tgt = ev.target as Element;
		const typing = !!tgt.closest?.('input, textarea, select, [contenteditable], dialog');
		if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !typing && (ev.key === 'z' || ev.key === 'Z' || ev.key === 'y')) {
			ev.preventDefault();
			if (ev.key === 'y' || ev.shiftKey) redoStep();
			else undoStep();
			return;
		}
		if ((ev.key === 'Delete' || ev.key === 'Backspace') && !typing && lastPicked && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
			const [kind, uid] = [lastPicked.slice(0, 1), lastPicked.slice(2)];
			lastPicked = null;
			ev.preventDefault();
			if (kind === 'c' && circles.some((c) => c.uid === uid)) remove(uid);
			else if ((kind === 'x' || kind === 'e') && extras.some((x) => x.uid === uid)) removeExtra(uid);
			return;
		}
		if (ev.key === 'Escape' && (treeMode || plusAt)) {
			treeMode = null;
			plusAt = null;
		} else if (ev.key === 'Escape' && filterOpen) {
			filterOpen = false;
			filterBtn?.focus();
		} else if (ev.key === 'Escape' && addMenuOpen) {
			addMenuOpen = false;
			menuBtn?.focus();
		} else if (ev.key === 'Escape' && selected && !linkPick && !placing && !placingSaved && !card.active) {
			selected = null;
		} else if (ev.key === 'Escape' && linkPick) {
			linkPick = null;
		} else if (ev.key === 'Escape' && (placing || placingSaved)) {
			stopPlacing();
		} else if (ev.key === 'Enter' && (placing || placingSaved) && !(ev.target as Element).closest('button, a, input, select, textarea')) {
			ev.preventDefault();
			placeInMiddle();
		}
	}}
/>

<h1 class="sr-only">{titles[screen]}</h1>
<p id="plane-help" class="sr-only">{m.planeHelp2}</p>

<!-- Choosing a place with a click is a pointer shortcut; Enter places it in the middle (window key handler). -->
<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div
	class="stage"
	class:placing={!!placing || !!placingSaved}
	dir="ltr"
	bind:this={stage}
	ondblclick={onstagedbl}
	oncontextmenu={oncontext}
	onclick={onstageclick}
	onpointerover={(ev) => ev.pointerType !== 'touch' && lookAtMarks(ev)}
	onpointerleave={() => (marksHere = [])}
	onfocusin={(ev) => {
		const tgt = ev.target as Element;
		if (!tgt.matches(':focus-visible')) return;
		lookAtMarks(ev);
		if (tgt.closest('.plane')) linkFrom = tgt.closest('[data-pick]')?.getAttribute('data-pick')?.slice(2) ?? null;
	}}
	onfocusout={() => (marksHere = [])}
	ontransitionend={() => card.active && card.place()}
>
	{#if failed}
		<div class="center">
			<div class="card" role="alert">
				<p>{m.loadError}</p>
				<p><button type="button" class="btn" onclick={load}>{m.retry}</button></p>
			</div>
		</div>
	{:else if lists && data && listable}
		<ListView
			{locale}
			{data}
			{...lists}
			langs={prefs.shown(LOCALES)}
			source={etySource}
			{rootWords}
			glossOf={glossTextOf}
			{covers}
			onuncover={uncover}
			{meaningHref}
			onmeaning={(id) => ((listMode = false), addMeaning(id))}
			onback={closeList}
		/>
	{:else}
		<Plane bind:this={plane} bind:view {bounds} {fitKey} {held} {onpress} label={m.planeLabel} helpId="plane-help" insetTop={64} insetBottom={narrow ? 120 : 52}>
			{#if drawn}
				<BoardWorld
					circles={drawn.circles}
					groups={drawn.groups}
					origins={drawn.origins}
					links={drawn.links}
					{lod}
					{covers}
					onuncover={uncover}
					onbubble={openBubble}
					{locale}
					active={card.active}
					dragging={drag?.uid ?? null}
					live={drag !== null}
					onmovestart={(uid, ev) => start(uid, 'move', ev)}
					onsizestart={(uid, ev) => start(uid, 'size', ev)}
					onnudge={nudge}
					onscale={rescale}
					onremove={remove}
					ontarget={setTarget}
					onshow={(id, el) => keptCard(id) || card.show(id, el)}
					kept={(id) => (keptCard(id) ? `card-${keptCard(id)!.uid}` : undefined)}
					onhide={card.hideSoon}
					ongrab={() => card.pinned || card.close(false)}
					onpin={pressCard}
					onfocusitem={(el) => plane?.reveal(el)}
					onlabelmove={moveLabel}
					onlink={linkPick ? onLink : undefined}
					onunlink={unlinkOne}
					k={view.k}
				/>
			{/if}
			{#if extras.length}
				<Extras
					bind:this={extrasEl}
					{selected}
					items={extras.filter((x) => !byCorner(x))}
					{locale}
					k={view.k}
					onchange={changeExtra}
					oncommit={commitExtra}
					onremove={removeExtra}
					onsave={saveNote}
					isSaved={(e) => noteSaved(e)}
					onlink={linkPick ? onLink : undefined}
					onunlink={unlinkOne}
					linkOf={(e) => linkStateOf(e.uid)}
				/>
				{#each etyItems as e (e.uid)}
					<div class="ety-host" data-ety={e.uid} data-pick="e:{e.uid}">
						<EtymologyTree
							bind:this={treeEls[e.uid]}
							{e}
							{locale}
							k={view.k}
							view={{ x: view.x, y: view.y }}
							room={stageSize.w}
							selected={selected === e.uid}
							moving={treeMode?.uid === e.uid}
							onmoved={() => (treeMode = null)}
							source={etySource}
							langs={prefs.shown(LOCALES)}
							{rootWords}
							active={card.active?.startsWith(`s:${e.uid}|`) ? card.active.slice(e.uid.length + 3) : null}
							kept={(step) => (keptCard(`s:${e.uid}|${step}`) ? `card-${keptCard(`s:${e.uid}|${step}`)!.uid}` : undefined)}
							onshow={(step, el) => keptCard(`s:${e.uid}|${step}`) || card.show(`s:${e.uid}|${step}`, el)}
							onhide={card.hideSoon}
							onpin={(step, el) => pressCard(`s:${e.uid}|${step}`, el)}
							onchange={changeExtra}
							onmeasure={measureTree}
							oncommit={commitExtra}
							onremove={removeExtra}
							onscale={scaleEty}
							onspawn={(id, title, from) => (single ? goTree(id) : spawnEty(id, title, from))}
							onsave={saveEty}
							isSaved={etySaved(e)}
							onlink={linkPick ? onLink : undefined}
							onunlink={unlinkOne}
							linkState={linkStateOf(e.uid)}
							{say}
						/>
					</div>
				{/each}
				{#each sentItems as e (e.uid)}
					<SentenceBoard
						bind:this={sentEls[e.uid]}
						{e}
						{locale}
						k={view.k}
						room={stageSize.w}
						langs={prefs.shown(LOCALES)}
						front={frontCard === e.uid}
						linkState={linkStateOf(e.uid)}
						onreach={(el) => plane?.reveal(el)}
						onpicked={showSentence}
						onchange={changeExtra}
						{holdBack}
						onmeasure={measureCard}
						oncommit={commitExtra}
						onremove={removeExtra}
						onlink={linkPick ? onLink : undefined}
						onunlink={unlinkOne}
					/>
				{/each}
				{#if data}
					{#each cardItems as e (e.uid)}
						{@const concept = e.card.k === 'meaning' ? e.card.id : ''}
						<CanvasCard
							bind:this={cardEls[e.uid]}
							{e}
							{data}
							also={concept ? alsoWith(concept) : []}
							{locale}
							k={view.k}
							front={frontCard === e.uid}
							label={cardName(e.card)}
							linkState={linkStateOf(e.uid)}
							onchange={changeExtra}
							{holdBack}
							{covers}
							onuncover={uncover}
							onreach={(el) => plane?.reveal(el)}
							onmeasure={measureCard}
							oncommit={commitExtra}
							onremove={removeCard}
							onback={leaveCard}
							onlink={linkPick ? onLink : undefined}
							onunlink={unlinkOne}
							onadd={circles.some((c) => c.kind === 'w' && c.id === e.card.id) ? undefined : addToCompare}
							onsaveword={saveWord}
							{wordSaved}
							onety={showEty}
							source={etySource}
							onstep={openStep}
							href={circles.some((c) => c.kind === 'c' && c.id === concept) ? null : meaningHref(concept)}
							onsavemeaning={saveMeaning}
							{meaningSaved}
							onaddmeaning={screen === 'canvas' && !circles.some((c) => c.kind === 'c' && c.id === concept) ? addMeaning : undefined}
							onwords={addMeaning}
						/>
					{/each}
				{/if}
			{/if}
		</Plane>

		{#if !data}
			<div class="center"><p class="card" role="status">{m.loading}</p></div>
		{/if}
	{/if}

	{#if !listMode && data && activeMeaning}
		<MeaningCard
			bind:card={cardEl}
			id="card-panel"
			item={card.active ?? ''}
			onpin={card.hold}
			ondrop={dropCard}
			z={card.z}
			quick={keeping}
			concept={activeMeaning.concept}
			sides={activeMeaning.sides}
			href={activeMeaning.link ? meaningHref(activeMeaning.concept) : null}
			{data}
			{locale}
			pinned={card.pinned}
			x={card.pos.x}
			y={card.pos.y}
			onclose={card.close}
			onsave={saveMeaning}
			onadd={screen === 'canvas' && !circles.some((c) => c.kind === 'c' && c.id === activeMeaning.concept) ? (id) => (card.close(false), addMeaning(id)) : undefined}
			onwords={(id) => (card.close(false), addMeaning(id))}
			isSaved={meaningSaved(activeMeaning.concept)}
			onpointerenter={card.keep}
			onpointerleave={card.hideSoon}
		/>
	{:else if !listMode && data && activeWord}
		<WordCard
			bind:card={cardEl}
			id="card-panel"
			item={card.active ?? ''}
			onpin={card.hold}
			ondrop={dropCard}
			z={card.z}
			quick={keeping}
			entry={activeWord.entry}
			sense={activeWord.sense}
			{data}
			{locale}
			pinned={card.pinned}
			x={card.pos.x}
			y={card.pos.y}
			onadd={activeWord.add ? addToCompare : undefined}
			onsave={saveWord}
			isSaved={wordSaved(activeWord.entry.id)}
			onety={showEty}
			onclose={card.close}
			onpointerenter={card.keep}
			onpointerleave={card.hideSoon}
		/>
	{/if}

	{#if !listMode && activeStep}
		<StepCard
			bind:card={cardEl}
			id="card-panel"
			item={card.active ?? ''}
			step={activeStep}
			source={etySource}
			{locale}
			pinned={card.pinned}
			x={card.pos.x}
			y={card.pos.y}
			z={card.z}
			quick={keeping}
			onpin={card.hold}
			ondrop={dropCard}
			onety={openStep}
			onclose={card.close}
			onpointerenter={card.keep}
			onpointerleave={card.hideSoon}
		/>
	{/if}

	{#each offscreen as o (o.key)}
		<button
			type="button"
			class="edge-ptr at-{o.side}"
			style="left: {o.x}px; top: {o.y}px"
			title={fill(m.goTo, { a: o.label })}
			aria-label={fill(m.goTo, { a: o.label })}
			data-no-pan
			onclick={() => plane?.panBy(stageSize.w / 2 - o.sx, stageSize.h / 2 - o.sy)}
		>
			<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false" style="transform: rotate({o.angle}deg)"><path d="M5 12h12M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
			<span class="edge-lbl">{o.label}</span>
		</button>
	{/each}

	{#if plusAt}
		<button
			type="button"
			class="plus-here"
			transition:pop={{ from: 'center' }}
			bind:this={plusEl}
			style="left: {plusAt.x * view.k + view.x}px; top: {plusAt.y * view.k + view.y}px"
			aria-label={m.addHere}
			title={m.addHere}
			data-no-pan
			onclick={addAtPlus}
		>
			<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg>
		</button>
	{/if}

	{#if ctx}
		<div class="ctx" transition:pop role="menu" aria-label={m.ctxOptions} tabindex="-1" bind:this={ctxEl} style="left: {ctx.x}px; top: {ctx.y}px" onkeydown={ctxKey} data-no-pan data-scroll>
			{#each ctx.items as it, i (i)}
				<button
					type="button"
					role="menuitem"
					class:danger={it.danger}
					onclick={() => {
						const run = it.run;
						ctx = null;
						run();
					}}>{it.label}</button
				>
			{/each}
		</div>
	{/if}

	<!-- Floating controls. Add stays last, the right-most, whatever is on the canvas. -->
	<div class="controls" role="group" aria-label={m.controlsLabel} data-no-pan>
		{#if linkable || linkPick}
			<div class="cluster history" transition:pop={{ from: 'top' }}>
				<button type="button" class="ctl icon only" aria-pressed={linkPick !== null} onclick={() => (linkPick ? (linkPick = null) : startLinking(linkFrom))} aria-label={m.linkStart}>
					<LinkSymbol size={18} />
					<span class="lbl">{m.linkStart}</span>
				</button>
			</div>
		{/if}
		{#if past.length || future.length}
			<div class="cluster history">
				<button type="button" class="ctl icon only" disabled={!future.length} onclick={redoStep} aria-label={m.redoLast}>
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
						<path d="M15 5l4 4-4 4M19 9H9a5 5 0 0 0 0 10h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
					<span class="lbl">{m.redo}</span>
				</button>
				<button type="button" class="ctl icon only" disabled={!past.length} onclick={undoStep} aria-label={m.undoLast}>
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
						<path d="M9 5L5 9l4 4M5 9h10a5 5 0 0 1 0 10h-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
					<span class="lbl">{m.undo}</span>
				</button>
			</div>
		{/if}
		<div class="cluster">
			{#if circles.length || extras.length}
				{#if !single}<button type="button" class="ctl icon only" onclick={clearAll} aria-label={m.clearPlane}>
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
						<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
					<span class="lbl">{m.clearPlane}</span>
				</button>{/if}
				<button type="button" class="ctl icon only" class:done={boardSaved} aria-pressed={boardSaved} onclick={saveBoard} aria-label={boardSaved ? m.savedState : screen === 'canvas' ? m.saveCanvas : m.saveDiagram}>
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
						<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill={boardSaved ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
					</svg>
					<span class="lbl">{boardSaved ? m.saved : screen === 'canvas' ? m.saveCanvas : m.saveDiagram}</span>
				</button>
				{#if listable}<button type="button" class="ctl icon" bind:this={listBtn} aria-pressed={listMode} onclick={toggleList}>
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
						<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
					</svg>
					<span class="lbl">{m.listShort}</span>
				</button>{/if}
				{#if anyCovered}<button type="button" class="ctl icon" aria-pressed={uncoverAll} title={m.showCovered} onclick={toggleCovers}>
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
						<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
						<circle cx="12" cy="12" r="2.8" fill="currentColor" />
						{#if !uncoverAll}<path d="M4 20L20 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />{/if}
					</svg>
					<span class="lbl">{m.showCovered}</span>
				</button>{/if}
				{#if circles.some((c) => c.kind !== 'c')}
					<div class="filter-wrap">
						<button
							type="button"
							class="ctl icon"
							bind:this={filterBtn}
							aria-expanded={filterOpen}
							aria-controls="filter-panel"
							onclick={() => (filterOpen = !filterOpen)}
						>
							<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
								<path d="M4 6h16l-6 7v5l-4 2v-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
							</svg>
							<span class="lbl">{m.sortTags}</span>
							{#if picked.size + Number(dropRare)}<span class="ctl-badge">{picked.size + Number(dropRare)}</span>{/if}
						</button>
					</div>
				{/if}
			{/if}
			{#if !single}<span class="add-group">
				<button
					type="button"
					class="ctl primary"
					class:split={screen === 'canvas'}
					bind:this={addBtn}
					onclick={openAdd}
					disabled={!data}
					aria-haspopup={screen === 'canvas' ? undefined : 'dialog'}
				>
					<span class="lbl-main">{addText}</span>
				</button>
				{#if screen === 'canvas'}
					<button
						type="button"
						class="ctl primary arrow"
						bind:this={menuBtn}
						aria-label={m.chooseAdd}
						aria-expanded={addMenuOpen}
						aria-controls="add-menu"
						disabled={!data}
						onclick={() => (addMenuOpen = !addMenuOpen)}
					>
						<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
							<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
						</svg>
					</button>
				{/if}
			</span>{/if}
		</div>
		{#if addMenuOpen}
			<div id="add-menu" transition:pop={{ from: 'top right' }} class="popover add-menu" role="group" aria-label={m.addWhat} dir={ldir}>
				{#each ADD_KINDS as k (k)}
					<button type="button" class="add-kind" aria-pressed={chosen === k} onclick={() => choose(k)}>{kindLabel[k]}</button>
				{/each}
			</div>
		{/if}
		{#if filterOpen && filterKeys && data}
			<div id="filter-panel" transition:pop={{ from: 'top right' }} class="popover filter-wrap sort-panel" style="--room: {stageSize.w}px; --tall: {stageSize.h}px" role="group" aria-labelledby="filter-title" dir={ldir}>
				<div class="filter-top">
					<p id="filter-title" class="sr-only">{m.filterTitle}</p>
					<div class="two" role="radiogroup" aria-labelledby="filter-title">
						{#each [['only', m.filterShow], ['hide', m.filterDrop]] as [v, text] (v)}
							<label class:on={filterMode === v}><input type="radio" name="filter-mode" value={v} checked={filterMode === v} onchange={() => (filterMode = v as typeof filterMode)} />{text}</label>
						{/each}
					</div>
								<button type="button" class="drop-rare" aria-pressed={dropRare} disabled={!dropRare && !allSenses.some((s) => isHidden(s, RARE))} title={m.dropRareHelp} aria-describedby="drop-rare-help" onclick={() => (dropRare = !dropRare)}>
					<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h10M4 17h5" stroke="currentColor" stroke-width="2" stroke-linecap="round" /><path d="M16.5 14.5l4 4M20.5 14.5l-4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
					{m.dropRare}
				</button>
				<p id="drop-rare-help" class="sr-only">{m.dropRareHelp}</p>
				</div>
				<div class="fgroups">
				{#each TAG_GROUPS as g (g)}
					{#if filterKeys[g].length}
						<fieldset class="fgroup">
							<legend>{groupLabel(data, g, locale)}</legend>
							<div class="filter-options">
								{#each filterKeys[g] as key (key)}
									<label class="filter-chip">
										<input type="checkbox" checked={picked.has(key)} onchange={() => toggleTag(key)} />
										{tagLabel(data, key, locale)}
									</label>
								{/each}
							</div>
						</fieldset>
					{/if}
				{/each}
				</div>
				{#if picked.size || dropRare}
					<p class="filter-status">
						<span>{m.hidden(hiddenCount)}</span>
						<button type="button" class="btn" onclick={() => ((picked = new Set()), (dropRare = false))}>{m.showAll}</button>
					</p>
				{/if}
			</div>
		{/if}
	</div>

	{#if showHint && example}
		<p class="start-tip" data-no-pan dir={ldir}>
			<span
				>{#if screen === 'compare'}{m.compareHint},{:else if screen === 'across'}{m.acrossHelp2.replace(/\.$/, rtl ? '،' : ',')}{:else if screen === 'canvas'}{m.canvasHelp}{:else}{m.meaningHelpText}{/if}
				{m.compareHintTry}
				<a href={boardQuery(example)} onclick={tryExample}
					>{#if screen === 'compare' || screen === 'canvas'}<bdi lang="en">eye</bdi> &amp; <bdi lang="ar">عين</bdi>{:else if screen === 'across'}<bdi lang="ar">عين</bdi>{:else}<Gloss
							text={gloss(example[0].id)}
							{locale}
						/>{/if}</a
				></span
			>
			<button type="button" class="start-tip-x" aria-label={m.dismissHint} onclick={() => dismissHint()}>
				<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">
					<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
				</svg>
			</button>
		</p>
	{/if}

	<AddPopover
		bind:this={addPop}
		{locale}
		{data}
		title={pendingEty ? m.etyPick : m.addWordShort}
		source={lastEntry}
		suggest={pendingEty ? saved.of('etymology') : saved.of('element').filter((x) => x.kind === 'word' || (x.kind === 'across' && adds === 'a'))}
		foldSaved={pendingEty}
		targets={adds === 'a' && !pendingEty ? targetsFor : undefined}
		ontarget={addAcross}
		onpicksaved={pickSaved}
		onpick={addEntry}
		onform={pendingEty ? addForm : undefined}
	/>

	{#if !listMode}
		<div class="corner">
			{#if marksHere.length}
				<!-- Screen readers hear the name with the meaning itself. -->
				<p class="marker-key" dir={rtl ? 'rtl' : 'ltr'} aria-hidden="true">
					{#each marksHere as mk (mk)}<span><Marker kind={mk} {locale} always /> {m.markers[mk].label}</span>{/each}
				</p>
			{/if}
			{#if look.quickPlace !== 'center'}<QuickBar {locale} raised={!!editing} />{/if}
			{#if look.navLevel !== 'none'}<ZoomBar {locale} k={settledK} onzoom={(f) => plane?.zoomBy(f)} onfit={() => plane?.fit()} />{/if}
		</div>
	{/if}

	{#if !listMode && look.quickPlace === 'center'}
		<div class="quick-center"><QuickBar {locale} raised={!!editing} /></div>
	{/if}

	{#if linkPick}
		<p class="pill place-hint" role="status" data-no-pan dir={ldir}>
			<span>{m.linkPick(linkPick.length)}</span>
			<button type="button" class="btn" disabled={linkPick.length < 2} onclick={linkThem}>{m.linkDo}</button>
			{#if pickedLinked}<button type="button" class="btn" onclick={unlinkThem}>{m.unlinkThem}</button>{/if}
			<button type="button" class="btn" onclick={() => (linkPick = null)}>{m.placeCancel}</button>
		</p>
	{/if}
	{#if treeMode}
		<p class="pill place-hint" data-no-pan dir={ldir}>
			<span>{m.etyMoveHint}</span>
			<button type="button" class="btn" onclick={() => (treeMode = null)}>{m.placeCancel}</button>
		</p>
	{/if}
	{#if placing || placingSaved}
		<p class="pill place-hint" role="status" data-no-pan dir={ldir}>
			<span
				>{#if placingSaved}{fill(m.placeWhere, { a: placingSaved.title })}{:else if placing}{fill(m.placeWhere, {
						a: locale === 'en' ? kindLabel[placing].toLowerCase() : kindLabel[placing]
					})}{/if}</span
			><span class="sr-only">{m.placeHint}</span>
			<button type="button" class="btn" onclick={() => stopPlacing()}>{m.placeCancel}</button>
		</p>
	{/if}

	<p class="sr-only" role="status">{notice}</p>
	<div class="status-row" data-no-pan dir={ldir}>
		<p class="pill" class:hidden={!missing && !warn} role="alert">
			{#if missing}{m.missingWord}{:else}{warn}{/if}
		</p>
		{#if toast}
			<p class="pill toast"><span>{toast}</span></p>
		{/if}
		{#if cleared}
			<p class="pill toast">
				<span>{m.cleared}</span>
				<button type="button" class="btn" onclick={restore}>{m.undo}</button>
			</p>
		{/if}
	</div>
</div>

<MeaningDialog
	bind:this={dialog}
	{locale}
	{data}
	suggest={saved
		.of('element')
		.filter((x) => x.kind === 'meaning')
		.flatMap((x) => parseBoard(x.query, 'meaning').map((r) => ({ id: r.id, title: x.title })))}
	words={[...new Set(saved.of('element').filter((x) => x.kind === 'word' || x.kind === 'across').flatMap((x) => parseBoard(x.query, x.screen).map((r) => r.id)))]}
	onpick={addMeaning}
/>
