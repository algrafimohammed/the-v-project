<script lang="ts" module>
	export type IconName = 'book' | 'check' | 'screen' | 'pen' | 'list' | 'tree' | 'people' | 'scale' | 'person' | 'mail' | 'plus' | 'letters' | 'code' | 'text' | 'later';
</script>

<script lang="ts">
	/** The small drawings on the circles of About and its pages. */
	let { name, size = 24 }: { name: IconName; size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
	{#if name === 'screen'}<rect x="3" y="4" width="18" height="13" rx="2" /><path d="M9 21h6M12 17v4" /><circle cx="10" cy="10.500" r="3" /><circle cx="14" cy="10.500" r="3" />
	{:else if name === 'check'}<circle cx="8.500" cy="8.500" r="5.500" /><circle cx="15.500" cy="8.500" r="5.500" /><path d="M8.500 18.500l2.500 2.500 5-5" />
	{:else if name === 'scale'}<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.800 6h5.600zM19 7l-2.800 6h5.600z" />
	{:else if name === 'person'}<circle cx="12" cy="4.500" r="1.800" /><path d="M5 8.500c4.500 1.300 9.500 1.300 14 0M12 9.500v5M12 14.500L8.500 21M12 14.500l3.500 6.500" />
	{:else if name === 'mail'}<rect x="3" y="5.500" width="18" height="13" rx="2" /><path d="M3.500 7l8.500 6 8.500-6" />
	{:else if name === 'pen'}<path d="M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4" />
	{:else if name === 'list'}<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" />
	{:else if name === 'tree'}<circle cx="5" cy="12" r="2.500" /><circle cx="19" cy="6" r="2.500" /><circle cx="19" cy="18" r="2.500" /><path d="M7.300 11l9.400-4M7.300 13l9.400 4" />
	{:else if name === 'people'}<circle cx="9" cy="8.500" r="3.200" /><path d="M3 19c.7-3.700 3-5.500 6-5.500s5.300 1.800 6 5.500M15.500 5.700a3.200 3.200 0 0 1 0 5.700M17.500 14c2 .6 3.200 2.300 3.600 5" />
	{:else if name === 'plus'}<path d="M12 5v14M5 12h14" />
	{:else if name === 'letters'}<path d="M3.500 19l5-14 5 14M5.300 14h6.400M16 13c1-1.500 4.500-1.500 4.500 1V19M20.500 15.500c-5-.5-5.500 3.500-2.500 3.500 1.500 0 2.500-1 2.500-2" />
	{:else if name === 'code'}<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14" />
	{:else if name === 'text'}<path d="M6 3h9l4 4v14H6zM14.500 3v4.500H19M9 12h7M9 16h7" />
	{:else if name === 'later'}<circle cx="12" cy="12" r="8.500" /><path d="M12 7v5.500l3.500 2" />
	{:else}<path d="M12 6.200C10 4.600 6.800 4 3 4.300v14c3.800-.3 7 .3 9 1.900 2-1.600 5.200-2.200 9-1.900v-14c-3.800-.3-7 .3-9 1.900zM12 6.200v14" />{/if}
</svg>
