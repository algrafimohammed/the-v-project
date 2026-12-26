<script lang="ts">
	import type { Locale } from '#lib/i18n.ts';
	import type { Data, Sense } from '#lib/types.ts';
	import { senseTags } from '#lib/venn.ts';

	let { sense, data, locale }: { sense: Sense; data: Data; locale: Locale } = $props();
	const tags = $derived(
		senseTags(sense).map((key) => {
			const [cat, value] = key.split(':');
			const category = data.tags[cat];
			return { key, cat: category?.label[locale] ?? cat, value: category?.values[value]?.[locale] ?? value };
		})
	);
</script>

{#if tags.length}
	<ul class="chips">
		{#each tags as tag (tag.key)}
			<li class="chip"><span class="sr-only">{tag.cat}: </span>{tag.value}</li>
		{/each}
	</ul>
{/if}
