<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { tick, untrack } from 'svelte';
	import { cardSize } from '#lib/cards.svelte.ts';
	import { fill, t, type Locale } from '#lib/i18n.ts';
	import { dictionary, type RootWord } from '#lib/dictionary.svelte.ts';
	import { formRank, patternKey, tidyAr, patternNote, possiblePatterns } from '#lib/patterns.ts';
	import { addHref } from '#lib/prefs.svelte.ts';
	import { rootView } from '#lib/rootview.svelte.ts';
	import CardShell from './CardShell.svelte';

	const base = siteBase();

	/**
	 * An Arabic root on a card like any other: the words that come from it, grouped by their pattern
	 * (وزن) with a short note on what each pattern usually makes; then, apart and marked, the
	 * patterns the root could take by rule that no word shows yet, with no meaning.
	 */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));

	let card: HTMLElement | null = $state(null);
	let shell: CardShell | undefined = $state();
	let words = $state<RootWord[] | null>(null);
	let failed = $state(false);

	/** Reads the root's words. Closing the card or opening another root lets go of an answer still on its way. */
	let asked = 0;
	async function load(root: string) {
		const mine = ++asked;
		words = null;
		failed = false;
		try {
			const got = await dictionary.root(root);
			if (mine === asked) words = got;
		} catch {
			if (mine === asked) failed = true;
		}
		if (mine === asked) place();
	}
	async function place() {
		cardSize.load();
		await tick();
		// As large as it is drawn: the person may have made these cards larger.
		const z = cardSize.z('root');
		if (card) rootView.place(card.offsetWidth * z, card.offsetHeight * z);
	}
	$effect(() => {
		void rootView.opened;
		const r = rootView.root;
		untrack(() => {
			asked++;
			if (!r) return;
			load(r);
			place().then(() => shell?.focus());
		});
	});

	const POS: Record<string, keyof typeof m.pos> = { noun: 'noun', verb: 'verb', adj: 'adjective', adv: 'adverb', name: 'noun' };
	const posName = (p: string) => (POS[p] ? m.pos[POS[p]] : p);

	/** The words by pattern, the app's own words first in each, patterns with more words first. */
	const groups = $derived.by(() => {
		const out = new Map<string, { pat: string | null; pos: string; list: RootWord[] }>();
		for (const w of words ?? []) {
			const kind = w.pos === 'verb' ? 'verb' : 'noun';
			const key = `${w.pat ?? ''}|${kind}`;
			const g = out.get(key) ?? { pat: w.pat, pos: kind, list: [] };
			g.list.push(w);
			out.set(key, g);
		}
		for (const g of out.values()) g.list.sort((a, b) => Number(!a.id) - Number(!b.id));
		// Verbs first, in the order of the forms (I to X); then nouns, the patterns with more words first.
		return [...out.values()].sort(
			(a, b) =>
				Number(!a.pat) - Number(!b.pat) ||
				Number(a.pos !== 'verb') - Number(b.pos !== 'verb') ||
				(a.pos === 'verb' && a.pat && b.pat ? formRank(a.pat) - formRank(b.pat) : 0) ||
				b.list.length - a.list.length
		);
	});
	const possible = $derived(rootView.root && words ? possiblePatterns(rootView.root, groups.map((g) => patternKey(g.pat ?? ''))) : []);
	const weak = $derived(!!rootView.root && /[وياءأإآئؤى]/.test(rootView.root));
</script>

{#if rootView.root}
	<CardShell
		bind:this={shell}
		bind:card
	kind="root"
		id="root-card"
		label="{fill(m.rootTitle, { r: '' })}{rootView.root}"
		{locale}
		pinned
		fixed
		item={rootView.root}
		x={rootView.pos.x}
		y={rootView.pos.y}
		onclose={(back) => rootView.close(back)}
	>
		{#snippet title()}
			<h2 id="root-title">{fill(m.rootTitle, { r: '' })}<bdi class="letters" lang="ar" dir="rtl">{rootView.root}</bdi></h2>
		{/snippet}
		{#if rootView.from}
			<p class="from">{fill(m.rootFrom, { w: rootView.from.v, p: rootView.from.pat ?? '' })}</p>
		{/if}
		<section class="hc-part">
			<h3>{m.rootWords}</h3>
			{#if failed}
				<p class="muted" role="alert">{m.rootFail}</p>
				<button type="button" class="hc-btn" onclick={() => rootView.root && load(rootView.root)}>{m.retry}</button>
			{:else if words === null}
				<p class="muted" role="status">{m.loadingWord}</p>
			{:else if !groups.length}
				<p class="muted">{m.rootNone}</p>
			{:else}
				<ul class="groups">
					{#each groups as g (`${g.pat}|${g.pos}`)}
						{@const note = g.pat ? patternNote(g.pat, g.pos, locale) : null}
						<li>
							<p class="pat">
								{#if g.pat}<bdi lang="ar" dir="rtl" class="pname">{tidyAr(g.pat)}</bdi>{/if}
								{#if note}<span class="pnote">{note}</span>{/if}
							</p>
							<ul class="words">
								{#each g.list as w, i (i)}
									<li>
										{#if w.id}
											<a href={addHref(base, locale, 'compare', { kind: 'w', id: w.id })} onclick={() => rootView.close(false)}><bdi lang="ar" dir="rtl">{tidyAr(w.v)}</bdi></a>
										{:else}
											<bdi lang="ar" dir="rtl">{tidyAr(w.v)}</bdi>
										{/if}
										<span class="pos">{posName(w.pos)}</span>
										{#if w.by}<span class="mark">{w.by === 'ai' ? m.aiRootMark : m.analyzerMark}</span>{/if}
									</li>
								{/each}
							</ul>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
		{#if words !== null}
			<section class="hc-part possible">
				<h3>{m.rootPossible}</h3>
				{#if weak}
					<p class="muted">{m.rootWeak}</p>
				{:else if possible.length}
					<p class="muted">{m.rootPossibleNote}</p>
					<ul class="words">
						{#each possible as p (p.pat)}
							{@const note = patternNote(p.pat, p.pos, locale)}
							<li>
								<bdi lang="ar" dir="rtl" class="unconfirmed">{p.word}</bdi>
								<bdi lang="ar" dir="rtl" class="pname small">{tidyAr(p.pat)}</bdi>
								{#if note}<span class="pnote">{note}</span>{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		{/if}
		<p class="hc-part hc-note">{m.rootSource}</p>
	</CardShell>
{/if}

<style>
	h2 {
		margin: 0;
		font-size: 1rem;
		line-height: 1.35;
	}
	.letters {
		margin-inline-start: 0.4rem;
		font-size: 1.5rem;
		font-weight: 700;
		letter-spacing: 0.15em;
	}
	h3 {
		margin: 0 0 0.4rem;
		font-size: 0.95rem;
	}
	.from {
		padding: 0.5rem 0.7rem;
		border-radius: var(--radius);
		background: var(--chip-bg);
		font-size: 0.9rem;
	}
	.groups,
	.words {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.groups > li + li {
		margin-block-start: 0.7rem;
	}
	.pat {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.6rem;
		margin: 0 0 0.3rem;
	}
	.pname {
		font-size: 1.15rem;
		font-weight: 700;
	}
	.pname.small {
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--muted);
	}
	.pnote {
		font-size: 0.85rem;
		color: var(--muted);
	}
	.words {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 0.9rem;
	}
	.words li {
		display: inline-flex;
		align-items: baseline;
		gap: 0.35rem;
		font-size: 1.05rem;
	}
	.words a {
		color: var(--accent);
		text-decoration: none;
	}
	.words a:hover {
		text-decoration: underline;
	}
	.pos {
		font-size: 0.75rem;
		color: var(--muted);
	}
	.mark {
		padding: 0 0.35rem;
		border: 1px dashed var(--border);
		border-radius: 999px;
		font-size: 0.7rem;
		color: var(--muted);
	}
	.possible .words li {
		flex-wrap: wrap;
		width: 100%;
	}
	.unconfirmed {
		font-size: 1.05rem;
		color: var(--muted);
		text-decoration: underline dotted;
	}
	.muted {
		margin: 0.2rem 0;
		font-size: 0.85rem;
		color: var(--muted);
	}
</style>
