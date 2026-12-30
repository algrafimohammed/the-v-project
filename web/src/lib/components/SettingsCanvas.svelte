<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { closedText } from '#lib/bubbles.ts';
	import { nearestOk } from '#lib/canvas.ts';
	import { choices } from '#lib/choices.svelte.ts';
	import { CONTACT_EMAIL } from '#lib/contact.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { fonts } from '#lib/fonts.svelte.ts';
	import { AUTONYM, fill, LOCALE_DIR, LOCALES, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { aboutSections } from '#lib/i18n-about.ts';
	import { CONTRIBUTE } from '#lib/i18n-contribute.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import { MIC_TEXT } from '#lib/i18n-mic.ts';
	import { CANVAS_SETTINGS } from '#lib/i18n-settings-canvas.ts';
	import { look, LOOK_CHOICES, type LookKey } from '#lib/look.svelte.ts';
	import { BROWSER_NAME, here, verdict } from '#lib/mic.ts';
	import { ms, pop } from '#lib/motion.ts';
	import { NAME_AR, NAME_LATIN } from '#lib/name.ts';
	import { fourWords, settingPic } from '#lib/pics.ts';
	import { prefs } from '#lib/prefs.svelte.ts';
	import { zoomStep } from '#lib/rings.ts';
	import { boundsOf, clash, firstPlaces, layPair, layPlain, layRing, layStack, OPT, TAB_KEYS, TOPIC, type Disc, type Keyed, type PlacedTab, type Point, type TabKey } from '#lib/settings-canvas.ts';
	import { settings, type AccessOption, type QuickOption } from '#lib/settings.svelte.ts';
	import type { View } from '#lib/layout.ts';
	import MicHelp from './MicHelp.svelte';
	import Plane from './Plane.svelte';
	import ZoomBar from './ZoomBar.svelte';

	/**
	 * The settings, as a canvas that works like the others: every tab is a circle, options gather in bubbles that
	 * open up close, and Customization and Accessibility overlap in the options both have. A circle moves by the
	 * symbol on its edge; two that share nothing never overlap. Options switch on their own circle; what takes
	 * reading (About, Licensing, Account) is in notes.
	 */
	let { locale, onleave }: { locale: Locale; /** Back to the app. */ onleave: () => void } = $props();
	const base = siteBase();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const w = $derived(CANVAS_SETTINGS[locale]);
	const dir = $derived(LOCALE_DIR[locale]);

	const TAB = $derived<Record<TabKey, { name: string; c: string }>>({
		customization: { name: m.tabCustomization, c: 'var(--a)' },
		accessibility: { name: m.accessTitle, c: 'var(--b)' },
		languages: { name: m.navLanguages, c: 'var(--l-it)' },
		about: { name: m.tabAbout, c: 'var(--both)' },
		account: { name: m.tabAccount, c: 'var(--l-fa)' },
		licensing: { name: m.tabLicensing, c: 'var(--ety-root)' }
	});

	/* ---- What each circle holds ---- */
	const QUICK: Record<string, QuickOption[]> = {
		words: ['bubbles', 'ipaUnder', 'edgePointers'],
		ety: ['fullTrees', 'ownPathOnly', 'allStepMeanings', 'compactEty'],
		prefs: ['hideOffensive', 'hideOld', 'showOriginal']
	};
	const isQuick = (k: string): k is QuickOption => QUICK.words.includes(k as never) || QUICK.ety.includes(k as never) || QUICK.prefs.includes(k as never);
	const isLang = (k: string): k is Lang => (LOCALES as readonly string[]).includes(k);
	const isAccess = (k: string): k is AccessOption => k === 'readAloud' || k === 'voiceInput';
	/** Choices that go from less to more, as sliders. */
	const SLIDERS = ['aiMarks', 'buttonWords', 'quickWords', 'navLevel'];
	/** What Customization and Accessibility both have. */
	const SHARED = ['font', 'palette', 'buttonWords'];
	/** Only the shades of the theme in use: the other's would change nothing in view. */
	const shade = $derived(look.dark ? 'darkShade' : 'lightShade');
	const BUBBLE = $derived<Record<string, string>>({ words: x.groupWords, ety: x.groupEty, prefs: m.tabPreferences, look: m.lookTitle, ask: w.questions, pages: w.pages });
	const TOPICS = ['what', 'review', 'sources', 'accessibility'];
	const PAGES = ['help', 'contribute', 'words', 'etymology'];
	const GROUPS = $derived([
		{ key: 'words', items: QUICK.words as string[] },
		{ key: 'prefs', items: [...QUICK.prefs, 'aiMarks'] },
		{ key: 'look', items: ['quickWords', 'navLevel', shade, 'quickPlace'] },
		{ key: 'ety', items: QUICK.ety as string[] }
	]);
	const aboutTab = $derived(
		choices.about === 'F'
			? layStack([{ key: 'ask', items: TOPICS }, { key: 'pages', items: [...PAGES, 'contact'] }], TOPIC, 330)
			: choices.about === 'E'
				? layRing(['what', 'sources', 'accessibility', 'contact', ...PAGES], TOPIC, 200, 352)
				: layRing(['review', 'sources', 'accessibility', 'contact', ...PAGES], TOPIC, 200, 215)
	);

	/* ---- Where the circles stand ---- */
	const REST: TabKey[] = ['about', 'languages', 'account', 'licensing'];
	let stage = $state({ w: 0, h: 0 });
	/** Along the screen on a computer, down it on a phone. */
	const tall = $derived(stage.w < stage.h * 0.95);
	const first = $derived(tall ? Math.PI / 2 : 0);
	/** On which of the four sides of Customization Accessibility stands while they overlap: null once they are apart, 'first' until one is moved. */
	let angle = $state<number | null | 'first'>('first');
	const side = $derived(angle === 'first' ? first : angle);
	/** Where the person has put them. */
	let put = $state<Record<TabKey, Point> | null>(null);

	const pair = $derived(layPair(GROUPS, ['readAloud', 'voiceInput'], SHARED, side));
	const lay = $derived<Record<TabKey, PlacedTab>>({ customization: pair.a, accessibility: pair.b, languages: layRing([...LOCALES, 'onData'], OPT, 330), about: aboutTab, account: layPlain(), licensing: layPlain() });
	const start = $derived(firstPlaces(Object.fromEntries(TAB_KEYS.map((key) => [key, lay[key].r])) as Record<TabKey, number>, pair.d, tall));
	const at = $derived(put ?? start);
	const foot = (k: TabKey, p: Point = at[k]) => ({ ...p, r: lay[k].r });
	const bounds = $derived(boundsOf(TAB_KEYS.map((k) => foot(k))));

	/* ---- Moving a circle, by the symbol on its edge ---- */
	let drag = $state<{ key: TabKey; dx: number; dy: number } | null>(null);
	let grip: { key: TabKey; pid: number; x: number; y: number } | null = null;
	const live = (k: TabKey): Point => (drag?.key === k ? { x: at[k].x + drag.dx, y: at[k].y + drag.dy } : at[k]);
	function gripDown(key: TabKey, ev: PointerEvent) {
		if (ev.pointerType === 'mouse' && ev.button !== 0) return;
		(ev.currentTarget as Element).setPointerCapture(ev.pointerId);
		grip = { key, pid: ev.pointerId, x: ev.clientX, y: ev.clientY };
	}
	function gripMove(ev: PointerEvent) {
		if (grip?.pid !== ev.pointerId) return;
		const dx = (ev.clientX - grip.x) / view.k;
		const dy = (ev.clientY - grip.y) / view.k;
		if (drag || Math.hypot(ev.clientX - grip.x, ev.clientY - grip.y) > 4) drag = { key: grip.key, dx, dy };
	}
	function gripUp(ev: PointerEvent) {
		if (grip?.pid !== ev.pointerId) return;
		const d = drag;
		grip = null;
		drag = null;
		if (d && ev.type === 'pointerup') drop(d.key, { x: at[d.key].x + d.dx, y: at[d.key].y + d.dy });
	}
	function gripKeys(key: TabKey, ev: KeyboardEvent) {
		const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
		if (!by) return;
		ev.preventDefault();
		const step = ev.shiftKey ? 400 : 100;
		drop(key, { x: at[key].x + by[0] * step, y: at[key].y + by[1] * step });
	}
	/** Lets a circle go: the two that share options join where they overlap, and any other finds the nearest free place. */
	function drop(key: TabKey, to: Point) {
		const now = { ...at, [key]: to };
		const mate: TabKey | null = key === 'customization' ? 'accessibility' : key === 'accessibility' ? 'customization' : null;
		if (mate) {
			const from = now.customization;
			const dx = now.accessibility.x - from.x;
			const dy = now.accessibility.y - from.y;
			// Pulled so far that less than a third of the overlap is left, they come apart.
			const joined = Math.hypot(dx, dy) < lay.customization.r + lay.accessibility.r - (side === null ? 30 : (lay.customization.r + lay.accessibility.r - pair.d) / 3);
			// Joined, it stands squarely on the side it was let go on.
			const to = joined ? (Math.round(Math.atan2(dy, dx) / (Math.PI / 2)) * Math.PI) / 2 : null;
			angle = to;
			if (to !== null) {
				const d = pair.d;
				const [ux, uy] = [Math.cos(to), Math.sin(to)];
				now[key] = key === 'accessibility' ? { x: from.x + ux * d, y: from.y + uy * d } : { x: now.accessibility.x - ux * d, y: now.accessibility.y - uy * d };
			}
		}
		// The one let go keeps its place among those that can stay; whatever it landed on makes room.
		const settled: TabKey[] = side !== null && mate ? [key, mate] : [key];
		if (!mate) {
			const clear = nearestOk((dx, dy) => TAB_KEYS.every((o) => o === key || !clash({ ...foot(key), x: now[key].x + dx, y: now[key].y + dy }, foot(o, now[o]))), 6000, 40);
			if (clear) now[key] = { x: now[key].x + clear.dx, y: now[key].y + clear.dy };
		} else {
			for (const o of [...(side === null ? [mate] : []), ...REST]) {
				const clear = nearestOk((dx, dy) => settled.every((s) => !clash({ ...foot(o, now[o]), x: now[o].x + dx, y: now[o].y + dy }, foot(s, now[s]))), 8000, 40);
				if (clear) now[o] = { x: now[o].x + clear.dx, y: now[o].y + clear.dy };
				settled.push(o);
			}
		}
		put = now;
		// Who has moved one has no more need of the note that says how.
		if (tip) tipDone();
	}
	function reset() {
		angle = 'first';
		put = null;
		note = null;
		tick().then(() => plane?.fit());
	}

	/* ---- The view ---- */
	let view = $state<View>({ x: 0, y: 0, k: 1 });
	let plane: Plane | undefined = $state();
	const k = $derived(zoomStep(view.k));
	const small = $derived(stage.w < 640);
	/** What all of them together are shown at. On a very large screen that alone is near: only closer than it is anything gone into. */
	const whole = $derived(stage.w ? Math.min((stage.w - 48) / (bounds.x1 - bounds.x0), (stage.h - 180) / (bounds.y1 - bounds.y0)) : 0);
	/** From this zoom on, an option's circle can be used; from CLOSE on, it has its explanation too. */
	const READS = 0.56;
	const CLOSE = 0.74;
	const near = $derived(k >= Math.max(READS, whole * 1.2));
	/** The topics of About are only a symbol and a name, readable from farther. */
	const nearTopic = $derived(k >= Math.max(0.42, whole * 1.15));
	const close = $derived(k >= CLOSE);
	const nearest = <T extends Disc>(list: T[], p: Point): T | undefined => list.reduce<T | undefined>((best, c) => (!best || Math.hypot(c.x - p.x, c.y - p.y) - c.r < Math.hypot(best.x - p.x, best.y - p.y) - best.r ? c : best), undefined);
	/**
	 * What has been gone into: the circle in the middle of the screen and, up close, the bubble in it. Only that shows
	 * its options; the others stay as they are from far, and fainter, so that one thing is read at a time.
	 */
	const into = $derived.by((): { tab: TabKey; group: string } | null => {
		if (k < Math.max(whole * 1.15, Math.min(0.42, whole * 1.7))) return null;
		const c = { x: (stage.w / 2 - view.x) / view.k, y: ((stage.h + TOP - 16) / 2 - view.y) / view.k };
		const tab = nearest(TAB_KEYS.map((key) => ({ key, ...foot(key) })), c)!.key;
		if (tab !== 'customization') return { tab, group: '' };
		const o = { x: c.x - at.customization.x, y: c.y - at.customization.y };
		const both = pair.shared.length ? pair.shared : lay.customization.loose;
		const mid = both[(both.length - 1) >> 1];
		return { tab, group: nearest([...lay.customization.bubbles, { key: 'both', x: mid.x, y: mid.y, r: OPT }], o)!.key };
	});
	/** Whether a group of a circle's options shows them ready to use. */
	const opens = (key: TabKey, group = '') => into?.tab === key && (key === 'about' ? nearTopic : near && (key !== 'customization' || into.group === group));
	const bothOpen = $derived(opens('customization', 'both') || opens('accessibility'));
	const faint = (key: TabKey, group = '') => !!into && (into.tab !== key || (key === 'customization' && near && !!group && into.group !== group));
	let note = $state<{ key: string; tab: TabKey; x: number; y: number; from: Point; to: Point; scale: number } | null>(null);
	let tip = $state(false);
	let tipH = $state(0);
	/** The tip shows only while all the circles do: closer, it would lie over what is being read. */
	const tipShown = $derived(tip && !into && !note && k <= whole * 1.12);
	const middle = $derived(small ? Math.max(70, tipShown ? tipH + 72 : 0) : tipShown && tall ? tipH + 24 : tipShown && stage.w < stage.h * 1.85 ? tipH * 0.4 + 12 : 12);
	/** What the top bar takes, and on a phone the row of tabs under it. */
	const TOP = $derived(small ? 116 : 64);
	// Its lines are known only once it shows: then the circles are fitted again above it, unless someone has already moved.
	let fittedTip = false;
	$effect(() => {
		if (!tipShown || !tipH || fittedTip) return;
		fittedTip = true;
		tick().then(() => plane?.fit(false));
	});
	/** Goes to a circle, as large as the screen lets it be. */
	function lookAt(p: Point, r: number, least = 0) {
		const z = Math.max(least, Math.min(1.5, Math.min(stage.w - 8, stage.h - TOP - 16) / (r * 2.05)));
		// Up close nothing lies along the bottom but the zoom buttons in the corner.
		plane?.lookAt(p.x, p.y - (middle - 16) / 2 / z, z);
	}
	/** A circle with nothing in it but its name: its words are in a note. */
	const plain = (key: TabKey) => !lay[key].loose.length && !lay[key].bubbles.length;
	function goTab(key: TabKey) {
		note = null;
		if (plain(key)) {
			lookAt(at[key], 480);
			setTimeout(() => openNote(key, key, { x: 0, y: 0, r: lay[key].r }), ms(240));
		} else lookAt(at[key], lay[key].r);
	}
	/** A press on a circle that is too far to use goes to it, near enough to use it on a narrow phone too. */
	async function goIn(tab: TabKey, d: Disc, least = READS + 0.01) {
		const from = document.activeElement;
		lookAt({ x: at[tab].x + d.x, y: at[tab].y + d.y }, d.r, Math.max(least, whole * 1.25));
		// The button pressed gives way to what it opened: the keyboard goes on from there.
		await tick();
		if (from && !from.isConnected) document.querySelector<HTMLElement>(`[data-tab=${tab}] [data-open]`)?.focus({ preventScroll: true });
	}
	/** A press on an option that is too far to use: to its circle where all of that can be used, else to the option and those by it. */
	function goOption(tab: TabKey, d: Disc) {
		if (Math.min(stage.w, stage.h - TOP - 16) / (lay[tab].r * 2.05) >= READS + 0.01 && tab !== 'customization') goIn(tab, { x: 0, y: 0, r: lay[tab].r });
		else goIn(tab, { ...d, r: 300 });
	}
	export async function go(key?: TabKey) {
		await tick();
		if (key) goTab(key);
		else plane?.fit(false);
	}

	/** How large a tab's name is drawn: as on any circle, far out it stays large enough to read, within the room it has. */
	function titleSize(key: TabKey): number {
		const text = key === 'about' && choices.about === 'F' ? appName : TAB[key].name;
		const room = lay[key].title.w;
		const longest = Math.max(...text.split(' ').map((s) => [...s].length));
		return Math.min(Math.max(38, 17 / k), room / (longest * 0.56));
	}
	const appName = $derived(dir === 'rtl' ? NAME_AR : NAME_LATIN);

	/* ---- Notes: what takes reading opens beside its circle ---- */
	let noteEl: HTMLElement | undefined = $state();
	async function openNote(key: string, tab: TabKey, d: Disc) {
		if (note?.key === key) return void (note = null);
		const z = view.k;
		const width = Math.min(380, stage.w - 32) / z;
		const mid = { x: at[tab].x + d.x, y: at[tab].y + d.y };
		const sx = view.x + mid.x * view.k;
		// About's stand outside its circle, so that they cover none of its other topics; the rest beside their own circle.
		const out = tab === 'about' ? { l: -lay.about.r - d.x, r: lay.about.r - d.x } : { l: -d.r, r: d.r };
		const wide = tab === 'about' ? stage.w > (lay.about.r * 2 + 48) * view.k + width * z : false;
		const right = wide ? d.x >= 0 : sx + (d.r + 24) * view.k + width * z < stage.w - 16;
		const side = wide ? (right ? 1 : -1) : tab === 'about' ? 0 : right ? 1 : sx - (d.r + 24) * view.k - width * z > 16 ? -1 : 0;
		const left = side > 0 ? mid.x + out.r + 24 : side < 0 ? mid.x + out.l - 24 - width : Math.min(Math.max(mid.x - width / 2, (16 - view.x) / view.k), (stage.w - 16 - view.x) / view.k - width);
		note = { key, tab, x: left - at[tab].x, y: side ? d.y - 60 : d.y + d.r + 22, from: { x: d.x + side * d.r, y: side ? d.y : d.y + d.r }, to: { x: side > 0 ? left - at[tab].x : side < 0 ? left - at[tab].x + width : d.x, y: side ? d.y : d.y + d.r + 22 }, scale: 1 / z };
		await tick();
		if (!note || !noteEl) return;
		const h = noteEl.offsetHeight * note.scale;
		// Beside a circle, the note's middle is at the circle's, as far as the note is shorter than the screen.
		if (side) note.y = d.y - Math.min(h / 2, 200);
		const x0 = at[tab].x + note.x;
		const y0 = at[tab].y + note.y;
		plane?.ensure({ x0, x1: x0 + width, y0, y1: y0 + h });
		noteEl.focus({ preventScroll: true });
	}
	/** A topic of About: from far the canvas first goes to it, and its note opens there. */
	async function openTopic(key: string, d: Disc) {
		if (!nearTopic) {
			goTab('about');
			await new Promise((r) => setTimeout(r, ms(240)));
		}
		openNote(key, 'about', d);
	}
	function closeNote() {
		const key = note?.key;
		note = null;
		if (key) (document.getElementById(`sc-${key}`) ?? document.getElementById(`adv-tab-${key}`))?.focus({ preventScroll: true });
	}
	/** Escape closes an open note first. True when it did. */
	export function escape(): boolean {
		if (!note) return false;
		closeNote();
		return true;
	}

	/* ---- The options ---- */
	const less = (key: LookKey) => [...LOOK_CHOICES[key]].reverse();
	const lookPic = (key: LookKey) => settingPic(key === 'darkShade' ? 'shade' : key === 'quickWords' ? 'buttonWords' : key, (key === 'darkShade' || key === 'lightShade' ? [...LOOK_CHOICES[key]] : less(key)).indexOf(look[key] as never), locale);
	const nameOf = (key: string): string =>
		isQuick(key) || isAccess(key) ? m[key] : key === 'onData' ? m.dlOnData : isLang(key) ? m.langName[key as Lang] : key in topic ? topic[key].name : m.look[key as LookKey].name;
	const isOn = (key: string): boolean =>
		isQuick(key) || isAccess(key) ? settings[key] : key === 'onData' ? dictionary.fullOnData : isLang(key) ? prefs.saved.includes(key as Lang) : true;

	/** Said at once where speaking can't work at all, or not in every language. */
	let micNote = $state('');
	let used = $state<number | null>(null);
	const refreshUsage = async () => (used = (await dictionary.usage())?.usage ?? null);
	onMount(() => {
		settings.load();
		look.load();
		fonts.load();
		prefs.load();
		dictionary.start(fetch, base).then(refreshUsage);
		const me = here();
		const v = verdict(me.browser, me.system);
		if (v !== 'yes' && v !== 'unsure') micNote = fill(MIC_TEXT[locale].verdict[v], { b: me.browser === 'other' ? MIC_TEXT[locale].otherBrowser : BROWSER_NAME[me.browser] });
		try {
			tip = localStorage.getItem(TIP) !== '1';
		} catch {
			tip = true;
		}
	});

	const OWN = 'own:';
	let fontError = $state('');
	let fileInput: HTMLInputElement | undefined = $state();
	async function pickFont(ev: Event) {
		const el = ev.currentTarget as HTMLSelectElement;
		const v = el.value;
		fontError = '';
		if (v === 'add') {
			// The list goes back to the font in use until a file is read.
			el.value = look.font === 'own' ? OWN + fonts.chosen : look.font;
			fileInput?.click();
		} else if (v.startsWith(OWN)) {
			if (await fonts.use(v.slice(OWN.length))) look.set('font', 'own');
		} else {
			fonts.another();
			look.set('font', v as never);
		}
	}
	async function addFont(ev: Event) {
		const el = ev.currentTarget as HTMLInputElement;
		const file = el.files?.[0];
		el.value = '';
		if (!file) return;
		fontError = '';
		try {
			if (await fonts.add(file)) look.set('font', 'own');
		} catch {
			fontError = m.fontBad;
		}
	}
	async function dropFont(id: string) {
		if (fonts.chosen === id && look.font === 'own') look.set('font', 'standard');
		await fonts.remove(id);
		if (!fonts.list.length) note = null;
	}

	/* ---- Languages ---- */
	let said = $state('');
	function toggleLang(l: Lang) {
		prefs.toggleLang(l);
		// A language saved here is one the person uses: its data starts downloading.
		if (prefs.saved.includes(l)) dictionary.use(l, true);
	}
	async function get(l: Lang, kind: 'core' | 'full') {
		said = '';
		await dictionary.download(l, kind);
		refreshUsage();
	}
	async function drop_(l: Lang) {
		await dictionary.remove(l);
		said = m.dlRemoved(m.langName[l]);
		refreshUsage();
	}

	/* ---- About ---- */
	const sections = $derived(aboutSections(locale, dictionary.manifest?.counts));
	type Topic = { name: string; icon: string; href?: string; body?: string[] };
	const topic = $derived<Record<string, Topic>>({
		...Object.fromEntries(sections.map((s, i): [string, Topic] => [s.id, { name: choices.about === 'F' ? x.asks[i] : s.title, icon: s.id, body: s.body }])),
		contact: { name: m.contactTitle, icon: 'contact', body: [m.contactText] },
		help: { name: x.help, icon: 'help', href: 'help' },
		contribute: { name: x.contribute, icon: 'contribute', href: 'contribute', body: [CONTRIBUTE[locale].linkText] },
		words: { name: x.allWords, icon: 'words', href: 'words' },
		etymology: { name: m.explainTitle, icon: 'etymology', href: 'etymology' },
		flow0: { name: x.flow[0][0], icon: 'help', body: [x.flow[0][1]] },
		flow1: { name: x.flow[1][0], icon: 'review', body: [x.flow[1][1], ...(sections[1]?.body.slice(1) ?? [])] },
		account: { name: m.tabAccount, icon: 'what', body: [m.accountText, m.accountLocal] },
		licensing: { name: m.tabLicensing, icon: 'sources', body: [m.licensingData] },
		flow2: { name: x.flow[2][0], icon: 'what', body: [x.flow[2][1]] }
	});
	let copied = $state(false);
	async function copy() {
		try {
			await navigator.clipboard.writeText(CONTACT_EMAIL);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			/* the address is there to select */
		}
	}

	/* ---- The first words on the canvas ---- */
	const TIP = 'settings-canvas-tip';
	function tipDone() {
		// The room it took goes back to the circles, where all of them are in view.
		if (tipShown) tick().then(() => plane?.fit());
		tip = false;
		try {
			localStorage.setItem(TIP, '1');
		} catch {
			/* private mode */
		}
	}
	/** Names drawn alike in circles of one kind: all at the size that suits the longest, or, where one has no room, none of them. */
	function alike(names: string[], r: number): { size: number; heading: boolean } {
		// Arabic letters are narrower than the measure, which is for Latin ones.
		const all = names.map((n) => closedText(n, dir === 'rtl' ? r * 1.15 : r, k));
		return { size: Math.min(...all.map((a) => a.size)), heading: all.every((a) => a.heading) };
	}
	const topicText = $derived(alike([...TOPICS, ...PAGES, 'contact'].map((key) => topic[key].name), TOPIC / 2));
	const optionText = $derived(alike([...SHARED, 'readAloud', 'voiceInput'].map(nameOf), OPT / 2));
	const langText = $derived(alike([...LOCALES.map(nameOf), w.onData], OPT / 2));
	const groupText = $derived(alike(GROUPS.map((g) => BUBBLE[g.key]), pair.a.bubbles[0].r));

	const px = (v: number) => `${Math.round(v * 10) / 10}px`;
	const box = (d: Disc) => `transform: translate(${px(d.x - d.r)}, ${px(d.y - d.r)}); width: ${px(d.r * 2)}; height: ${px(d.r * 2)}`;
	const gripScale = $derived(Math.max(1, Math.min(2.6, 38 / (46 * k))));
	/** Another place glides there, unless it is being dragged. */
	const glide = $derived(drag || !ms(1) ? '' : 'glide');
</script>

{#snippet tabIcon(key: TabKey, size: number)}
	<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
		{#if key === 'customization'}<path d="M14 4l6 6-8 7-5-5zM7 12c-3 1-2 5-4 7 4 1 8 0 9-2" />
		{:else if key === 'languages'}<path d="M4 5h9M8.500 3v2M6 5c.5 3 2.500 5.500 5 6.500M11 5c-.5 3-3 6-6.500 7.500M12.500 21l4-10 4 10M14 17.500h5" />
		{:else if key === 'accessibility'}<circle cx="12" cy="4.500" r="1.800" /><path d="M5 8.500c4.500 1.300 9.500 1.300 14 0M12 9.500v5M12 14.500L8.500 21M12 14.500l3.500 6.500" />
		{:else if key === 'account'}<circle cx="12" cy="8" r="4" /><path d="M4.500 20c1-4 4-6 7.500-6s6.500 2 7.500 6" />
		{:else if key === 'licensing'}<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.800 6h5.600zM19 7l-2.800 6h5.600z" />
		{:else}<circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.500v.1" stroke-width="2.4" />{/if}
	</svg>
{/snippet}

{#snippet topicIcon(key: string, size: number)}
	<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
		{#if key === 'what'}<rect x="3" y="4" width="18" height="13" rx="2" /><path d="M9 21h6M12 17v4" /><circle cx="10" cy="10.500" r="3" /><circle cx="14" cy="10.500" r="3" />
		{:else if key === 'review'}<circle cx="8.500" cy="8.500" r="5.500" /><circle cx="15.500" cy="8.500" r="5.500" /><path d="M8.500 18.500l2.500 2.500 5-5" />
		{:else if key === 'sources'}<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.800 6h5.600zM19 7l-2.800 6h5.600z" />
		{:else if key === 'accessibility'}<circle cx="12" cy="4.500" r="1.800" /><path d="M5 8.500c4.500 1.300 9.500 1.300 14 0M12 9.500v5M12 14.500L8.500 21M12 14.500l3.500 6.500" />
		{:else if key === 'contact'}<rect x="3" y="5.500" width="18" height="13" rx="2" /><path d="M3.500 7l8.500 6 8.500-6" />
		{:else if key === 'contribute'}<path d="M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4" />
		{:else if key === 'words'}<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" />
		{:else if key === 'etymology'}<circle cx="5" cy="12" r="2.500" /><circle cx="19" cy="6" r="2.500" /><circle cx="19" cy="18" r="2.500" /><path d="M7.300 11l9.400-4M7.300 13l9.400 4" />
		{:else}<path d="M12 6.200C10 4.600 6.800 4 3 4.300v14c3.800-.3 7 .3 9 1.900 2-1.600 5.200-2.200 9-1.900v-14c-3.800-.3-7 .3-9 1.900zM12 6.200v14" />{/if}
	</svg>
{/snippet}

{#snippet foots(o: QuickOption, id: string)}
	<!-- The pin puts the option on the screen beside the zoom buttons, the switch turns it on and off. -->
	<div class="foot">
		<label class="pin" title={settings.quick.includes(o) ? m.onScreen : m.addToScreen}>
			<input type="checkbox" checked={settings.quick.includes(o)} onchange={(e) => settings.setQuick(o, e.currentTarget.checked)} aria-label={m.addToScreen} aria-describedby="{id}-n" />
			<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" /></svg>
		</label>
		<input type="checkbox" role="switch" class="switch" {id} checked={settings[o]} onchange={(e) => settings.set(o, e.currentTarget.checked)} aria-describedby="{id}-h" />
	</div>
{/snippet}

{#snippet seg(key: LookKey, id: string)}
	<div class="seg" role="radiogroup" aria-labelledby="{id}-n" aria-describedby="{id}-h">
		{#each LOOK_CHOICES[key] as v (v)}
			<label class:on={look[key] === v}>
				<input type="radio" name="{id}-r" value={v} checked={look[key] === v} onchange={() => look.set(key, v as never)} />
				<span>{m.look[key].values[v]}</span>
			</label>
		{/each}
	</div>
{/snippet}

{#snippet body(key: string, tab: TabKey, d: Disc, id: string)}
	{#if isQuick(key)}
		<div class="picture">{@html settingPic(key, settings[key], locale)}</div>
		<label class="name" id="{id}-n" for={id}>{m[key]}</label>
		<p class="help" id="{id}-h">{m[`${key}Help`]}</p>
		{@render foots(key, id)}
	{:else if isAccess(key)}
		<label class="name" id="{id}-n" for={id}>{m[key]}</label>
		<p class="help" id="{id}-h">{m[`${key}Help`]}{#if key === 'voiceInput' && micNote}{' '}<b>{micNote}</b>{/if}</p>
		<div class="foot">
				{#if key === 'voiceInput' && close}<button type="button" class="more" id="sc-mic" aria-expanded={note?.key === 'mic'} onclick={() => openNote('mic', tab, d)}>{w.micHow}</button>{/if}
			<input type="checkbox" role="switch" class="switch" {id} checked={settings[key]} onchange={(e) => settings.set(key, e.currentTarget.checked)} aria-describedby="{id}-h" />
		</div>
	{:else if SLIDERS.includes(key)}
		{@const kk = key as LookKey}
		{@const vals = less(kk)}
		{@const i = vals.indexOf(look[kk] as never)}
		<div class="picture">{@html lookPic(kk)}</div>
		<label class="name" id="{id}-n" for={id}>{m.look[kk].name}</label>
		<p class="help" id="{id}-h">{kk === 'aiMarks' ? w.aiMarksShort : m.look[kk].help}</p>
		<input type="range" {id} class="slide" min="0" max={vals.length - 1} step="1" value={i} style="--at: {(i / (vals.length - 1)) * 100}%" aria-valuetext={m.look[kk].values[vals[i]]} aria-describedby="{id}-h" oninput={(e) => look.set(kk, vals[+e.currentTarget.value] as never)} />
		<p class="now"><span aria-hidden="true">{m.look[kk].values[vals[i]]}</span></p>
	{:else if key === 'darkShade' || key === 'lightShade' || key === 'quickPlace'}
		{#if key !== 'quickPlace'}<div class="picture">{@html lookPic(key)}</div>{/if}
		<p class="name" id="{id}-n">{m.look[key].name}</p>
		<p class="help" id="{id}-h">{m.look[key].help}</p>
		{@render seg(key, id)}
	{:else if key === 'palette'}
		<svg class="swatch" viewBox="0 0 90 44" width="90" height="44" aria-hidden="true" focusable="false"><circle cx="32" cy="22" r="19" fill="var(--a)" fill-opacity=".35" stroke="var(--a)" stroke-width="2" /><circle cx="58" cy="22" r="19" fill="var(--b)" fill-opacity=".35" stroke="var(--b)" stroke-width="2" /></svg>
		<label class="name" id="{id}-n" for={id}>{m.look.palette.name}</label>
		<p class="help" id="{id}-h">{m.look.palette.help}</p>
		<select {id} class="list" aria-describedby="{id}-h" value={look.palette} onchange={(e) => look.set('palette', e.currentTarget.value as never)}>
			{#each LOOK_CHOICES.palette as v (v)}<option value={v}>{m.look.palette.values[v]}</option>{/each}
		</select>
	{:else if key === 'font'}
		<div class="picture">{@html settingPic('font', 0, locale)}</div>
		<label class="name" id="{id}-n" for={id}>{m.look.font.name}</label>
		<p class="help" class:keep={!!fontError} id="{id}-h">{#if fontError}<b role="alert">{fontError}</b>{:else}{m.look.font.help}{/if}</p>
		<div class="foot">
			<select {id} class="list" aria-describedby="{id}-h" value={look.font === 'own' ? OWN + fonts.chosen : look.font} onchange={pickFont}>
				<optgroup label={m.fontApp}>
					{#each LOOK_CHOICES.font.filter((v) => v !== 'own') as v (v)}<option value={v}>{m.look.font.values[v]}</option>{/each}
				</optgroup>
				{#if fonts.list.length}
					<optgroup label={m.fontOwn}>
						{#each fonts.list as f (f.id)}<option value="{OWN}{f.id}">{f.name}</option>{/each}
					</optgroup>
				{/if}
				<option value="add">{m.fontAdd}</option>
			</select>
				{#if fonts.list.length}<button type="button" class="more" id="sc-fonts" aria-expanded={note?.key === 'fonts'} onclick={() => openNote('fonts', tab, d)}>{w.ownFonts}</button>{/if}
		</div>
	{:else if key === 'onData'}
		<label class="name" id="{id}-n" for={id}>{m.dlOnData}</label>
		<p class="help" id="{id}-h">{m.dlOnDataHelp}</p>
		<div class="foot"><input type="checkbox" role="switch" class="switch" {id} checked={dictionary.fullOnData} onchange={(e) => dictionary.setFullOnData(e.currentTarget.checked)} aria-describedby="{id}-h" /></div>
	{:else}
		{@const l = key as Lang}
		{@const st = dictionary.langs[l]}
		{@const f = dictionary.manifest?.languages[l]}
		<label class="name big" id="{id}-n" for={id}>{m.langName[l]}</label>
		{#if AUTONYM[l] !== m.langName[l]}<p class="help keep" lang={l}>{AUTONYM[l]}</p>{/if}
		<p class="help keep" id="{id}-h">
			{#if st.busy}{m.dlProgress(st.busy.kind === 'full' ? m.dlFullPart : m.dlCorePart, m.mb(st.busy.loaded), m.mb(st.busy.total))}
			{:else if st.error}<b role="alert">{m.dlError(st.error)}</b>
			{:else if st.db === 'full'}{m.dlFull(num(locale, f?.entries ?? 0))}{:else if st.db === 'core'}{m.dlCore(num(locale, f?.core_entries ?? 0))}{:else}{m.dlNone}{/if}
			{#if st.memory}{' '}{m.dlMemory}{/if}{#if st.stale}{' '}{m.dlStale}{/if}
		</p>
		<div class="foot">
			{#if f && dictionary.ready && !st.busy}
				{#if (st.db !== 'full' && dictionary.persistent) || st.stale}
					{@const does = m.dlGetFull(m.mb(dictionary.size(l, 'full')))}
					<button type="button" class="pin get" title={does} aria-label={does} onclick={() => get(l, 'full')}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
				{/if}
				{#if st.db !== 'none' && !st.memory}
					<button type="button" class="pin" title={m.dlRemove} aria-label="{m.dlRemove}: {m.langName[l]}" onclick={() => drop_(l)}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
				{/if}
			{/if}
			<input type="checkbox" role="switch" class="switch" {id} checked={prefs.saved.includes(l)} onchange={() => toggleLang(l)} aria-describedby="{id}-h" />
		</div>
	{/if}
{/snippet}

{#snippet sign(key: string)}
	<!-- From too far for its name: its picture, or a language's letters. -->
	{#if isLang(key)}<span class="code" lang="en">{key.toUpperCase()}</span>
	{:else if key === 'readAloud'}<svg viewBox="0 0 24 24" width="90" height="90" aria-hidden="true" focusable="false"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
	{:else if key === 'voiceInput'}<svg viewBox="0 0 24 24" width="90" height="90" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2" /><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
	{:else if key === 'onData'}<svg viewBox="0 0 24 24" width="90" height="90" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.500l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" /></svg>
	{:else if key === 'palette'}<svg viewBox="0 0 90 44" width="150" aria-hidden="true" focusable="false"><circle cx="32" cy="22" r="19" fill="var(--a)" fill-opacity=".35" stroke="var(--a)" stroke-width="2" /><circle cx="58" cy="22" r="19" fill="var(--b)" fill-opacity=".35" stroke="var(--b)" stroke-width="2" /></svg>
	{:else}<span class="picture wide">{@html isQuick(key) ? settingPic(key, settings[key], locale) : key === 'font' ? settingPic('font', 0, locale) : lookPic(key as LookKey)}</span>{/if}
{/snippet}

{#snippet disc(key: string, tab: TabKey, d: Disc, open: boolean, c = TAB[tab].c)}
	{@const id = `set-${tab === 'accessibility' && SHARED.some(([s]) => s === key) ? 'b-' : ''}${key}`}
	{@const tp = tab === 'about' ? topic[key] : undefined}
	{#if tp}
		<div class="opt topic on" style="{box(d)}; --c: {c}">
			{#snippet inside()}
				{@const s = into?.tab === 'about' ? { size: Math.min(closedText(tp.name, d.r * 1.15, k).size, ([...tp.name].length > 22 ? 9.3 : 10.8) / k, (d.r * 1.72) / (Math.max(...tp.name.split(' ').map((q) => [...q].length)) * 0.58)), heading: true } : topicText}
				{#if open || !s.heading}{@render topicIcon(tp.icon, open ? 38 : 84)}{/if}
				{#if open || s.heading}<span class="t-name" style="font-size: {open ? ([...tp.name].length > 34 ? 16.5 : 21) : s.size}px">{tp.name}</span>{/if}
			{/snippet}
			{#if tp.href}
				<a class="whole" data-no-pan aria-label={tp.name} href="{base}/{locale}/{tp.href}/" onclick={onleave}>{@render inside()}</a>
			{:else}
				<button type="button" class="whole" data-pan id="sc-{key}" aria-label={tp.name} aria-expanded={note?.key === key} onclick={() => openTopic(key, d)}>{@render inside()}</button>
			{/if}
		</div>
	{:else}
		<div class="opt" class:on={isOn(key)} class:far={!open} class:close style="{box(d)}; --c: {isLang(key) ? `var(--l-${key})` : c}">
			{#if open}
				{@render body(key, tab, d, id)}
				<!-- Not near enough for the explanation: this goes there. It is on the edge, as what changes a circle is on the other canvases. -->
				{#if !close && !isLang(key)}<button type="button" class="ask" title={w.explain} aria-label={w.explain} aria-describedby="{id}-n" data-no-pan onclick={() => goIn(tab, { ...d, r: 150 }, 0.9)}>?</button>{/if}
			{:else}
				{@const s = tab === 'languages' ? langText : optionText}
				<button type="button" class="whole" data-pan style="font-size: {s.size}px" aria-label={nameOf(key)} onclick={() => goOption(tab, d)}>{#if s.heading}{key === 'onData' ? w.onData : nameOf(key)}{:else}{@render sign(key)}{/if}</button>
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet picture()}
	<!-- Four words, and the meaning they share where all four overlap. -->
	<div class="four" style={box({ x: 0, y: 0, r: 215 })}>
		{@html fourWords(x.shared)}
		<button type="button" class="over" data-pan id="sc-what" aria-label={topic.what.name} aria-expanded={note?.key === 'what'} onclick={() => openTopic('what', { x: 0, y: 0, r: 190 })}></button>
	</div>
{/snippet}

{#snippet flow()}
	<svg class="arrows" aria-hidden="true" focusable="false" viewBox="-400 -20 800 40" style="transform: translate(-400px, -20px); width: 800px; height: 40px">
		{#each [-1, 0] as i (i)}
			{@const x0 = i * (TOPIC + 76) + TOPIC / 2 + 6}
			<path d="M{x0} 0h58M{x0 + 48} -9l10 9-10 9" fill="none" stroke="var(--both)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
		{/each}
	</svg>
	{#each [0, 1, 2] as i (i)}{@render disc(`flow${i}`, 'about', { x: (i - 1) * (TOPIC + 76), y: 0, r: TOPIC / 2 }, opens('about'), ['var(--ety-root)', 'var(--both)', 'var(--accent)'][i])}{/each}
{/snippet}

<div class="stage" dir="ltr" bind:clientWidth={stage.w} bind:clientHeight={stage.h} style="--k: {k}">
	{#if stage.w}
		<Plane bind:this={plane} bind:view {bounds} fitKey="settings" label={w.plane} helpId="settings-plane-help" insetTop={TOP} insetBottom={middle}>
			{#each TAB_KEYS as key (key)}
				{@const l = lay[key]}
				{@const p = live(key)}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<section class="tab {glide}" class:moving={drag?.key === key} class:faint={faint(key)} class:deep={into?.tab === key && key === 'customization' && near} data-tab={key} aria-labelledby="adv-tab-{key}" style="transform: translate({px(p.x)}, {px(p.y)}); --c: {TAB[key].c}" onfocusin={(ev) => plane?.reveal(ev.target as Element)}>
					<div class="ring" style={box({ x: 0, y: 0, r: l.r })} aria-hidden="true"></div>
					<h3 style="transform: translate({px(l.title.x)}, {px(l.title.y)}) translate(-50%, -50%); font-size: {px(titleSize(key))}">
						<button type="button" id="adv-tab-{key}" data-pan {dir} aria-expanded={plain(key) ? note?.key === key : undefined} onclick={() => (plain(key) ? openNote(key, key, { x: 0, y: 0, r: l.r }) : goTab(key))}>{key === 'about' && choices.about === 'F' ? appName : TAB[key].name}{#if key === 'about' && choices.about === 'F'}<span class="sr-only"> ({TAB[key].name})</span>{/if}</button>
					</h3>
					{#each l.bubbles as b (b.key)}
						{@const open = opens(key, b.key)}
						{@const names = b.items.map((o) => w.short[o.key] ?? nameOf(o.key))}
						<div class="bubble" class:closed={!open} class:faint={faint(key, b.key)} role="group" aria-label={BUBBLE[b.key]} data-open={open ? '' : undefined} tabindex="-1" style="{box(b)}; --cap: {(((b.head.y + b.r + b.head.h / 2) / (b.r * 2)) * 100).toFixed(2)}%">
							{#if open}
								<span class="b-head" {dir} style="top: {px(b.r + b.head.y - b.head.h / 2)}; height: {b.head.h}px; font-size: {px(b.head.h * 0.62)}">{BUBBLE[b.key]}</span>
							{:else}
								{@const s = key === 'about' ? closedText(BUBBLE[b.key], b.r, k) : groupText}
								{@const size = Math.min(1.35, Math.max(0.88, (b.r * k) / 112)) / k}
								{@const list = key !== 'about' && b.r * k >= 76}
								<button type="button" class="whole" data-pan title={m.openBubble} style="font-size: {list ? 18.5 * size : s.size}px" {dir} aria-label="{BUBBLE[b.key]}, {w.settings(b.items.length, num(locale, b.items.length))}{list ? `: ${names.join(', ')}` : ''}" onclick={() => goIn(key, b)}>
									{#if s.heading}<b>{BUBBLE[b.key]}</b>{/if}
									{#if list}<span class="names" aria-hidden="true" style="font-size: {px(12.6 * size)}">{#each names as name (name)}<span>{name}</span>{/each}</span>
									{:else if key !== 'about'}<small>{w.settings(b.items.length, num(locale, b.items.length))}</small>{/if}
								</button>
							{/if}
						</div>
						{#if open}<div class="in" {dir} role="group" aria-label={BUBBLE[b.key]}>{#each b.items as o (o.key)}{@render disc(o.key, key, { x: b.x + o.x, y: b.y + o.y, r: o.r }, true)}{/each}</div>{/if}
					{/each}
					<div class="in" class:faint={faint(key, 'both')} {dir}>
						{#if key === 'about' && choices.about === 'D'}{@render picture()}{/if}
						{#if key === 'about' && choices.about === 'E'}{@render flow()}{/if}
						{#each l.loose as o (o.key)}{@render disc(o.key, key, o, opens(key, 'both'))}{/each}
					</div>
					<!-- The symbol on the edge moves the circle, with a pointer or the arrow keys. -->
					<button type="button" class="grip" style="transform: translate(-50%, {px(-l.r)}) translateY(-50%) scale({gripScale})" title={fill(m.moveWord, { a: TAB[key].name })} aria-label={fill(m.moveWord, { a: TAB[key].name })} data-no-pan onpointerdown={(ev) => gripDown(key, ev)} onpointermove={gripMove} onpointerup={gripUp} onpointercancel={gripUp} onkeydown={(ev) => gripKeys(key, ev)}>{@render tabIcon(key, 24)}</button>
				</section>
			{/each}
			{#if pair.shared.length}
				<!-- What both circles have, over both. -->
				{@const p = live('customization')}
				<div class="tab {glide}" class:faint={!!into && !(into.tab === 'accessibility' || (into.tab === 'customization' && (!near || into.group === 'both')))} role="group" aria-label={TAB.accessibility.name} style="transform: translate({px(p.x)}, {px(p.y)})">
					<div class="in" {dir}>{#each pair.shared as o (o.key)}{@render disc(o.key, 'customization', o, bothOpen, 'var(--both)')}{/each}</div>
				</div>
			{/if}
			{#if note}
				{@const n = note}
				{@const p = at[n.tab]}
				<div class="noteLayer" style="transform: translate({px(p.x)}, {px(p.y)}); --c: {TAB[n.tab].c}">
					<svg class="tie" aria-hidden="true" focusable="false"><path d="M{n.from.x} {n.from.y}L{n.to.x} {n.to.y}" /></svg>
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
					<div class="note open" bind:this={noteEl} tabindex="-1" role="group" aria-label={topic[n.key]?.name ?? (n.key === 'mic' ? w.micHow : w.ownFonts)} {dir} data-no-pan data-scroll style="transform: translate({px(n.x)}, {px(n.y)}) scale({n.scale}); width: {Math.min(380, stage.w - 32)}px; max-height: {stage.h - 90}px">
						<div class="n-top"><b>{topic[n.key]?.name ?? (n.key === 'mic' ? w.micHow : w.ownFonts)}</b><button type="button" class="n-x" aria-label={m.close} onclick={closeNote}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg></button></div>
						{#if n.key === 'mic'}<MicHelp {locale} />
						{:else if n.key === 'fonts'}
							<p>{m.fontAddHelp}</p>
							<ul class="fonts">
								{#each fonts.list as f (f.id)}<li><bdi>{f.name}</bdi><button type="button" class="n-x" aria-label={fill(m.fontRemove, { a: f.name })} title={fill(m.fontRemove, { a: f.name })} onclick={() => dropFont(f.id)}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></button></li>{/each}
							</ul>
						{:else}
							{#each topic[n.key]?.body ?? [] as text, i (i)}<p class:muted={n.key === 'account' && i > 0}>{text}</p>{/each}
							{#if n.key === 'licensing'}<p><a class="btn" href="{base}/{locale}/credits/" onclick={onleave}>{m.creditsLink}</a></p>{/if}
							{#if n.key === 'contact'}
								<p class="mail"><a href="mailto:{CONTACT_EMAIL}" dir="ltr">{CONTACT_EMAIL}</a><button type="button" class="btn" onclick={copy}><span role="status">{copied ? x.copied : x.copyEmail}</span></button></p>
							{/if}
						{/if}
					</div>
				</div>
			{/if}
		</Plane>
	{/if}
	<p id="settings-plane-help" class="sr-only" {dir}>{m.planeHelp}</p>

	<div class="cluster back" data-no-pan>
		<button type="button" class="ctl icon" id="settings-back" onclick={onleave} aria-label={w.back} title={w.back}>
			<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
		</button>
		<h2 id="adv-title" {dir}>{m.advancedTitle}</h2>
	</div>
	<div class="controls" data-no-pan>
		<div class="cluster">
			<button type="button" class="ctl icon only" disabled={!put} onclick={reset} aria-label={w.reset}>
				<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M19 12a7 7 0 1 1-2.300-5.200M19.500 3.500v4.500H15" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" /></svg>
				<span class="lbl" {dir}>{w.reset}</span>
			</button>
		</div>
	</div>
	<!-- To each tab from anywhere: up close the others are out of view. -->
	<nav class="jump" aria-label={w.jump} data-no-pan {dir}>
		{#each TAB_KEYS as key (key)}
			<button type="button" class:here={into?.tab === key} aria-current={into?.tab === key ? 'true' : undefined} style="--c: {TAB[key].c}" title={TAB[key].name} aria-label={fill(m.goTo, { a: TAB[key].name })} onclick={() => goTab(key)}><i>{@render tabIcon(key, 18)}</i><span>{TAB[key].name}</span></button>
		{/each}
	</nav>
	{#if tipShown}
		<div class="note tip" {dir} bind:offsetHeight={tipH} transition:pop={{ from: 'bottom' }}>
			<p><b>{w.tipsTitle}.</b>{#each w.tips as line (line)}{' '}<span>{line}</span>{/each}</p>
			<button type="button" class="n-x" aria-label={m.dismissHint} onclick={tipDone}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg></button>
		</div>
	{/if}
	<ZoomBar {locale} k={view.k} onzoom={(f) => plane?.zoomBy(f)} onfit={() => ((note = null), plane?.fit())} />
	<input bind:this={fileInput} type="file" class="file" tabindex="-1" aria-label={m.fontAdd} accept=".ttf,.otf,.woff,.woff2,font/*" onchange={addFont} />
	<p class="sr-only" aria-live="polite">{said}</p>
</div>

<style>
	.back {
		position: absolute;
		top: 0.75rem;
		left: 0.75rem;
		z-index: 15;
		padding-right: 1.1rem;
	}
	.stage .cluster.back {
		padding-inline-end: 1.1rem;
	}
	/* Each tab as a small circle, always in the same place. */
	.jump {
		position: absolute;
		top: 0.75rem;
		/* In the middle of what the title and the button to put back leave. */
		left: calc(50% + 5.6rem);
		z-index: 15;
		display: flex;
		gap: 0.15rem;
		padding: 0.1rem 0.3rem;
		border: 1px solid var(--hairline);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 2px 10px var(--shadow);
		transform: translateX(-50%);
	}
	.jump button {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 44px;
		padding: 0 0.7rem 0 0.35rem;
		border: 0;
		border-radius: 999px;
		background: none;
		color: var(--muted);
		font: inherit;
		font-size: 0.9rem;
		white-space: nowrap;
		cursor: pointer;
	}
	.jump button:dir(rtl) {
		padding: 0 0.35rem 0 0.7rem;
	}
	.jump i {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border: 2px solid var(--c);
		border-radius: 50%;
		background: var(--surface);
		color: var(--text);
	}
	.jump button:hover,
	.jump .here {
		color: var(--text);
	}
	.jump button:hover i,
	.jump .here i {
		background: color-mix(in srgb, var(--c) 32%, var(--surface));
	}
	.jump .here {
		font-weight: 650;
	}
	@media (max-width: 1140px) {
		.jump span {
			display: none;
		}
		.jump button,
		.jump button:dir(rtl) {
			justify-content: center;
			min-width: 46px;
			padding: 0;
		}
	}
	@media (max-width: 640px) {
		.jump {
			top: 4.1rem;
			left: 50%;
			gap: 0.35rem;
		}
	}
	h2 {
		margin: 0 0 0 0.35rem;
		font-size: 1.05rem;
	}
	.tab,
	.noteLayer,
	.ring,
	.opt,
	.bubble,
	.four,
	.arrows,
	h3,
	.grip,
	.note.open,
	.note.hung,
	.tie {
		position: absolute;
		left: 0;
		top: 0;
	}
	.glide,
	.glide :is(.ring, .opt, .bubble, h3, .grip) {
		transition:
			transform 220ms var(--ease),
			width 220ms var(--ease),
			height 220ms var(--ease);
	}
	.tab.moving {
		z-index: 2;
	}
	.ring {
		border: 3px solid var(--c);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 9%, transparent);
		pointer-events: none;
	}
	.moving .ring {
		border-style: dashed;
	}
	h3 {
		margin: 0;
		font-weight: 700;
		line-height: 1.1;
		z-index: 1;
	}
	h3 button {
		padding: 0.1em 0.2em;
		border: 0;
		border-radius: 0.3em;
		background: none;
		color: var(--text);
		font: inherit;
		white-space: nowrap;
		cursor: zoom-in;
	}
	h3 button:hover {
		color: var(--c);
	}
	.grip {
		z-index: 2;
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		padding: 0;
		border: 2px solid var(--c);
		border-radius: 50%;
		background: var(--surface);
		box-shadow: 0 2px 8px var(--shadow);
		color: var(--text);
		cursor: grab;
		touch-action: none;
	}
	/* A finger needs more than what is drawn. */
	.grip::after {
		content: '';
		position: absolute;
		inset: -12px;
		border-radius: 50%;
	}
	.controls .ctl .lbl {
		right: 0;
		left: auto !important;
		transform: none !important;
	}
	.moving .grip {
		cursor: grabbing;
	}
	.bubble {
		border: 2px solid var(--bubble);
		border-radius: 50%;
		background:
			linear-gradient(transparent var(--cap, 0%), var(--bubble) var(--cap, 0%) calc(var(--cap, 0%) + 2px), transparent calc(var(--cap, 0%) + 2px)) border-box,
			color-mix(in srgb, var(--bubble) 8%, transparent);
	}
	.bubble:focus {
		outline: none;
	}
	.bubble.closed {
		background: color-mix(in srgb, var(--bubble) 14%, transparent);
	}
	.bubble.closed:hover {
		background: color-mix(in srgb, var(--bubble) 24%, transparent);
	}
	/* What has not been gone into stays as it is from far, only fainter. */
	.faint > .ring {
		border-color: color-mix(in srgb, var(--c) 35%, transparent);
		background: none;
	}
	.faint > h3 button,
	.deep > h3 button,
	.faint .whole,
	.bubble.faint .whole small {
		color: var(--muted);
		font-weight: 500;
	}
	.faint > .grip {
		border-color: color-mix(in srgb, var(--c) 40%, var(--plane-bg));
		background: var(--plane-bg);
		box-shadow: none;
		color: var(--muted);
	}
	.bubble.faint,
	.tab.faint .bubble {
		border-color: color-mix(in srgb, var(--bubble) 35%, transparent);
		background: none;
	}
	.faint .opt.opt.opt {
		border-color: color-mix(in srgb, var(--c) 30%, transparent);
		background: none;
	}
	.faint :is(.opt svg, .four) {
		opacity: 0.45;
	}
	.b-head {
		position: absolute;
		inset-inline: 0;
		display: grid;
		place-content: center;
		font-weight: 700;
	}
	.whole {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25em;
		width: 100%;
		height: 100%;
		padding: 0.4em;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--text);
		font: inherit;
		font-weight: 600;
		line-height: 1.2;
		text-align: center;
		text-decoration: none;
		cursor: pointer;
	}
	.closed .whole,
	.far .whole {
		cursor: zoom-in;
	}
	/* What a closed bubble holds, by name, so that nothing has to be opened to be found. */
	.names {
		display: grid;
		font-weight: 450;
		line-height: 1.5;
		white-space: nowrap;
	}
	.whole small {
		color: var(--muted);
		font-size: 0.8em;
		font-weight: 400;
	}
	.opt {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		padding: 14px 26px;
		border: 2px solid color-mix(in srgb, var(--c) 50%, transparent);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 5%, var(--plane-bg));
		font-size: 14px;
		text-align: center;
	}
	.opt.on {
		border-color: var(--c);
		background: color-mix(in srgb, var(--c) 17%, var(--plane-bg));
	}
	/* At the zoom where it can just be used, an option is its picture, its name and its control, as large as they go. */
	.opt:not(.close) .help:not(.keep) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.opt:not(.close, .far, .topic) {
		--big: 1.3;
		padding: 10px 20px;
	}
	.opt.far,
	.opt.topic {
		padding: 0;
	}
	.topic:hover {
		background: color-mix(in srgb, var(--c) 30%, var(--plane-bg));
	}
	.topic svg {
		color: var(--c);
	}
	.t-name {
		max-width: 88%;
		line-height: 1.25;
		overflow-wrap: anywhere;
	}
	.picture {
		width: 104px;
		flex: none;
	}
	.picture :global(svg),
	.four :global(svg) {
		display: block;
		width: 100%;
	}
	.picture.wide {
		width: 180px;
	}
	.code {
		font-size: 76px;
	}
	.name {
		margin: 2px 0 0;
		font-size: calc(16px * var(--big, 1));
		font-weight: 650;
		line-height: 1.25;
	}
	.name.big {
		font-size: calc(20px * var(--big, 1));
	}
	label.name {
		cursor: pointer;
	}
	.help {
		margin: 3px 0 0;
		max-width: 212px;
		color: var(--muted);
		font-size: calc(13.5px * (var(--big, 1) + 2) / 3 * 1.0);
		line-height: 1.3;
	}
	.help b {
		color: var(--text);
	}
	.now {
		margin: 0;
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: calc(14px * var(--big, 1));
		font-weight: 600;
		line-height: 1.2;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		margin-top: 6px;
	}
	.pin {
		position: relative;
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 1.5px solid var(--border);
		border-radius: 50%;
		background: none;
		color: var(--muted);
		cursor: pointer;
	}
	.ask {
		position: absolute;
		top: 14.6%;
		left: 85.4%;
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		padding: 0;
		border: 2px solid var(--c);
		border-radius: 50%;
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 24px;
		font-weight: 700;
		transform: translate(-50%, -50%);
		cursor: zoom-in;
	}
	.ask:hover {
		background: color-mix(in srgb, var(--c) 32%, var(--surface));
	}
	.foot,
	.seg,
	.list {
		zoom: var(--big, 1);
	}
	.slide {
		zoom: var(--big, 1);
	}
	.foot .list {
		zoom: 1;
	}
	.pin:hover {
		border-color: var(--accent);
		color: var(--text);
	}
	.pin input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.pin:has(input:checked) {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-text);
	}
	.pin.get {
		border-color: var(--accent);
		color: var(--accent);
	}
	.pin:has(input:focus-visible),
	.seg label:has(input:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.more {
		padding: 4px 9px;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: none;
		color: var(--text);
		font: inherit;
		font-size: 12px;
		cursor: pointer;
	}
	.list {
		max-width: 150px;
		min-height: 32px;
		margin-top: 6px;
		padding: 0 6px;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 13px;
	}
	.foot .list {
		margin-top: 0;
	}
	.foot:has(.more) .list {
		max-width: 96px;
	}
	.seg {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 4px;
		margin-top: 7px;
	}
	.seg label {
		position: relative;
		padding: 4px 8px;
		border: 1px solid var(--border);
		border-radius: 999px;
		color: var(--muted);
		font-size: 12px;
		line-height: 1.3;
		cursor: pointer;
	}
	.seg input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	.seg .on {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 22%, transparent);
		color: var(--text);
		font-weight: 600;
	}
	.slide {
		width: 128px;
		height: 24px;
		margin: 2px 0 0;
		appearance: none;
		background: none;
		cursor: pointer;
	}
	.slide::-webkit-slider-runnable-track {
		height: 6px;
		border-radius: 999px;
		background: linear-gradient(to right, var(--accent) var(--at), var(--border) var(--at));
	}
	:global([dir='rtl']) .slide:dir(rtl)::-webkit-slider-runnable-track {
		background: linear-gradient(to left, var(--accent) var(--at), var(--border) var(--at));
	}
	.slide::-moz-range-track {
		height: 6px;
		border-radius: 999px;
		background: var(--border);
	}
	.slide::-moz-range-progress {
		height: 6px;
		border-radius: 999px;
		background: var(--accent);
	}
	.slide::-webkit-slider-thumb {
		appearance: none;
		width: 18px;
		height: 18px;
		margin-top: -6px;
		border: 3px solid var(--surface);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.slide::-moz-range-thumb {
		width: 13px;
		height: 13px;
		border: 3px solid var(--surface);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	:is(button, a, select, .slide):focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.four {
		display: grid;
		place-items: center;
	}
	.over {
		position: absolute;
		inset: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		cursor: pointer;
	}

	/* A note, as those people put on a study board. */
	.note {
		box-sizing: border-box;
		padding: 0.8rem 1rem;
		border: 1px solid var(--note-border);
		border-radius: var(--radius);
		background: color-mix(in srgb, var(--note-border) 16%, var(--surface));
		box-shadow: 0 6px 18px var(--shadow);
		color: var(--text);
		font-size: 15px;
		line-height: 1.5;
		cursor: auto;
	}
	.note p {
		margin: 0 0 0.6rem;
	}
	.note p:last-child {
		margin: 0;
	}
	.noteLayer {
		z-index: 5;
	}
	.note.open {
		overflow-y: auto;
		overscroll-behavior: contain;
		transform-origin: 0 0;
		user-select: text;
	}
	.note.open:focus-visible {
		outline: 3px solid var(--focus);
	}
	.n-top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.6rem;
		margin-block-end: 0.3rem;
	}
	.n-x {
		flex: none;
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		margin: -4px -6px 0 0;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
		cursor: pointer;
	}
	.n-x:hover {
		background: var(--chip-bg);
	}
	/* Too far out to read, a note shows only that it has words. */
	.lines {
		display: block;
		height: 130px;
		background: repeating-linear-gradient(color-mix(in srgb, var(--note-border) 55%, transparent) 0 14px, transparent 14px 38px);
	}
	/* The layer has no width of its own, and a picture is never wider than what holds it. */
	.arrows {
		max-width: none;
	}
	.tie {
		max-width: none;
		width: 1px;
		height: 1px;
		overflow: visible;
		pointer-events: none;
	}
	.tie path {
		fill: none;
		stroke: var(--note-border);
		stroke-width: 3;
		stroke-dasharray: 2 8;
		stroke-linecap: round;
	}
	.fonts {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.fonts li {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.mail {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	/* Along the bottom, in the room that fitting keeps free, so that it covers no circle. */
	.tip {
		position: absolute;
		bottom: 0.75rem;
		left: 0.75rem;
		z-index: 14;
		display: flex;
		align-items: start;
		gap: 0.4rem;
		/* In the corner that the round shapes leave free. */
		max-width: 14.5rem;
		padding: 0.5rem 0.5rem 0.6rem 0.9rem;
		font-size: 0.84rem;
		line-height: 1.4;
	}
	.tip:dir(rtl) {
		padding: 0.5rem 0.9rem 0.6rem 0.5rem;
	}
	.tip p {
		margin: 0;
	}
	.tip .n-x {
		margin: 0;
	}
	.muted {
		color: var(--muted);
	}
	.file {
		display: none;
	}
	@media (max-width: 640px) {
		.tip {
			bottom: 4rem;
			max-width: calc(100% - 1.5rem);
		}
	}
</style>
