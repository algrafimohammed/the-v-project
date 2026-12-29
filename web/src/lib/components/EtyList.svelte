<script lang="ts">
	import { fill, num, t, LOCALE_DIR, type Locale } from '#lib/i18n.ts';
	import { formKey, keyOf, formsOf, glossesOf, isRootId, languageName, STEP_KINDS, type EtyState, type EtyStep, type EtymologySource, type Meanings, type StepKind } from '#lib/etymology.ts';

	/** An etymology as text: every step back, each under the form it came into, with its meanings in full. */
	let { ety, source, rootWords, locale }: { ety: EtyState; source: EtymologySource; /** The app's words from an Arabic root, by id. */ rootWords: (root: string) => Promise<string[]>; locale: Locale } = $props();
	const m = $derived(t(locale));
	const tree = $derived(ety.trees[ety.n ?? 0] ?? ety.trees[0]);
	let names = $state<Record<string, string>>({});
	let means = $state<Record<string, Meanings | null>>({});
	$effect(() => {
		let gone = false;
		source.names().then((n) => !gone && (names = n));
		const keys = [...new Set([formKey(ety.lang, ety.title), ...formsOf(tree?.e ?? []).map((f) => f.key)])];
		Promise.all(keys.map(async (k) => [k, (await source.meanings(k)) ?? null] as const)).then((got) => {
			if (!gone) means = { ...means, ...Object.fromEntries(got) };
		});
		return () => (gone = true);
	});
	/** A root on its own has no steps before it: the words made from it are what its tree shows. */
	let made = $state.raw<string[]>([]);
	const root = $derived(isRootId(ety.word) ? (ety.form?.t ?? ety.title) : '');
	/** They couldn't be loaded, and how many times the person asked for them again. */
	let failed = $state(false);
	let again = $state(0);
	$effect(() => {
		void again;
		made = [];
		failed = false;
		if (!root) return;
		let gone = false;
		rootWords(root).then(async (ids) => {
			if (gone) return;
			made = ids;
			const got = await Promise.all(ids.map(async (id) => [formKey('ar', id.slice(3)), (await source.meanings(formKey('ar', id.slice(3))).catch(() => undefined)) ?? null] as const));
			if (!gone) means = { ...means, ...Object.fromEntries(got) };
		}, () => {
			if (!gone) failed = true;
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
<div dir={LOCALE_DIR[locale]}>
	{@render steps(tree?.e ?? [], 0)}
	{#if failed}
		<p class="muted" role="alert">{m.rootFail} <button type="button" class="btn" onclick={() => again++}>{m.retry}</button></p>
	{/if}
	{#if made.length}
		<ul class="ety-steps">
			{#each made as id (id)}
				{@const g = glossesOf(means[formKey('ar', id.slice(3))] ?? undefined).list}
				<li><bdi class="hw" lang="ar" dir="auto">{id.slice(3)}</bdi>{#if g.length}<span class="gl" lang="en" dir="auto">{g.join('; ')}</span>{/if}</li>
			{/each}
		</ul>
	{/if}
</div>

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
