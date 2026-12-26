<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { t, type Locale } from '#lib/i18n.ts';
	import { NAME_AR, NAME_LATIN } from '#lib/name.ts';
	import type { Part } from '#lib/server/credits.ts';

	const base = siteBase();

	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
	const c = $derived(pd.credits);
</script>

<svelte:head>
	<title>{m.creditsTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.creditsIntro} />
</svelte:head>

{#snippet cell(ps: Part[])}{#each ps as p, i (i)}{#if p.href}<a href={p.href} rel="noopener">{p.t}</a>{:else if p.code}<code>{p.t}</code>{:else}{p.t}{/if}{/each}{/snippet}

<h1>{m.creditsTitle}</h1>
<p>{m.creditsIntro}</p>
<p><a href="{base}/{locale}/about/">{m.creditsBack}</a></p>

<h2 id="data">{m.creditsData}</h2>
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="table-wrap" role="region" aria-labelledby="data" tabindex="0">
	<table dir="ltr" lang="en">
		<thead><tr><th scope="col">Source</th><th scope="col">Used for</th><th scope="col">License</th></tr></thead>
		<tbody>
			{#each c.data as row, i (i)}
				<tr><th scope="row">{@render cell(row[0])}</th><td>{@render cell(row[1] ?? [])}</td><td>{@render cell(row[2] ?? [])}</td></tr>
			{/each}
		</tbody>
	</table>
</div>

<h2 id="planned">{m.creditsPlanned}</h2>
<ul dir="ltr" lang="en">
	{#each c.planned as row, i (i)}<li>{@render cell(row[0])}: {@render cell(row[2] ?? [])}</li>{/each}
</ul>

<h2 id="fonts">{m.creditsFonts}</h2>
<ul dir="ltr" lang="en">
	{#each c.fonts as f, i (i)}<li>{@render cell(f)}</li>{/each}
</ul>

<h2 id="software">{m.creditsSoftware}</h2>
<p dir="ltr" lang="en">{@render cell(c.software)}</p>

<h2 id="licenses">{m.creditsTexts}</h2>
<p>{m.creditsTextsIntro}</p>
{#each pd.licenses as l (l.license)}
	<details dir="ltr" lang="en">
		<summary>{l.license}: {l.covers.map((c) => c.name).join(', ')}</summary>
		<ul>
			{#each l.covers as c (c.name)}<li><strong>{c.name}</strong>: {c.notice}</li>{/each}
		</ul>
		<pre>{l.text}</pre>
	</details>
{/each}

<p>{m.creditsDataLicense} <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener">CC BY-SA 4.0</a></p>
<p class="small muted">© 2026 {locale === 'ar' || locale === 'fa' ? NAME_AR : NAME_LATIN}</p>

<style>
	.table-wrap {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.92rem;
	}
	th,
	td {
		text-align: start;
		vertical-align: top;
		padding: 0.5rem 0.6rem;
		border-block-end: 1px solid var(--hairline);
	}
	thead th {
		border-block-end: 2px solid var(--border);
	}
	tbody th {
		font-weight: 600;
		min-width: 12rem;
	}
	ul {
		padding-inline-start: 1.2rem;
	}
	li {
		margin-block: 0.3rem;
		overflow-wrap: anywhere;
	}
	details {
		margin-block: 0.6rem;
	}
	summary {
		cursor: pointer;
		padding-block: 0.3rem;
	}
	pre {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		font-size: 0.85rem;
	}
</style>
