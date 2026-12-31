<script lang="ts">
	import { LOCALE_DIR, type Locale } from '#lib/i18n.ts';

	/** The name of a canvas page at its corner, with the arrow back to where it is opened from. */
	let { locale, title, back, href }: { locale: Locale; title: string; back: string; href: string } = $props();
</script>

<div class="cluster title" data-no-pan>
	<a class="ctl icon" {href} aria-label={back} title={back}>
		<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
	</a>
	<h1 dir={LOCALE_DIR[locale]}>{title}</h1>
</div>

<style>
	.title {
		position: absolute;
		top: 0.75rem;
		left: 0.75rem;
		z-index: 15;
		max-width: calc(100% - 5rem);
	}
	h1 {
		margin: 0;
		padding: 0 0.9rem 0 0.2rem;
		overflow: hidden;
		font-size: 1rem;
		line-height: 1.3;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* Beside the button of the menu. */
	@media (max-width: 640px) {
		.title {
			left: 4rem;
			max-width: calc(100% - 7.5rem);
		}
	}
</style>
