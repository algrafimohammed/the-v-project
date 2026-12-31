<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { boundsOf, firstView, HEAD, rows, type Disc, type Head, type Laid, type Link } from '#lib/circle-canvas.ts';
	import { CONTACT_EMAIL } from '#lib/contact.ts';
	import { LOCALE_DIR, num, t, type Locale } from '#lib/i18n.ts';
	import { aboutSections, linkCount } from '#lib/i18n-about.ts';
	import { CIRCLE_CANVAS } from '#lib/i18n-circle-canvas.ts';
	import { CONTRIBUTE } from '#lib/i18n-contribute.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import { NAME_AR, NAME_LATIN } from '#lib/name.ts';
	import { fourWords } from '#lib/pics.ts';
	import type { Manifest } from '#lib/types.ts';
	import CircleCanvas, { type CanvasItem } from './CircleCanvas.svelte';
	import CanvasIcon, { type IconName } from './CanvasIcon.svelte';
	import type { Snippet } from 'svelte';

	/**
	 * What the app is, on a canvas: four words that share a meaning, how many it holds, the way a meaning takes to
	 * the screen, and a circle for each thing there is to read or open. A tab of the settings, and a page of its own.
	 */
	let { locale, manifest, top = 64, onleave, chrome }: { locale: Locale; /** The numbers show once it is read. */ manifest: Manifest | null; top?: number; /** A link of it was followed: the window it is in closes. */ onleave?: () => void; chrome?: Snippet } = $props();
	const base = siteBase();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const w = $derived(CIRCLE_CANVAS[locale]);
	const rtl = $derived(LOCALE_DIR[locale] === 'rtl');
	const counts = $derived(manifest?.counts);
	const shownCounts = $derived<Record<string, number>>(counts ? { entries: counts.entries, concepts: counts.shared_concepts, links: linkCount(counts) } : {});
	const sections = $derived(aboutSections(locale, counts));
	const section = $derived(Object.fromEntries(sections.map((s) => [s.id, s])));
	let canvas: CircleCanvas | undefined = $state();
	export const escape = () => canvas?.escape() ?? false;

	const FLOW = ['flow0', 'flow1', 'flow2'];
	const COUNTS = ['entries', 'concepts', 'links'] as const;
	const TOPICS = ['contribute', 'words', 'etymology', 'credits', 'sources', 'accessibility', 'contact'];
	const icon: Record<string, IconName> = { flow0: 'book', flow1: 'check', flow2: 'screen', contribute: 'pen', words: 'list', etymology: 'tree', credits: 'people', sources: 'scale', accessibility: 'person', contact: 'mail' };
	const href = (k: string) => `${base}/${locale}/${k}/`;
	const items = $derived<Record<string, CanvasItem>>({
		four: { name: section.what.title, c: 'var(--both)', act: 'note', note: 'what' },
		goal: { name: m.aboutTitle, c: 'var(--both)', act: 'note' },
		entries: { name: `${num(locale, shownCounts.entries ?? 0)} ${w.words}`, c: 'var(--l-ar)', act: 'note', note: 'what' },
		concepts: { name: `${num(locale, shownCounts.concepts ?? 0)} ${w.meanings}`, c: 'var(--both)', act: 'note', note: 'what' },
		links: { name: `${num(locale, shownCounts.links ?? 0)} ${w.links}`, c: 'var(--l-en)', act: 'note', note: 'what' },
		...Object.fromEntries(FLOW.map((k, i): [string, CanvasItem] => [k, { name: x.flow[i][0], c: ['var(--ety-root)', 'var(--both)', 'var(--accent)'][i], act: 'note' }])),
		contribute: { name: x.contribute, c: 'var(--a)', act: 'link', href: href('contribute') },
		words: { name: x.allWords, c: 'var(--a)', act: 'link', href: href('words') },
		etymology: { name: m.explainTitle, c: 'var(--a)', act: 'link', href: href('etymology') },
		credits: { name: m.creditsLink, c: 'var(--a)', act: 'link', href: href('credits') },
		sources: { name: section.sources.title, c: 'var(--b)', act: 'note' },
		accessibility: { name: section.accessibility.title, c: 'var(--b)', act: 'note' },
		contact: { name: m.contactTitle, c: 'var(--b)', act: 'note' }
	});
	const body = $derived<Record<string, string[]>>({
		what: section.what.body,
		flow0: [x.flow[0][1], section.review.body[0]],
		flow1: [x.flow[1][1], ...section.review.body.slice(1)],
		flow2: [x.flow[2][1]],
		sources: [...section.sources.body, m.licenseSmall],
		accessibility: section.accessibility.body,
		contact: [m.contactText]
	});

	/** The picture and what it says on top, the way of a meaning under it, then the topics; on a phone one below the other. */
	function layout(W: number, H: number, hs: Record<string, number>): Laid {
		const o = rtl ? -1 : 1;
		const discs: Disc[] = [];
		const heads: Head[] = [];
		const links: Link[] = [{ from: 'four', to: 'goal', kind: 'tie' }];
		const nums = counts ? [...COUNTS] : [];
		const wide = W > 760;
		const goalH = hs.goal ?? 130;
		const head = (key: string, text: string, px: number, y: number) => heads.push({ key, text, x: px, y: y + HEAD / 2, w: [...text].length * 11 + 16, h: HEAD });
		const row = (keys: string[], r: number, gap: number, y: number, cx = 0) => keys.forEach((key, i) => discs.push({ key, x: cx + o * (i - (keys.length - 1) / 2) * (2 * r + gap), y: y + r, r }));
		let goal;
		let y = 0;
		if (wide) {
			const R = Math.max(104, Math.min(150, H * 0.2));
			const gw = Math.min(360, W * 0.3);
			const [ra, rb, rc] = [R * 0.62, R * 0.5, R * 0.62];
			const right = nums.length ? ra * 2 + rb * 2 + rc * 2 + 24 : 0;
			const total = R * 2 + 44 + gw + (right ? 56 + right : 0);
			let at = -total / 2;
			discs.push({ key: 'four', x: o * (at + R), y: R, r: R });
			at += R * 2 + 44;
			goal = { key: 'goal', x: o * (at + gw / 2), y: Math.max(R, goalH / 2), w: gw, h: goalH };
			at += gw + 56;
			if (nums.length) {
				discs.push({ key: 'entries', x: o * (at + ra), y: R + 14, r: ra }, { key: 'concepts', x: o * (at + ra * 2 + 12 + rb), y: R - 26, r: rb }, { key: 'links', x: o * (at + ra * 2 + rb * 2 + 24 + rc), y: R + 14, r: rc });
			}
			y = Math.max(R * 2, goalH) + 22;
			// Both rows of circles share what is left, side by side where there is width for that.
			const left = H - y;
			const both = W > 1180;
			if (both) {
				const got = rows([{ key: 'more', items: TOPICS }], W * 0.52, left - 40, { least: 100, most: 132, order: o });
				const r = Math.min(88, (left - 60) / 2, W * 0.062);
				const fw = r * 6 + 100;
				const cx = -o * (W / 2 - fw / 2);
				const mx = o * (W / 2 - (W * 0.52) / 2);
				const deep = Math.max(got.height, r * 2);
				head('h:flow', x.from, cx, y);
				head('h:more', w.more, mx, y);
				row(FLOW, r, 50, y + HEAD + 8 + (deep - r * 2) / 2, cx);
				for (const d of got.discs) discs.push({ ...d, x: d.x + mx, y: d.y + y + HEAD + 8 });
			} else {
				head('h:flow', x.from, 0, y);
				row(FLOW, 74, 56, y + HEAD + 8);
				y += HEAD + 8 + 148 + 18;
				head('h:more', w.more, 0, y);
				for (const d of rows([{ key: 'more', items: TOPICS }], W, Math.max(120, H - y - HEAD), { least: 100, most: 124, order: o }).discs) discs.push({ ...d, y: d.y + y + HEAD + 8 });
			}
		} else {
			const R = Math.min(130, W * 0.36);
			discs.push({ key: 'four', x: 0, y: R, r: R });
			y = R * 2 + 26;
			goal = { key: 'goal', x: 0, y: y + goalH / 2, w: Math.min(W, 420), h: goalH };
			y += goalH + 20;
			const r = Math.min(66, (W - 28) / 6);
			if (nums.length) {
				row(nums, r, 14, y);
				y += r * 2 + 22;
			}
			head('h:flow', x.from, 0, y);
			const fr = Math.min(64, (W - 72) / 6);
			row(FLOW, fr, 36, y + HEAD + 8);
			y += HEAD + 8 + fr * 2 + 22;
			head('h:more', w.more, 0, y);
			for (const d of rows([{ key: 'more', items: TOPICS }], W, 1, { least: 104, most: 130, order: o }).discs) discs.push({ ...d, y: d.y + y + HEAD + 8 });
		}
		links.push({ from: 'flow0', to: 'flow1', kind: 'arrow' }, { from: 'flow1', to: 'flow2', kind: 'arrow' });
		return { discs, heads, sheets: [goal], links, bounds: firstView(boundsOf([...discs, ...heads, goal]), W, H) };
	}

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
</script>

{#snippet circle(key: string, D: number, _open: boolean)}
	{#if key === 'four'}<span class="four">{@html fourWords(x.shared)}</span>
	{:else if key in shownCounts}
		{@const n = num(locale, shownCounts[key])}
		<b style="font-size: {Math.min(D * 0.23, (D * 1.35) / [...n].length)}px">{n}</b><span style="font-size: {Math.max(11, D * 0.105)}px; width: {D * 0.78}px">{w[({ entries: 'words', concepts: 'meanings', links: 'links' } as const)[key as 'entries']]}</span>
	{:else}
		{@const name = items[key].name}
		{#if D >= 84}<span class="ic" style="color: {items[key].c}"><CanvasIcon name={icon[key]} size={D * 0.25} /></span>{/if}
		<b class="t" style="font-size: {Math.max(10.5, Math.min(18, D * ([...name].length > 26 ? 0.098 : 0.122)))}px; width: {D * 0.8}px">{name}</b>
	{/if}
{/snippet}

{#snippet sheet(_key: string)}
	<p class="goal">{section.what.body[0]}</p>
{/snippet}

{#snippet note(key: string)}
	{#each body[key] as p, i (i)}<p>{p}</p>{/each}
	{#if key === 'sources'}<p><a class="btn" href={href('credits')} onclick={onleave}>{m.creditsLink}</a></p>
		<p class="muted">© 2026 {rtl ? NAME_AR : NAME_LATIN}{#if manifest} · {m.dataVersion}: <code dir="ltr">{manifest.data_version}</code>{/if}</p>
	{:else if key === 'contact'}
		<p class="mail"><a href="mailto:{CONTACT_EMAIL}" dir="ltr">{CONTACT_EMAIL}</a><button type="button" class="btn" onclick={copy}><span role="status">{copied ? x.copied : x.copyEmail}</span></button></p>
	{/if}
{/snippet}

{#snippet plain()}
	{#each sections as s (s.id)}<h2>{s.title}</h2>{#each s.body as p, i (i)}<p>{p}</p>{/each}{/each}
	<ul>
		<li><a href={href('contribute')}>{x.contribute}</a>: {CONTRIBUTE[locale].linkText}</li>
		<li><a href={href('words')}>{x.allWords}</a></li>
		<li><a href={href('etymology')}>{m.explainTitle}</a></li>
		<li><a href={href('credits')}>{m.creditsLink}</a></li>
	</ul>
	<h2>{m.contactTitle}</h2>
	<p>{m.contactText} <a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a></p>
{/snippet}

<CircleCanvas bind:this={canvas} {locale} label={m.aboutTitle} fitKey={counts ? 'n' : ''} {layout} {items} {circle} {sheet} {note} {plain} {chrome} {top} {onleave} />

<style>
	.four {
		width: 92%;
	}
	.four :global(svg) {
		display: block;
		width: 100%;
	}
	.ic {
		line-height: 0;
		margin-block-end: 0.2em;
	}
	.t {
		font-weight: 650;
		line-height: 1.2;
	}
	.goal {
		font-size: 15.5px;
	}
	.mail {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	.muted {
		color: var(--muted);
		font-size: 0.86rem;
	}
</style>
