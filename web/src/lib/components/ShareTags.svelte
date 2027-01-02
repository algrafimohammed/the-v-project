<script lang="ts">
	import { SITE_ADDRESS } from '#lib/name.ts';

	/** What a chat or a social site shows for a shared link: the name and the logo's picture. The title and the text are the page's own. */
	let { name }: { name: string } = $props();
</script>

<svelte:head>
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={name} />
	<!-- They ask for the whole address. -->
	<meta property="og:image" content="{SITE_ADDRESS}/icons/share.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={name} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>
