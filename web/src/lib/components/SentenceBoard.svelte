<script lang="ts">
	import { tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import { AUTONYM, fill, LOCALE_DIR, LOCALES, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { siteBase } from '#lib/base.ts';
	import { ms, pop } from '#lib/motion.ts';
	import { sentences } from '#lib/sentences.svelte.ts';
	import { bonds, grammarOf, loners, moveRow, partsText, pieces, rowsOf, said, saidText, type Said, type Sentence, type SentenceNote, type SentState, type Way } from '#lib/sentences.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import { languageOf, LONGEST, tidy } from '#lib/typed/sentence.ts';
	import { Stopped, typed, type Step } from '#lib/typed/typed.svelte.ts';
	import CardShell from './CardShell.svelte';
	import type { Extra } from './Extras.svelte';
	import MarkSymbol from './MarkSymbol.svelte';

	/**
	 * A sentence on the canvas with its translations around it: to the left, to the right and below, or
	 * one under the other on a narrow screen. Pointing at a translation, reaching it with the keyboard or
	 * tapping it joins each part of the sentence to where it went, and explains the difference.
	 * What is pointed at stays shown until something else is, so the explanation can be read and its
	 * sources followed.
	 */
	let {
		e,
		locale,
		k,
		room,
		langs,
		front = false,
		linkState,
		onreach,
		onpicked,
		onchange,
		holdBack = (_, f) => f,
		onmeasure,
		oncommit,
		onremove,
		onlink,
		onunlink
	}: {
		e: Extra & { sent: SentState };
		locale: Locale;
		/** Zoom of the plane. */
		k: number;
		/** The canvas's width on the screen. */
		room: number;
		/** The languages shown, in the person's order. */
		langs: Lang[];
		front?: boolean;
		linkState: 'none' | 'linked' | 'picked';
		onreach: (el: Element) => void;
		/** Its translations are there now, around it. */
		onpicked: (uid: string) => void;
		onchange: (uid: string, patch: Partial<Extra>) => void;
		holdBack?: (uid: string, f: number) => number;
		onmeasure: (uid: string, w: number, h: number) => void;
		oncommit: () => void;
		onremove: (uid: string) => void;
		onlink?: (uid: string) => void;
		onunlink: (uid: string) => void;
	} = $props();

	const m = $derived(t(locale));
	const st = $derived(e.sent);
	$effect(() => void sentences.load(locale));
	/** Another sentence is being picked: the one there stays until then. */
	let picking = $state(false);
	const sentence = $derived(picking ? undefined : (st.own ?? sentences.find(st.id)));
	const NARROW = 860;
	const narrow = $derived(room > 0 && room < NARROW);
	const W = $derived(narrow ? 350 : 980);
	const HEAD_W = $derived(narrow ? 350 : 470);

	/* ---- Its translations ---- */

	const PLACES = ['left', 'right', 'bottom'] as const;
	interface Side {
		l: Lang;
		place: (typeof PLACES)[number];
		ways: Way[];
		at: number;
		way: Way;
		rows: number[];
	}
	const sides = $derived.by((): Side[] => {
		if (!sentence) return [];
		const s = sentence;
		return langs
			.filter((l) => l !== s.lang && s.to[l]?.length)
			.slice(0, 3)
			.map((l, i) => {
				const ways = s.to[l]!;
				const at = Math.min(st.ways?.[l] ?? 0, ways.length - 1);
				return { l, place: PLACES[i], ways, at, way: ways[at], rows: rowsOf(ways[at], settings.allOrders, st.rows?.[`${l}.${at}`]) };
			});
	});
	const sayOrder = (s: Sentence, x: Side, order: number) => said(x.way.words, x.way.orders[order].o, x.l, s.end);

	/** The translation whose links show. */
	let on = $state<Lang | null>(null);
	const active = $derived(sides.find((x) => x.l === on));
	/** The order whose note shows: the one pointed at, or else the first. */
	let looked = $state<{ l: Lang; at: number; order: number } | null>(null);
	const order = $derived(active ? (looked && looked.l === active.l && looked.at === active.at && active.rows.includes(looked.order) ? looked.order : active.rows[0]) : -1);

	/* Passing over one on the way to another shows nothing: the pointer has to rest on it. */
	let resting: ReturnType<typeof setTimeout> | undefined;
	/** Where an order was pressed to go first: the one that slides under the pointer then is not pointed at. (A press counts whole pixels, a move parts of them.) */
	let still: { x: number; y: number } | null = null;
	function rest(ev: PointerEvent, run: () => void, wait: number) {
		if (ev.pointerType !== 'mouse' || (still && Math.hypot(still.x - ev.clientX, still.y - ev.clientY) < 2)) return;
		still = null;
		clearTimeout(resting);
		resting = setTimeout(run, wait);
	}
	$effect(() => () => clearTimeout(resting));
	/** Reached with the keyboard. A finger's press gives the focus first: were the card to move up then, the press would miss its button. */
	const byKeys = (ev: FocusEvent) => (ev.target as Element).matches(':focus-visible');
	function show(l: Lang) {
		on = l;
	}
	function look(x: Side, o: number) {
		on = x.l;
		looked = { l: x.l, at: x.at, order: o };
	}

	/** An order can do without a word of the translation ("أثمر الجهد" beside "لقد أثمر الجهد"): what the first row leaves out joins nothing. */
	const links = $derived.by(() => {
		if (!sentence || !active) return [];
		const there = said(active.way.words, active.way.orders[active.rows[0]].o, active.l, '').map((p) => p.i);
		return bonds(sentence, active.way).flatMap((b) => {
			const to = b.to.filter((j) => there.includes(j));
			if (to.length === b.to.length) return [b];
			const src = b.src.filter((i) => to.some((j) => sentence.words[i].e.some((e) => active.way.words[j].e.includes(e))));
			return src.length ? [{ src, to }] : [];
		});
	});
	const alone = $derived(sentence && active ? loners(sentence, active.way) : []);
	/** The link a part belongs to: its color. */
	const linkOf = (side: 'src' | 'to', i: number) => links.findIndex((b) => b[side].includes(i));
	/** The part pointed at, on either side: its link stands out. */
	let hot = $state<{ side: 'src' | 'to'; i: number } | null>(null);
	const hotLink = $derived(hot && active ? linkOf(hot.side, hot.i) : -1);
	const isHot = (side: 'src' | 'to', i: number) => !!active && (hotLink >= 0 ? linkOf(side, i) === hotLink : hot?.side === side && hot.i === i);
	// Far enough apart to tell one from the next, mixed with the text's own color in the styles so they read on any theme.
	const HUES = [212, 28, 150, 330, 265, 190, 50, 0, 95];
	const hue = (n: number) => HUES[n % HUES.length];

	/** What a part's button is called: itself and what it became. */
	function partName(side: 'src' | 'to', i: number): string {
		const s = sentence!;
		const mine = side === 'src' ? s.words : active!.way.words;
		const n = active ? linkOf(side, i) : -1;
		if (!active) return mine[i].t;
		if (n >= 0) {
			const other = side === 'src' ? partsText(active.way.words, links[n].to) : partsText(s.words, links[n].src);
			return fill(m.sentSame, { a: partsText(mine, side === 'src' ? links[n].src : links[n].to), b: other });
		}
		if (active.way.by === 'device') return mine[i].t;
		return fill(m.sentSame, { a: mine[i].t, b: fill(side === 'src' ? m.sentNotIn : m.sentOnly, { a: m.langName[active.l] }) });
	}

	/* ---- What the person changes ---- */

	const change = (patch: Partial<SentState>) => (onchange(e.uid, { sent: { ...st, ...patch } }), oncommit());
	function pick(s: Sentence) {
		picking = false;
		on = looked = hot = null;
		stop();
		change({ id: s.id, t: saidText(said(s.words, null, s.lang, s.end)), own: undefined, ways: {}, rows: {} });
		tick().then(() => {
			shell?.focus();
			// Once its translations have their size.
			requestAnimationFrame(() => requestAnimationFrame(() => onpicked(e.uid)));
		});
	}

	/* ---- A sentence the person types ---- */

	const base = siteBase();
	let draft = $state('');
	/** The language they say it is in; until then, the one it looks like. */
	let said_in = $state<Lang | null>(null);
	const typedLang = $derived(said_in ?? languageOf(draft) ?? locale);
	const intoOf = (from: Lang) => langs.filter((l) => l !== from).slice(0, 3);
	/** Megabytes that the first sentence downloads; null until that is known, and where the site has no translator. */
	let toGet = $state<number | null>(null);
	let noTranslator = $state(false);
	const MB = (bytes: number) => Math.max(1, Math.round(bytes / 1e6));
	const asking = $derived(!sentence && !st.own);
	$effect(() => {
		if (!asking && !picking) return;
		const [from, to] = [typedLang, intoOf(typedLang)];
		let gone = false;
		typed.missing(base, from, to).then(
			(n) => gone || ((toGet = n), (noTranslator = false)),
			() => gone || (noTranslator = true)
		);
		return () => (gone = true);
	});
	/** What the typed sentence waits for now. */
	let busy = $state<{ step: Step; l: Lang | null } | null>(null);
	let broke = $state(false);
	/** Which try is the latest: an earlier one that ends late changes nothing. */
	let tries = 0;
	async function translate(text: string, from: Lang) {
		if (!tidy(text)) return;
		const mine = ++tries;
		const into = intoOf(from);
		broke = false;
		busy = { step: 'load', l: null };
		on = looked = hot = null;
		let seen = false;
		try {
			await typed.go(base, text, from, into, (s, step, l) => {
				if (mine !== tries) return;
				picking = false;
				busy = { step, l };
				onchange(e.uid, { sent: { ...st, id: s.id, t: saidText(said(s.words, null, s.lang, s.end)), own: s, ways: {}, rows: {} } });
				if (step === 'translate' && !Object.keys(s.to).length) tick().then(() => shell?.focus());
				else if (!seen) {
					seen = true;
					tick().then(() => requestAnimationFrame(() => requestAnimationFrame(() => onpicked(e.uid))));
				}
			});
			if (mine !== tries) return;
			busy = null;
			notice = m.sentDone;
			oncommit();
		} catch (err) {
			if (mine !== tries) return;
			busy = null;
			if (err instanceof Stopped) return;
			broke = true;
			if (st.own) oncommit();
		}
	}
	function stop() {
		if (!busy) return;
		tries++;
		busy = null;
		typed.stop();
		if (st.own) oncommit();
	}
	$effect(() => () => void (busy && typed.stop()));
	/** Languages shown now that the typed sentence isn't in. */
	const lacks = $derived(st.own && !busy && !picking ? intoOf(st.own.lang).filter((l) => !st.own!.to[l]) : []);
	function rewrite() {
		stop();
		broke = false;
		draft = st.own ? st.t : '';
		// Only what the person said against our guess is kept: the next sentence can be in another language.
		said_in = st.own && languageOf(draft) !== st.own.lang ? st.own.lang : null;
		picking = true;
		tick().then(focus);
	}
	const doing = $derived(!busy ? '' : busy.step === 'order' ? m.sentOrdering : busy.l ? fill(m.sentDoing, { a: m.langName[busy.l] }) : m.sentLoading);

	function turn(x: Side, by: number) {
		change({ ways: { ...st.ways, [x.l]: (x.at + by + x.ways.length) % x.ways.length } });
		looked = null;
		on = x.l;
	}
	let notice = $state('');
	const arrange = (x: Side, o: number, to: number): Partial<SentState> => ({ rows: { ...st.rows, [`${x.l}.${x.at}`]: moveRow(x.way, settings.allOrders, st.rows?.[`${x.l}.${x.at}`], o, to) } });
	function put(x: Side, o: number, to: number, from?: string) {
		const at = Math.max(0, Math.min(to, x.rows.length - 1));
		change(arrange(x, o, at));
		look(x, o);
		notice = fill(m.sentMoved, { a: saidText(sayOrder(sentence!, x, o)), n: num(locale, at + 1) });
		// Its place in the page changed: the focus goes with it.
		if (from) tick().then(() => root?.querySelector<HTMLElement>(`[data-row="${x.l}.${o}"] ${from}`)?.focus({ preventScroll: true }));
	}

	/* An order dragged by its handle: the others make room as it passes them. */
	let held = $state<{ l: Lang; o: number; pid: number; moved: boolean } | null>(null);
	function hold(ev: PointerEvent, x: Side, o: number) {
		if (ev.pointerType === 'mouse' && ev.button !== 0) return;
		ev.preventDefault();
		ev.stopPropagation();
		(ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
		held = { l: x.l, o, pid: ev.pointerId, moved: false };
		// In one column the card would move up from under the finger: it does once the order is let go.
		if (!narrow || on === x.l) look(x, o);
	}
	function drag(ev: PointerEvent) {
		if (!held || ev.pointerId !== held.pid) return;
		const x = sides.find((s) => s.l === held!.l);
		const list = root?.querySelector<HTMLElement>(`[data-rows="${held.l}"]`);
		if (!x || !list) return;
		const rows = [...list.children] as HTMLElement[];
		// Where the pointer is in the list, in the list's own lengths: rows on their way to a new place don't count.
		const y = (ev.clientY - list.getBoundingClientRect().top) / (k * st.s);
		const at = rows.filter((r) => r.dataset.row !== `${held!.l}.${held!.o}` && r.offsetTop + r.offsetHeight / 2 < y).length;
		if (at === x.rows.indexOf(held.o)) return;
		held.moved = true;
		onchange(e.uid, { sent: { ...st, ...arrange(x, held.o, at) } });
	}
	function drop(ev: PointerEvent) {
		if (!held || ev.pointerId !== held.pid) return;
		if (held.moved) oncommit();
		const x = sides.find((y) => y.l === held!.l);
		if (x) look(x, held.o);
		held = null;
	}

	/* ---- The thing itself: moved and resized by the sentence's card ---- */

	let root: HTMLElement | undefined = $state();
	let shell: { focus: () => void } | undefined = $state();
	export function focus() {
		// Where a keyboard would come up over the board, the person taps the box themselves.
		const box = matchMedia('(hover: hover)').matches ? '.write textarea' : '.picks button';
		const first = root?.querySelector<HTMLElement>(box) ?? root?.querySelector<HTMLElement>('.picks button');
		if (first) first.focus({ preventScroll: true });
		else shell?.focus();
	}
	let from = { x: 0, y: 0, s: 1 };
	const host = $derived({
		px: k * st.s,
		w: HEAD_W,
		grab: () => (from = { x: e.x, y: e.y, s: st.s }),
		move: (dx: number, dy: number) => onchange(e.uid, { x: Math.round(from.x + dx * st.s), y: Math.round(from.y + dy * st.s) }),
		scale: (f: number) => {
			const want = Math.min(Math.max(3 / k, from.s), Math.max(Math.min(0.4 / k, from.s), from.s * f));
			const s = st.s * holdBack(e.uid, want / st.s);
			// The corner across from the one held stays: the sentence's own card stands in the middle of the whole.
			const still = (W - HEAD_W) / 2 + (LOCALE_DIR[locale] === 'rtl' ? HEAD_W : 0);
			onchange(e.uid, { x: Math.round(from.x + still * (from.s - s)), sent: { ...st, s } });
		},
		drop: () => oncommit(),
		remove: () => onremove(e.uid),
		onlink: onlink ? () => onlink(e.uid) : undefined,
		link: linkState,
		onunlink: () => onunlink(e.uid)
	});

	/* ---- The lines ---- */

	let lines = $state<{ d: string; n: number; x: number; y: number }[]>([]);
	/** An element's box in the lengths of the whole, whatever moves or grows it on the screen meanwhile. */
	function boxOf(el: HTMLElement) {
		let x = 0;
		let y = 0;
		for (let at: HTMLElement | null = el; at && at !== root; at = at.offsetParent as HTMLElement | null) {
			x += at.offsetLeft;
			y += at.offsetTop;
		}
		return { x: x + el.offsetWidth / 2, top: y, bottom: y + el.offsetHeight };
	}
	function draw() {
		if (!root || !active) return void (lines = []);
		const chip = (side: string, i: number) => root!.querySelector<HTMLElement>(`[data-chip="${side}.${i}"]`);
		lines = links.flatMap((b, n) =>
			b.src.flatMap((i) =>
				b.to.flatMap((j) => {
					// Only the parts that say the same thing, not all that stand in one word with them.
					if (!sentence!.words[i].e.some((x) => active!.way.words[j].e.includes(x))) return [];
					const [p, q] = [chip('src', i), chip('to', j)];
					if (!p || !q) return [];
					const [a, z] = [boxOf(p), boxOf(q)];
					const bend = Math.max(26, (z.top - a.bottom) * 0.5);
					return [{ n, x: z.x, y: z.top, d: `M${a.x} ${a.bottom}C${a.x} ${a.bottom + bend} ${z.x} ${z.top - bend} ${z.x} ${z.top}` }];
				})
			)
		);
	}
	$effect(() => {
		// Drawn again whenever what they join may have moved.
		void [links, active?.rows, narrow, sentence];
		tick().then(draw);
	});
	$effect(() => {
		const el = root;
		const s = st.s;
		if (!el || typeof ResizeObserver === 'undefined') return;
		const seen = () => {
			if (!el.offsetWidth) return;
			onmeasure(e.uid, Math.round(el.offsetWidth * s), Math.round(el.offsetHeight * s));
			draw();
		};
		const ro = new ResizeObserver(seen);
		ro.observe(el);
		for (const c of el.children) ro.observe(c);
		return () => ro.disconnect();
	});

	/** Along the parts of one sentence with the arrow keys: Tab stops once at each sentence. */
	let stops = $state<Record<string, number>>({});
	function along(ev: KeyboardEvent, group: string, l: Lang, list: Said[]) {
		const step = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		ev.preventDefault();
		const now = list.findIndex((p) => p.i === Number((ev.currentTarget as HTMLElement).dataset.chip!.split('.')[1]));
		const next = list[(now + step * (LOCALE_DIR[l] === 'rtl' ? -1 : 1) + list.length) % list.length];
		stops[group] = next.i;
		tick().then(() => root?.querySelector<HTMLElement>(`[data-chip="${group}.${next.i}"]`)?.focus());
	}
	const stopOf = (group: string, list: Said[]) => (list.some((p) => p.i === stops[group]) ? stops[group] : list[0].i);
	/** The parts by the word they are written in, which no line breaks. */
	const inWords = (list: Said[]) => list.reduce<Said[][]>((out, p) => (p.joined && out.length ? out.at(-1)!.push(p) : out.push([p]), out), []);
	const J = '\u200d';
	const shaped = (p: Said) => (p.zb ? J : '') + p.t + (p.za ? J : '');
	const names = (at: number[], words: Way['words']) => [...at].sort((a, b) => a - b).reduce<number[][]>((out, i) => (words[i].j && out.at(-1)?.at(-1) === i - 1 ? out.at(-1)!.push(i) : out.push([i]), out), []).map((g) => partsText(words, g));
</script>

<svelte:window onpointermove={drag} onpointerup={drop} onpointercancel={drop} />

{#snippet chips(side: 'src' | 'to', l: Lang, list: Said[])}
	{@const stop = stopOf(side, list)}
	{#each inWords(list) as word, n (word[0].i)}{#if n}{' '}{/if}<span class="word">{#each word as p (p.i)}{@const at = active ? linkOf(side, p.i) : -1}<button
			type="button"
			class="chip"
			class:joined={p.joined}
			class:carries={p.carries}
			class:linked={at >= 0}
			class:lone={!!active && at < 0}
			class:hot={isHot(side, p.i)}
			style={at >= 0 ? `--h: ${hue(at)}` : undefined}
			data-chip="{side}.{p.i}"
			data-pan={narrow ? '' : undefined}
			tabindex={p.i === stop ? 0 : -1}
			aria-label={partName(side, p.i)}
			onpointerenter={(ev) => ev.pointerType === 'mouse' && (hot = { side, i: p.i })}
			onpointerleave={() => (hot = null)}
			onfocus={() => ((hot = { side, i: p.i }), (stops[side] = p.i))}
			onblur={() => (hot = null)}
			onclick={() => (hot = { side, i: p.i })}
			onkeydown={(ev) => along(ev, side, l, list)}>{shaped(p)}</button
		>{/each}</span>{/each}
{/snippet}

{#snippet rich(text: string)}{#each pieces(text) as p, i (i)}{#if p.lang}<bdi class="ex" lang={p.lang}>{p.t}</bdi>{:else}{p.t}{/if}{/each}{/snippet}
{#snippet from_(n: SentenceNote)}<span class="src">{m.sentSource}: <a href={n.source.url} target="_blank" rel="noopener noreferrer">{n.source.name}</a> <span class="lic">({n.source.license})</span></span>{/snippet}
{#snippet noteText(id: string | undefined)}
	{@const n = sentences.note(locale, id)}
	{#if n?.text}{@render rich(n.text)} {@render from_(n)}{:else}<span class="none">{m.sentNoSource}</span>{/if}
{/snippet}

{#snippet progress()}
	{@const loading = typed.due > 0 && typed.got < typed.due}
	<div class="busy">
		<p class="muted" role="status">{doing}</p>
		{#if loading}
			{@const text = fill(m.sentGetting, { a: num(locale, Math.round(typed.got / 1e6)), n: num(locale, MB(typed.due)) })}
			<p class="muted">{text}</p>
			<progress max={typed.due} value={typed.got} aria-label={text}></progress>
		{/if}
		<button type="button" class="hc-btn" onclick={stop}>{m.sentStop}</button>
	</div>
{/snippet}

{#snippet write()}
	{#if !noTranslator}
		<form class="write" onsubmit={(ev) => (ev.preventDefault(), translate(draft, typedLang))}>
			<label for="write-{e.uid}">{m.sentType}</label>
			<textarea
				id="write-{e.uid}"
				rows="2"
				maxlength={LONGEST}
				dir="auto"
				lang={typedLang}
				bind:value={draft}
				disabled={!!busy}
				onkeydown={(ev) => {
					if (ev.key !== 'Enter' || ev.isComposing) return;
					ev.preventDefault();
					translate(draft, typedLang);
				}}></textarea>
			{#if busy}{@render progress()}
			{:else}
				<div class="line">
					<label><span class="sr-only">{m.sentTypeIn}</span>
						<select value={typedLang} onchange={(ev) => (said_in = ev.currentTarget.value as Lang)}>
							{#each LOCALES as l (l)}<option value={l}>{m.langName[l]}</option>{/each}
						</select></label
					>
					<button type="submit" class="go" disabled={!draft.trim()}>{m.sentGo}</button>
				</div>
				{#if broke}<p role="alert">{m.sentBroke}</p>{/if}
				{#if toGet !== null}<p class="fine">{toGet ? fill(m.sentFirstTime, { n: num(locale, MB(toGet)) }) : m.sentOnDevice}</p>{/if}
			{/if}
		</form>
	{/if}
{/snippet}

{#snippet explain(s: Sentence, x: Side)}
	{@const o = x.way.orders[order]}
	{@const n = sentences.note(locale, o?.n)}
	<section class="part">
		<h3>{m.sentOrder}</h3>
		<p class="order-said" lang={x.l} dir={LOCALE_DIR[x.l]}>{saidText(sayOrder(s, x, order))}</p>
		{#if n?.change}
			<p>{@render rich(n.change)}</p>
			{#if n.where}<p><b>{m.sentWhere}:</b> {@render rich(n.where)}</p>{/if}
			{#if n.uses}<p><b>{m.sentUses}:</b> {@render rich(n.uses)}</p>{/if}
			{#if !n.where && !n.uses}<p class="none">{m.sentNoUse}</p>{/if}
			<p>{@render from_(n)}</p>
		{:else if x.way.by !== 'device' || order > 0}
			<p class="none">{m.sentNoOrder}</p>
		{/if}
		{#if x.way.by === 'device' && !busy}
			{#if x.way.orders.length === 1}<p class="none">{m.sentOneOrder}</p>
			{:else if x.rows.length < x.way.orders.length}<p class="none">{fill(m.sentHidden, { n: num(locale, x.way.orders.length - x.rows.length), a: m.allOrders })}</p>{/if}
		{/if}
	</section>
	{#if grammarOf(x.way).length}
		<section class="part">
			<h3>{m.sentGrammar}</h3>
			{#each grammarOf(x.way) as id (id)}<p>{@render noteText(id)}</p>{/each}
		</section>
	{/if}
	{#each ['to', 'src'] as const as side (side)}
		{@const list = alone.filter((y) => y.side === side)}
		{#if list.length}
			<section class="part">
				<h3>{fill(side === 'to' ? m.sentOnly : m.sentNotIn, { a: m.langName[x.l] })}</h3>
				{#each list as y, i (i)}
					<p class:hot={hot?.side === side && y.at.includes(hot.i)}>
						{#each names(y.at, side === 'to' ? x.way.words : s.words) as w, j (j)}<bdi class="ex lone-ex" lang={side === 'to' ? x.l : s.lang}>{w}</bdi>{' '}{/each}{@render noteText(y.note)}
					</p>
				{/each}
			</section>
		{/if}
	{/each}
	{#if x.way.by === 'device'}<p class="fine"><MarkSymbol {locale} /> {m.sentGuess}</p>{/if}
	{#if x.way.by !== 'device' || n?.change}<p class="fine"><MarkSymbol {locale} /> {m.sentShort}</p>{/if}
{/snippet}

{#snippet credit(by: Way['by'], id: number | undefined, edited: boolean)}
	{#if by === 'tatoeba'}<a href="https://tatoeba.org/sentences/show/{id}" target="_blank" rel="noopener noreferrer">{m.sentTatoeba}</a>{#if edited}<span>· {m.sentEdited}</span>{/if}
	{:else}<span class="ai"><MarkSymbol {locale} /> {by === 'device' ? m.sentByDevice : m.sentAi}</span>{/if}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="card-host sent"
	class:front
	class:narrow
	data-pick="x:{e.uid}"
	data-sent={e.uid}
	bind:this={root}
	style="width: {W}px; transform: translate({e.x}px, {e.y}px) scale({st.s})"
	onfocusin={(ev) => (ev.target as Element).matches('.hc-title') || onreach(ev.target as Element)}
	onkeydown={(ev) => {
		if (ev.key !== 'Escape' || !on) return;
		ev.preventDefault();
		ev.stopPropagation();
		on = looked = hot = null;
	}}
>
	{#if active && lines.length}
		<svg class="lines" aria-hidden="true" focusable="false">
			{#each lines as l, i (i)}
				<g class:hot={hotLink === l.n} class:dim={hotLink >= 0 && hotLink !== l.n} style="--h: {hue(l.n)}"><path d={l.d} /><circle cx={l.x} cy={l.y} r="3.2" /></g>
			{/each}
		</svg>
	{/if}

	<div class="orig" style="width: {HEAD_W}px">
		<CardShell bind:this={shell} id="sent-{e.uid}" kind="sentence" item={e.uid} label={st.t || m.addKindSentence} {locale} pinned x={0} y={0} {host} onclose={() => (on = null)}>
			{#snippet title()}
				<span class="head"
					><b>{m.addKindSentence}</b>{#if sentence}<span class="muted">· {m.langName[sentence.lang]}</span>
						{#if sentence.tatoeba}<a class="credit" href="https://tatoeba.org/sentences/show/{sentence.tatoeba}" target="_blank" rel="noopener noreferrer">{m.sentTatoeba}</a>{:else}<span class="muted">· {m.sentYours}</span>{/if}
						<button type="button" class="hc-btn swap" aria-label={m.sentChange} title={m.sentChange} onclick={rewrite}>{m.sentChangeShort}</button>{/if}</span
				>
			{/snippet}
			{#if sentence}
				{@const list = said(sentence.words, null, sentence.lang, sentence.end)}
				<p class="says big" role="group" aria-label={saidText(list)} lang={sentence.lang} dir={LOCALE_DIR[sentence.lang]}>{@render chips('src', sentence.lang, list)}</p>
				{#if busy}{@render progress()}
				{:else if broke}<p role="alert">{m.sentBroke} <button type="button" class="hc-btn" onclick={() => translate(st.t, sentence!.lang)}>{m.sentAgain}</button></p>
				{:else if lacks.length}<p class="muted">{m.sentUnfinished} <button type="button" class="hc-btn" onclick={() => translate(st.t, sentence!.lang)}>{m.sentGo}</button></p>{/if}
			{:else if sentences.list}
				{@render write()}
				<p class="muted">{noTranslator ? m.sentTypeOff : m.sentPickNote}</p>
				<ul class="picks" aria-label={m.sentPick}>
					{#each sentences.list as s (s.id)}
						<li><button type="button" aria-pressed={s.id === st.id} onclick={() => pick(s)}><span lang={s.lang} dir={LOCALE_DIR[s.lang]}>{saidText(said(s.words, null, s.lang, s.end))}</span> <span class="muted" lang={s.lang}>{AUTONYM[s.lang]}</span></button></li>
					{/each}
				</ul>
			{:else if sentences.failed}
				<p role="alert">{m.sentFailed} <button type="button" class="hc-btn" onclick={() => sentences.load(locale)}>{m.retry}</button></p>
			{:else}
				<p class="muted" role="status">{st.t || m.sentLoading}</p>
			{/if}
		</CardShell>
	</div>

	{#if sentence}
		{@const s = sentence}
		{#if !active && sides.length}<p class="hint" dir={LOCALE_DIR[locale]}>{m.sentHint}</p>{/if}
		{#each sides as x (`${s.id}.${x.l}`)}
			{@const isOn = on === x.l}
			<!-- A press on it is for touch: the keyboard shows the same by reaching what is in it. In one column the cards fill the screen, so a finger that moves on one moves the board. -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
			<article
				class="to {x.place}"
				class:on={isOn}
				style="--c: var(--l-{x.l})"
				dir={LOCALE_DIR[locale]}
				aria-label={m.langName[x.l]}
				data-no-pan={narrow ? undefined : ''}
				data-pan={narrow ? '' : undefined}
				data-to={x.l}
				in:pop={{ from: x.place === 'left' ? '100% -20%' : x.place === 'right' ? '0% -20%' : '50% -40%', duration: ms(260) }}
				onpointerenter={(ev) => rest(ev, () => show(x.l), on ? 140 : 40)}
				onpointerleave={() => clearTimeout(resting)}
				onfocusin={(ev) => byKeys(ev) && show(x.l)}
				onclick={() => show(x.l)}
			>
				<header>
					<h2><span class="dot"></span>{m.langName[x.l]}</h2>
					{#if x.ways.length > 1}
						<span class="turn" role="group" aria-label={fill(m.sentWay, { a: num(locale, x.at + 1), n: num(locale, x.ways.length) })} dir="ltr">
							{#each [-1, 1] as by (by)}
								{#if by === 1}<span class="n" aria-hidden="true">{num(locale, x.at + 1)}/{num(locale, x.ways.length)}</span>{/if}
								<button type="button" aria-label={by < 0 === (LOCALE_DIR[locale] === 'ltr') ? m.sentPrev : m.sentNext} title={by < 0 === (LOCALE_DIR[locale] === 'ltr') ? m.sentPrev : m.sentNext} onclick={() => turn(x, LOCALE_DIR[locale] === 'rtl' ? -by : by)}
									><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d={by < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg></button
								>
							{/each}
						</span>
					{/if}
				</header>
				{#key x.at}
					<ul class="rows" data-rows={x.l}>
						{#each x.rows as o, at (o)}
							{@const list = sayOrder(s, x, o)}
							{@const text = saidText(list)}
							<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
							<li
								class="row"
								class:first={at === 0}
								class:looked={isOn && order === o}
								class:held={held?.l === x.l && held.o === o}
								data-row="{x.l}.{o}"
								animate:flip={{ duration: ms(180) }}
								onpointerenter={(ev) => !held && rest(ev, () => look(x, o), on === x.l ? 140 : 60)}
								onfocusin={(ev) => byKeys(ev) && look(x, o)}
								onclick={() => look(x, o)}
							>
								{#if x.rows.length > 1}
									<button
										type="button"
										class="grab"
										aria-label={fill(m.sentMove, { a: text })}
										title={fill(m.sentMove, { a: text })}
										onpointerdown={(ev) => hold(ev, x, o)}
										onkeydown={(ev) => {
											const by = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0;
											if (!by) return;
											ev.preventDefault();
											put(x, o, at + by, '.grab');
										}}><svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false"><path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" /></svg></button
									>
								{/if}
								{#if at === 0 && isOn}
									<p class="says" role="group" aria-label={text} lang={x.l} dir={LOCALE_DIR[x.l]}>{@render chips('to', x.l, list)}</p>
								{:else}
									<!-- The same words in the same places as when they are linked, so nothing moves when they are. -->
									<p class="says" lang={x.l} dir={LOCALE_DIR[x.l]}>
										<span class="sr-only">{text}</span><span aria-hidden="true"
											>{#each inWords(list) as word, n (word[0].i)}{#if n}{' '}{/if}<span class="word">{#each word as p (p.i)}{@const b = isOn ? linkOf('to', p.i) : -1}<span class="chip" class:joined={p.joined} class:carries={p.carries} class:under={b >= 0} style={b >= 0 ? `--h: ${hue(b)}` : undefined}>{shaped(p)}</span>{/each}</span>{/each}</span
										>
									</p>
								{/if}
								{#if !x.way.orders[o].usual}<span class="rare" title={m.sentRareHelp}>{m.sentRare}</span>{/if}
								{#if at > 0}
									<button type="button" class="up" aria-label={fill(m.sentFirst, { a: text })} title={fill(m.sentFirst, { a: text })} onclick={(ev) => (ev.stopPropagation(), (still = ev.detail ? { x: ev.clientX, y: ev.clientY } : null), put(x, o, 0, '.grab'))}
										><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M12 20V8M6.500 13L12 7.500 17.500 13M5 4h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg></button
									>
								{/if}
							</li>
						{/each}
					</ul>
				{/key}
				<p class="fine">{@render credit(x.way.by, x.way.tatoeba, !!x.way.edited)}</p>
				{#if narrow && isOn}<div class="why" role="group" aria-label={fill(m.sentNotes, { a: m.langName[x.l] })}>{@render explain(s, x)}</div>{/if}
			</article>
		{/each}
		{#if active && !narrow}
			<!-- In the free corner beside it, so that no translation moves when it opens. -->
			<aside class="why by-{active.place}" dir={LOCALE_DIR[locale]} data-no-pan aria-label={fill(m.sentNotes, { a: m.langName[active.l] })}>{@render explain(s, active)}</aside>
		{/if}
	{/if}
	<p class="sr-only" role="status">{notice}</p>
</div>

<style>
	.sent {
		display: grid;
		direction: ltr;
		grid-template-columns: 290px 1fr 290px;
		column-gap: 20px;
		align-items: start;
		pointer-events: none;
	}
	.sent > :global(*) {
		pointer-events: auto;
	}
	.sent > .lines {
		pointer-events: none;
	}
	.orig {
		grid-row: 1;
		grid-column: 1 / -1;
		justify-self: center;
	}
	.lines {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: none;
		z-index: 1;
		overflow: visible;
	}
	.lines g {
		--p: color-mix(in oklab, hsl(var(--h) 75% 52%) 74%, var(--text));
	}
	.lines path {
		fill: none;
		stroke: var(--p);
		stroke-width: 2.2;
		opacity: 0.8;
	}
	.lines circle {
		fill: var(--p);
	}
	.lines .hot path {
		stroke-width: 4;
		opacity: 1;
	}
	.lines .dim {
		opacity: 0.25;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
	}
	.swap {
		margin-inline-start: auto;
		min-height: 30px;
		font-size: 0.85em;
	}
	.muted,
	.fine {
		color: var(--muted);
	}
	.fine {
		margin: 0;
		font-size: 0.8rem;
		line-height: 1.4;
	}
	.credit {
		color: var(--muted);
		font-size: 0.8rem;
	}
	.credit,
	.fine a,
	.src a {
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.hint {
		grid-row: 2;
		grid-column: 2;
		margin: 14px 0 0;
		padding: 0.35rem 0.8rem;
		justify-self: center;
		border-radius: 999px;
		background: var(--surface);
		color: var(--muted);
		font-size: 0.88rem;
		text-align: center;
	}
	/* Room for the lines between the sentence and its translations. */
	.to.left,
	.to.right {
		grid-row: 2 / 4;
		margin-top: 40px;
	}
	.to.left {
		grid-column: 1;
	}
	.to.right {
		grid-column: 3;
	}
	.to.bottom {
		grid-row: 4;
		grid-column: 2;
		margin-top: 16px;
	}
	.why.by-left,
	.why.by-bottom {
		grid-row: 4;
		grid-column: 1;
	}
	.why.by-right {
		grid-row: 4;
		grid-column: 3;
	}
	.to,
	aside.why {
		position: relative;
		box-sizing: border-box;
		color: var(--text);
		user-select: text;
		-webkit-user-select: text;
	}
	.to {
		padding: 0.55rem 0.7rem 0.6rem;
	}
	/* Its ground lies under the lines, and what it says over them. */
	.to::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 0;
		border: 1.5px solid color-mix(in srgb, var(--c) 45%, var(--border));
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 18px var(--shadow);
	}
	.to.on::before {
		border-color: var(--c);
		box-shadow:
			0 0 0 1px var(--c),
			0 6px 18px var(--shadow);
	}
	.to > :global(*) {
		position: relative;
		z-index: 2;
	}
	.to header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		min-height: 32px;
		margin-block-end: 0.3rem;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0;
		font-size: 0.98rem;
	}
	/* The lines run on under the name and the arrows, which keep a thin edge of the card's ground. */
	h2,
	.n {
		text-shadow:
			0 0 3px var(--surface),
			0 0 3px var(--surface),
			0 0 4px var(--surface);
	}
	.dot {
		width: 0.65rem;
		height: 0.65rem;
		border-radius: 50%;
		background: var(--c);
	}
	.turn {
		display: inline-flex;
		align-items: center;
	}
	.turn button svg {
		filter: drop-shadow(0 0 2px var(--surface)) drop-shadow(0 0 2px var(--surface));
	}
	.turn button,
	.grab,
	.up {
		display: grid;
		place-items: center;
		flex: none;
		padding: 0;
		border: 0;
		border-radius: calc(var(--radius) * 0.6);
		background: none;
		color: var(--muted);
		cursor: pointer;
	}
	.turn button {
		width: 32px;
		height: 32px;
	}
	.turn button:hover,
	.up:hover,
	.grab:hover {
		background: var(--chip-bg);
		color: var(--text);
	}
	.n {
		min-width: 2.2em;
		text-align: center;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
	}
	.rows {
		position: relative;
		margin: 0 0 0.45rem;
		padding: 0;
		list-style: none;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.15rem 0.1rem;
		border-radius: calc(var(--radius) * 0.7);
	}
	.row + .row {
		border-block-start: 1px solid var(--hairline);
	}
	.row.looked:not(.first) {
		background: var(--surface-2);
	}
	.row.held {
		background: var(--chip-bg);
		z-index: 3;
	}
	.grab {
		width: 24px;
		height: 32px;
		cursor: grab;
		touch-action: none;
	}
	.held .grab {
		cursor: grabbing;
	}
	.up {
		width: 30px;
		height: 32px;
	}
	.says {
		flex: 1;
		min-width: 0;
		margin: 0;
		font-size: 1rem;
		line-height: 1.95;
	}
	.first .says {
		font-size: 1.16rem;
		font-weight: 600;
	}
	.says.big {
		position: relative;
		z-index: 2;
		font-size: 1.45rem;
		font-weight: 600;
		text-align: center;
	}
	.chip {
		display: inline-block;
		margin: 0;
		padding: 0 0.16em;
		border: 0;
		border-bottom: 2px solid transparent;
		border-radius: 0.28em;
		background: none;
		color: inherit;
		font: inherit;
		line-height: 1.5;
		cursor: default;
		--p: color-mix(in oklab, hsl(var(--h, 0) 75% 52%) 74%, var(--text));
	}
	.word {
		white-space: nowrap;
	}
	/* Parts of one word stand against each other. */
	.chip.joined {
		padding-inline-start: 0;
		border-start-start-radius: 0;
		border-end-start-radius: 0;
	}
	.chip.carries {
		padding-inline-end: 0;
		border-start-end-radius: 0;
		border-end-end-radius: 0;
	}
	.chip.linked {
		border-bottom-color: var(--p);
		background: color-mix(in srgb, var(--p) 20%, var(--surface));
	}
	.chip.under {
		border-bottom-color: var(--p);
	}
	.chip.lone {
		border-bottom: 2px dashed var(--muted);
	}
	.chip.hot {
		background: color-mix(in srgb, var(--p) 42%, var(--surface));
	}
	.chip.lone.hot {
		background: var(--chip-bg);
	}
	.rare {
		flex: none;
		padding: 0 0.45rem;
		border: 1px dashed var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--muted);
		font-size: 0.74rem;
	}
	aside.why {
		z-index: 2;
		margin-top: 16px;
		padding: 0.6rem 0.8rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 18px var(--shadow);
	}
	.to > .why {
		margin-top: 0.6rem;
		padding-top: 0.6rem;
		border-block-start: 1px solid var(--hairline);
		background: var(--surface);
	}
	.why p {
		margin: 0 0 0.45rem;
		font-size: 0.92rem;
		line-height: 1.5;
	}
	.why .fine {
		margin: 0;
		font-size: 0.78rem;
	}
	.why p.hot {
		border-radius: 0.3em;
		background: var(--chip-bg);
	}
	.part + .part {
		padding-block-start: 0.45rem;
		border-block-start: 1px solid var(--hairline);
	}
	h3 {
		margin: 0 0 0.2rem;
		color: var(--muted);
		font-size: 0.8rem;
	}
	.order-said {
		font-weight: 600;
	}
	.ex {
		font-weight: 600;
	}
	.lone-ex {
		border-bottom: 2px dashed var(--muted);
	}
	.src {
		color: var(--muted);
		font-size: 0.82em;
	}
	.none {
		color: var(--muted);
		font-style: italic;
	}
	.write {
		display: grid;
		gap: 0.45rem;
		margin-block-end: 0.8rem;
		padding-block-end: 0.8rem;
		border-block-end: 1px solid var(--hairline);
	}
	.write > label {
		font-weight: 600;
	}
	.write textarea,
	.write select {
		border: 1px solid var(--border);
		border-radius: calc(var(--radius) * 0.8);
		background: var(--surface);
		color: var(--text);
		font: inherit;
	}
	.write textarea {
		width: 100%;
		box-sizing: border-box;
		padding: 0.45rem 0.7rem;
		resize: vertical;
	}
	.write select {
		min-height: 40px;
		padding: 0 0.5rem;
	}
	.write .line {
		display: flex;
		gap: 0.5rem;
	}
	.write .go {
		flex: 1;
		min-height: 40px;
		border: 0;
		border-radius: calc(var(--radius) * 0.8);
		background: var(--accent);
		color: var(--on-accent);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
	.write .go:disabled {
		opacity: 0.55;
		cursor: default;
	}
	.write textarea:focus-visible,
	.write select:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 1px;
	}
	.write p,
	.busy p {
		margin: 0;
	}
	.busy {
		display: grid;
		justify-items: center;
		gap: 0.3rem;
		margin-block-start: 0.5rem;
	}
	.busy progress {
		width: 100%;
		accent-color: var(--accent);
	}
	.picks {
		margin: 0.7rem 0 0;
		display: grid;
		gap: 0.35rem;
		padding: 0;
		list-style: none;
	}
	.picks button {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.8rem;
		width: 100%;
		min-height: 40px;
		padding: 0.35rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: calc(var(--radius) * 0.8);
		background: none;
		color: var(--text);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.picks button:hover,
	.picks button[aria-pressed='true'] {
		background: var(--chip-bg);
	}
	button:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 1px;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	/* One under the other; the one with the links comes up to the sentence. */
	.narrow {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 14px;
	}
	.narrow > * {
		order: 3;
	}
	.narrow > .orig {
		order: 0;
	}
	.narrow > .hint {
		order: 1;
		margin: 0;
		border-radius: var(--radius);
	}
	.narrow > .to {
		margin: 0;
	}
	.narrow > .to.on {
		order: 2;
		margin-top: 18px;
	}
	.narrow .turn button,
	.narrow .grab,
	.narrow .up {
		min-width: 40px;
		height: 40px;
	}
	.narrow .grab {
		min-width: 30px;
	}
</style>
