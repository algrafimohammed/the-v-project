<script lang="ts">
	import { onMount } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { boundsOf, firstView, type Disc, type Laid, type Link } from '#lib/circle-canvas.ts';
	import { t, type Locale } from '#lib/i18n.ts';
	import { CIRCLE_CANVAS } from '#lib/i18n-circle-canvas.ts';
	import { STEP_KINDS, type StepKind } from '#lib/etymology.ts';
	import CanvasTitle from '#lib/components/CanvasTitle.svelte';
	import CircleCanvas, { type CanvasItem } from '#lib/components/CircleCanvas.svelte';

	/**
	 * What each label on an etymology tree's arrows means: the page every label opens. Each is shown as it is on a
	 * tree, on the arrow from an older form to the word that came from it; its words are in a note.
	 */
	const base = siteBase();
	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
	const w = $derived(CIRCLE_CANVAS[locale]);
	const rtl = $derived(locale === 'ar' || locale === 'fa');

	type Word = [word: string, lang: string];
	/** The words of the examples in the notes: what was there before, and what came of it. */
	const CALQUE: Record<Locale, Word> = { en: ['gratte-ciel', 'fr'], ar: ['ناطحة سحاب', 'ar'], it: ['grattacielo', 'it'], fa: ['آسمان‌خراش', 'fa'] };
	const WORDS = $derived<Record<string, [Word[], Word[]]>>({
		inh: [[['myʿk', 'pal']], [['میوه', 'fa']]],
		bor: [[['كِتَاب', 'ar']], [['کتاب', 'fa']]],
		lbor: [[['dentālis', 'la']], [['dental', 'en']]],
		calque: [[['skyscraper', 'en']], [CALQUE[locale]]],
		formed: [[['شَجَر', 'ar'], ['ـَة', 'ar']], [['شَجَرَة', 'ar']]],
		short: [[['breakfast', 'en'], ['lunch', 'en']], [['brunch', 'en']]],
		der: [[['خَلَفَ', 'ar']], [['خَلِيفَة', 'ar']]],
		root: [[['ك ت ب', 'ar']], [['كِتَاب', 'ar'], ['كَاتِب', 'ar']]],
		infl: [[['isle', 'en']], [['island', 'en']]],
		form: [[['رَئِيس', 'ar']], [['رَئِيسَة', 'ar']]],
		uncertain: [[['?', '']], [['•', '']]],
		oldest: [[['•', '']], []],
		folded: [[['+3', '']], [['•', '']]]
	});
	const KEYS = [...STEP_KINDS, 'uncertain', 'folded', 'oldest'];
	const label = (k: string) => (k === 'uncertain' ? m.etyUncertain : k === 'oldest' ? m.etyRoot : k === 'folded' ? w.folded : m.kinds[k as StepKind].label);
	const items = $derived<Record<string, CanvasItem>>({
		how: { name: m.explainTitle, c: 'var(--both)', act: 'note' },
		...Object.fromEntries(
			KEYS.flatMap((k): [string, CanvasItem][] => [
				[k, { name: label(k), c: 'var(--both)', act: 'note' }],
				...WORDS[k][0].map(([x], i): [string, CanvasItem] => [`${k}:a${i}`, { name: `${/[?•+]/.test(x) ? '' : `${x}, `}${label(k)}`, c: k === 'oldest' ? 'var(--ety-root)' : 'var(--a)', act: 'note', note: k, dashed: k === 'uncertain' || k === 'folded', on: k !== 'folded' }]),
				...WORDS[k][1].map(([x], i): [string, CanvasItem] => [`${k}:b${i}`, { name: `${/[?•+]/.test(x) ? '' : `${x}, `}${label(k)}`, c: 'var(--b)', act: 'note', note: k }])
			])
		)
	});
	/** Every label in a cell of its own: what was there before, the arrow with its label, and what came of it. */
	function layout(W: number, H: number, hs: Record<string, number>): Laid {
		const o = rtl ? -1 : 1;
		const cols = W > 1080 ? 3 : W > 660 ? 2 : 1;
		const n = Math.ceil(KEYS.length / cols);
		const sheetH = hs.how ?? 90;
		const sheetW = Math.min(W, 640);
		const tall = Math.max(104, Math.min(136, (H - sheetH - 20) / n));
		const r = Math.min(52, tall / 2 - 7);
		const cw = Math.min(420, W / cols - (cols > 1 ? 28 : 0));
		const discs: Disc[] = [];
		const links: Link[] = [];
		const top = sheetH + 20;
		KEYS.forEach((k, i) => {
			const line = Math.floor(i / cols);
			const inLine = Math.min(cols, KEYS.length - line * cols);
			const cx = o * ((i % cols) - (inLine - 1) / 2) * (cw + 28);
			const cy = top + line * tall + tall / 2;
			const side = (list: Word[], s: number, id: string) =>
				list.forEach((_, j) => {
					// Two that go together stand one above the other, in the room of one.
					const small = list.length > 1 ? Math.min(r * 0.74, tall / 4 + 6) : r;
					const lean = list.length > 1 ? (j ? 1 : -1) : 0;
					discs.push({ key: `${k}:${id}${j}`, x: cx + o * s * (cw / 2 - r) + lean * small * 0.78, y: cy + lean * small * 0.78, r: small });
				});
			if (!WORDS[k][1].length) discs.push({ key: `${k}:a0`, x: cx, y: cy, r });
			else {
				side(WORDS[k][0], -1, 'a');
				side(WORDS[k][1], 1, 'b');
				// From the nearer of two, so that the words on the arrow have the room between.
				links.push({ from: `${k}:a${WORDS[k][0].length - 1}`, to: `${k}:b0`, kind: 'arrow', label: label(k), open: k, unsure: k === 'uncertain' || k === 'folded', c: 'var(--muted)' });
			}
		});
		const how = { key: 'how', x: 0, y: sheetH / 2, w: sheetW, h: sheetH };
		return { discs, heads: [], sheets: [how], links, bounds: firstView(boundsOf([...discs, how]), W, H) };
	}
	let canvas: CircleCanvas | undefined = $state();
	/** The label that brought the reader here opens at once. */
	const fromHash = () => {
		const k = location.hash.slice(1);
		if (KEYS.includes(k)) canvas?.go(`${k}:a0`);
	};
	onMount(fromHash);
</script>

<svelte:window onhashchange={fromHash} />
<svelte:head>
	<title>{m.explainTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.explainIntro} />
</svelte:head>

{#snippet circle(key: string, D: number, _open: boolean)}
	{@const [k, at] = key.split(':')}
	{@const [word, lang] = WORDS[k][at[0] === 'a' ? 0 : 1][+at[1]]}
	{#if word === '•'}<span class="dot" style="width: {D * 0.2}px; height: {D * 0.2}px"></span>{#if k === 'oldest'}<b style="font-size: {Math.max(10.5, D * 0.12)}px; width: {D * 0.8}px; margin-top: 0.4em">{label(k)}</b>{/if}
	{:else}<b dir="auto" lang={lang || undefined} style="font-size: {Math.max(11, Math.min(D * 0.26, (D * 1.5) / [...word.replace(/[\u064b-\u0652]/g, '')].length))}px">{word}</b>{/if}
{/snippet}

{#snippet sheet(_key: string)}<p>{m.explainIntro}</p>{/snippet}

{#snippet note(key: string)}
	{#if key === 'uncertain'}<p>{m.explainUncertain}</p>
	{:else if key === 'oldest'}<p>{m.explainRoot}</p><p class="muted">{m.explainSource}</p>
	{:else if key === 'folded'}<p>{m.explainFolded}</p>
	{:else}<p>{m.kinds[key as StepKind].about}</p><p class="muted"><span dir="auto">{m.kinds[key as StepKind].example}</span></p>{/if}
{/snippet}

{#snippet plain()}
	<p>{m.explainIntro}</p>
	{#each KEYS as k (k)}<h2 id={k}>{label(k)}</h2>{@render note(k)}{/each}
{/snippet}

{#key locale}
	<CircleCanvas bind:this={canvas} {locale} label={m.explainTitle} {layout} {items} {circle} {sheet} {note} {plain}>
		{#snippet chrome()}<CanvasTitle {locale} title={m.explainTitle} back={w.backAbout} href="{base}/{locale}/about/" />{/snippet}
	</CircleCanvas>
{/key}

<style>
	b {
		line-height: 1.25;
	}
	.dot {
		border-radius: 50%;
		background: currentColor;
	}
	.muted {
		color: var(--muted);
	}
</style>
