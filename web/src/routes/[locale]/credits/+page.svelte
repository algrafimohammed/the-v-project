<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { boundsOf, firstView, rows, type Laid } from '#lib/circle-canvas.ts';
	import { t, type Locale } from '#lib/i18n.ts';
	import { CIRCLE_CANVAS } from '#lib/i18n-circle-canvas.ts';
	import { NAME_AR, NAME_LATIN } from '#lib/name.ts';
	import type { Part, Row } from '#lib/server/credits.ts';
	import CanvasIcon from '#lib/components/CanvasIcon.svelte';
	import CanvasTitle from '#lib/components/CanvasTitle.svelte';
	import CircleCanvas, { type CanvasItem } from '#lib/components/CircleCanvas.svelte';

	/** Every source, font and program the app is built on, each a circle whose note says all of it; a license's whole text is in a big note. */
	const base = siteBase();
	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
	const w = $derived(CIRCLE_CANVAS[locale]);
	const c = $derived(pd.credits);
	const BYSA = 'https://creativecommons.org/licenses/by-sa/4.0/';

	const text = (ps: Part[]) => ps.map((p) => p.t).join('');
	/** Only what a source is called: its authors, versions and dates are in its note. */
	const nameOf = (ps: Part[]) => {
		const whole = text(ps);
		const short = whole.split(/ \(|, (?=through|the |from|dump|Princeton|World|\d)| v?\d+\.\d|, SIL| © /)[0].trim();
		return short.includes('Pianigiani') ? 'Pianigiani, 1907' : short.replace(/ mapped.*| lexemes.*| \d{4} edition.*/, '');
	};
	const items = $derived<Record<string, CanvasItem>>({
		intro: { name: m.creditsTitle, c: 'var(--both)', act: 'note' },
		...Object.fromEntries(c.data.map((r, i): [string, CanvasItem] => [`data${i}`, { name: nameOf(r[0]), c: 'var(--a)', act: 'note' }])),
		...Object.fromEntries(c.planned.map((r, i): [string, CanvasItem] => [`planned${i}`, { name: nameOf(r[0]), c: 'var(--a)', act: 'note', on: false, dashed: true }])),
		...Object.fromEntries(c.fonts.map((f, i): [string, CanvasItem] => [`font${i}`, { name: nameOf(f), c: 'var(--l-it)', act: 'note' }])),
		software: { name: m.creditsSoftware, c: 'var(--l-fa)', act: 'note' },
		...Object.fromEntries(pd.licenses.map((l, i): [string, CanvasItem] => [`license${i}`, { name: l.license, c: 'var(--ety-root)', act: 'note', big: true }])),
		ours: { name: 'CC BY-SA 4.0', c: 'var(--both)', act: 'note' }
	});
	const groups = $derived([
		{ key: 'data', name: m.creditsData, items: c.data.map((_, i) => `data${i}`) },
		{ key: 'texts', name: m.creditsTexts, items: pd.licenses.map((_, i) => `license${i}`) },
		{ key: 'ours', name: m.tabLicensing, items: ['ours'] },
		{ key: 'fonts', name: m.creditsFonts, items: c.fonts.map((_, i) => `font${i}`) },
		{ key: 'software', name: m.creditsSoftware, items: ['software'] },
		{ key: 'planned', name: m.creditsPlanned, items: c.planned.map((_, i) => `planned${i}`) }
	]);
	function layout(W: number, H: number, hs: Record<string, number>): Laid {
		const h = hs.intro ?? 90;
		const intro = { key: 'intro', x: 0, y: h / 2, w: Math.min(W, 760), h };
		const down = <T extends { y: number }>(list: T[]) => list.map((d) => ({ ...d, y: d.y + h + 26 }));
		const got = rows(groups, W, H - h - 26, { least: 100, most: 150, order: locale === 'ar' || locale === 'fa' ? -1 : 1 });
		const [discs, heads] = [down(got.discs), down(got.heads)];
		return { discs, heads, sheets: [intro], links: [], bounds: firstView(boundsOf([...discs, ...heads, intro]), W, H) };
	}
	const at = (key: string, kind: string) => (key.startsWith(kind) ? +key.slice(kind.length) : -1);
</script>

<svelte:head>
	<title>{m.creditsTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.creditsIntro} />
</svelte:head>

{#snippet cell(ps: Part[])}{#each ps as p, i (i)}{#if p.href}<a href={p.href} rel="noopener">{p.t}</a>{:else if p.code}<code>{p.t}</code>{:else}{p.t}{/if}{/each}{/snippet}

{#snippet source(r: Row)}
	<div dir="ltr" lang="en">
		<p>{@render cell(r[0])}</p>
		{#if r[1]?.length}<p><b>{w.usedFor}:</b> {@render cell(r[1])}</p>{/if}
		{#if r[2]?.length}<p><b>{w.license}:</b> {@render cell(r[2])}</p>{/if}
	</div>
{/snippet}

{#snippet license(l: (typeof pd.licenses)[number])}
	<div dir="ltr" lang="en" class="long">
		<ul>
			{#each l.covers as x (x.name)}<li><strong>{x.name}</strong>: {x.notice}</li>{/each}
		</ul>
		<pre>{l.text}</pre>
	</div>
{/snippet}

{#snippet ours()}
	<p>{m.creditsDataLicense} <a href={BYSA} rel="noopener">CC BY-SA 4.0</a></p>
	<p class="muted">© 2026 {locale === 'ar' || locale === 'fa' ? NAME_AR : NAME_LATIN}</p>
{/snippet}

{#snippet circle(key: string, D: number, _open: boolean)}
	{@const name = items[key].name}
	{@const longest = Math.max(...name.split(/[\s-]/).map((x) => [...x].length))}
	{#if D >= 88}<span style="color: {items[key].c}; line-height: 0; margin-bottom: 0.25em"><CanvasIcon name={key.startsWith('data') ? 'book' : key.startsWith('font') ? 'letters' : key === 'software' ? 'code' : key.startsWith('planned') ? 'later' : key === 'ours' ? 'scale' : 'text'} size={D * 0.2} /></span>{/if}
	<b dir="auto" style="font-size: {Math.max(9, Math.min(17, D * 0.115, (D * 1.38) / longest, D * (name.length > 24 ? 0.1 : 1)))}px; width: {D * 0.84}px; line-height: 1.18">{name}</b>
{/snippet}

{#snippet sheet(_key: string)}<p>{m.creditsIntro}</p>{/snippet}

{#snippet note(key: string)}
	{#if at(key, 'data') >= 0}{@render source(c.data[at(key, 'data')])}
	{:else if at(key, 'planned') >= 0}{@render source(c.planned[at(key, 'planned')])}
	{:else if at(key, 'font') >= 0}<p dir="ltr" lang="en">{@render cell(c.fonts[at(key, 'font')])}</p>
	{:else if at(key, 'license') >= 0}<p class="muted">{m.creditsTextsIntro}</p>{@render license(pd.licenses[at(key, 'license')])}
	{:else if key === 'software'}<p dir="ltr" lang="en">{@render cell(c.software)}</p>
	{:else}{@render ours()}{/if}
{/snippet}

{#snippet plain()}
	<p>{m.creditsIntro}</p>
	<h2>{m.creditsData}</h2>
	{#each c.data as r, i (i)}{@render source(r)}{/each}
	<h2>{m.creditsPlanned}</h2>
	{#each c.planned as r, i (i)}{@render source(r)}{/each}
	<h2>{m.creditsFonts}</h2>
	{#each c.fonts as f, i (i)}<p>{@render cell(f)}</p>{/each}
	<h2>{m.creditsSoftware}</h2>
	<p>{@render cell(c.software)}</p>
	<h2>{m.creditsTexts}</h2>
	<p>{m.creditsTextsIntro}</p>
	{#each pd.licenses as l (l.license)}<h3>{l.license}</h3>{@render license(l)}{/each}
	{@render ours()}
{/snippet}

{#key locale}
	<CircleCanvas {locale} label={m.creditsTitle} {layout} {items} {circle} {sheet} {note} {plain}>
		{#snippet chrome()}<CanvasTitle {locale} title={m.creditsTitle} back={w.backAbout} href="{base}/{locale}/about/" />{/snippet}
	</CircleCanvas>
{/key}

<style>
	.long ul {
		margin: 0 0 0.8rem;
		padding-inline-start: 1.1rem;
		font-size: 0.9rem;
		overflow-wrap: anywhere;
	}
	pre {
		margin: 0;
		font-size: 0.82rem;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.muted {
		color: var(--muted);
	}
</style>
