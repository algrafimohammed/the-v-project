<script lang="ts">
	import { fill, num, t, LOCALE_DIR, type Locale } from '#lib/i18n.ts';
	import { formKey, keyOf, formsOf, glossesOf, languageName, STEP_KINDS, type EtyState, type EtyStep, type EtymologySource, type Meanings, type StepKind } from '#lib/etymology.ts';

	/** An etymology as text: every step back, each under the form it came into, with its meanings in full. */
	let { ety, source, locale }: { ety: EtyState; source: EtymologySource; locale: Locale } = $props();
	const m = $derived(t(locale));
	const tree = $derived(ety.trees[ety.n ?? 0] ?? ety.trees[0]);
	let names = $state<Record<string, string>>({});
	let means = $state<Record<string, Meanings | null>>({});
	$effect(() => {
		let gone = false;
		source.names().then((n) => !gone && (names = n));
		const keys = [...new Set([formKey(ety.lang, ety.title), ...formsOf(tree?.e ?? []).map((f) => f.key)])];
		Promise.all(keys.map(async (k) => [k, (await source.meanings(k)) ?? null] as const)).then((got) => {
			if (!gone) means = Object.fromEntries(got);
		});
		return () => (gone = true);
	});
	const kindText = (k: string) => ((STEP_KINDS as readonly string[]).includes(k) ? m.kinds[k as StepKind].label : k);
</script>

{#snippet steps(list: EtyStep[], depth: number)}
	<ul class="ety-steps">
		{#each list as st, i (i)}
			{#each st.n as f, j (j)}
				{@const g = glossesOf(means[keyOf(f)] ?? undefined).list}
				<li>
					<span class="kinds">{st.k.map(kindText).join(', ')}{st.u || f.u ? ' ?' : ''}</span>
					<bdi class="hw" lang={f.l.split('-')[0]} dir="auto">{f.t || '…'}</bdi>
					{#if f.r}<span class="muted">{f.r}</span>{/if}
					{#if f.b}<bdi class="muted" lang={f.l.split('-')[0]} dir="auto">{f.b}</bdi>{/if}
					<span class="muted">{languageName(f.l, locale, names)}</span>
					{#if g.length}<span class="gl" lang="en" dir="auto">{g.join('; ')}</span>{:else if f.g}<span class="gl" dir="auto">{f.g}</span>{/if}
					{#if f.e?.length && depth < 30}{@render steps(f.e, depth + 1)}{/if}
				</li>
			{/each}
		{/each}
	</ul>
{/snippet}

{#if ety.trees.length > 1}<p class="muted">{fill(m.etyWhich, { n: num(locale, (ety.n ?? 0) + 1), m: num(locale, ety.trees.length) })}</p>{/if}
<div dir={LOCALE_DIR[locale]}>{@render steps(tree?.e ?? [], 0)}</div>

<style>
	.ety-steps {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ety-steps .ety-steps {
		margin-inline-start: 0.6rem;
		padding-inline-start: 0.9rem;
		border-inline-start: 2px solid var(--hairline);
	}
	li {
		padding-block: 0.3rem;
		line-height: 1.6;
	}
	.kinds {
		padding: 0 0.45rem;
		border-radius: 999px;
		background: var(--chip-bg);
		color: var(--chip-text);
		font-size: 0.8rem;
	}
	.hw {
		font-weight: 700;
	}
	.gl {
		display: block;
		color: var(--text);
	}
</style>
