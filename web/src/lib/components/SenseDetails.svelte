<script lang="ts">
	import { date, percent, t, type Locale } from '#lib/i18n.ts';
	import type { Entry, Sense } from '#lib/types.ts';

	/** Source, review status and confidence for one or two word-meaning links. */
	let { concept, sides, locale }: { concept: string; sides: { entry: Entry; sense: Sense }[]; locale: Locale } =
		$props();
	const m = $derived(t(locale));

	function sourceText(s: Sense['sources'][number]): string {
		const name = s.name ?? '';
		if (s.type === 'ai') return m.sourceAi(name, s.date ? date(locale, s.date) : '');
		if (s.type === 'dictionary') return m.sourceDictionary(name);
		return m.sourceHuman(name);
	}
	const statusText = (s: Sense) =>
		s.status === 'approved' ? m.statusApproved : s.status === 'rejected' ? m.statusRejected : m.statusProposed;
</script>

<details>
	<summary>{m.details}</summary>
	{#each sides as side (side.entry.id)}
		<dl>
			{#if sides.length > 1}
				<dt class="sr-only">{m.language}</dt>
				<dd class="side-head"><bdi class="hw" lang={side.entry.lang}>{side.entry.vocalized ?? side.entry.lemma}</bdi></dd>
			{/if}
			<dt>{m.source}</dt>
			<dd>{side.sense.sources.map(sourceText).join('; ')}</dd>
			<dt>{m.status}</dt>
			<dd>{statusText(side.sense)}</dd>
			{#if side.sense.confidence !== undefined}
				<dt>{m.confidence}</dt>
				<dd>{percent(locale, side.sense.confidence)}</dd>
			{/if}
		</dl>
	{/each}
	<dl>
		<dt>{m.meaningId}</dt>
		<dd><code dir="ltr">{concept}</code></dd>
	</dl>
</details>

<style>
	.side-head {
		grid-column: 1 / -1;
		font-weight: 600;
	}
</style>
