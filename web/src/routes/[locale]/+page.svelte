<script lang="ts">
	import type { Locale } from '#lib/i18n.ts';
	import Board from '#lib/components/Board.svelte';

	let { data } = $props();
</script>

<Board locale={data.locale as Locale} screen="compare" />
