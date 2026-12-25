<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { t, type Locale } from '#lib/i18n.ts';
	import { STEP_KINDS } from '#lib/etymology.ts';

	const base = siteBase();

	/** What each label on an etymology tree's arrows means: the page every label opens. */
	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
</script>

<svelte:head>
	<title>{m.explainTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.explainIntro} />
</svelte:head>

<h1>{m.explainTitle}</h1>
<p>{m.explainIntro}</p>
<nav class="toc" aria-label={m.explainTitle}>
	<ul>
		{#each STEP_KINDS as kd (kd)}
			<li><a href="#{kd}">{m.kinds[kd].label}</a></li>
		{/each}
		<li><a href="#uncertain">{m.etyUncertain}</a></li>
	</ul>
</nav>

<dl class="kinds">
	{#each STEP_KINDS as kd (kd)}
		<div class="kind" id={kd}>
			<dt><span class="chip">{m.kinds[kd].label}</span></dt>
			<dd>
				<p>{m.kinds[kd].about}</p>
				<p class="muted"><span dir="auto">{m.kinds[kd].example}</span></p>
			</dd>
		</div>
	{/each}
	<div class="kind" id="uncertain">
		<dt><span class="chip unsure">{m.etyUncertain}</span></dt>
		<dd><p>{m.explainUncertain}</p></dd>
	</div>
</dl>

<h2>{m.etyRoot}</h2>
<p>{m.explainRoot}</p>
<p>{m.explainFolded}</p>
<p class="small muted">{m.explainSource}</p>
<p><a href="{base}/{locale}/canvas/">{m.navCanvas}</a></p>

<style>
	.toc ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		list-style: none;
		padding: 0;
		margin: 0 0 1rem;
	}
	.toc a {
		display: inline-block;
		padding-block: 0.5rem;
	}
	.kinds {
		margin: 1.25rem 0 2rem;
	}
	.kind {
		display: grid;
		grid-template-columns: minmax(9rem, max-content) 1fr;
		gap: 0.25rem 1rem;
		padding-block: 0.75rem;
		border-block-end: 1px solid var(--hairline);
		scroll-margin-top: 1rem;
	}
	.kind:target {
		background: var(--a-bg);
	}
	dd {
		margin: 0;
	}
	dd p {
		margin: 0 0 0.3rem;
	}
	.chip {
		display: inline-block;
		padding: 0 0.6rem;
		border-radius: 999px;
		background: var(--chip-bg);
		color: var(--chip-text);
		border: 1px solid var(--hairline);
	}
	.chip.unsure {
		border-color: var(--ety-unsure);
		border-width: 2px;
	}
	.small {
		font-size: 0.8rem;
	}
	@media (max-width: 34rem) {
		.kind {
			grid-template-columns: 1fr;
		}
	}
</style>
