<script lang="ts">
	import { onMount } from 'svelte';
	import { LOCALE_DIR, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { MIC_TEXT } from '#lib/i18n-mic.ts';
	import { here } from '#lib/mic.ts';
	import { pop } from '#lib/motion.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import { listen, type Unheard } from '#lib/speech.ts';
	import MicHelp from './MicHelp.svelte';

	/**
	 * The microphone of a search box, there when Speak to search is on in the settings. What is heard
	 * goes into the box as if typed. When nothing can be heard it says why, with how to turn it on.
	 * It sits inside the box; what it says hangs under the box, whose parent is positioned.
	 */
	let { lang, locale, ontext, onstate }: { lang: Lang; locale: Locale; ontext: (text: string) => void; /** For the box's own screen reader line. */ onstate?: (text: string) => void } = $props();
	const m = $derived(t(locale));
	const mt = $derived(MIC_TEXT[locale]);

	let hearing = $state(false);
	let why = $state<Unheard | null>(null);
	let help = $state(false);
	let btn: HTMLButtonElement | undefined = $state();
	let stop: (() => void) | null = null;
	/** Each press has a session of its own: the end of an earlier one can't switch this one off. */
	let session = 0;
	onMount(() => () => stop?.());
	// Turned off in the settings, here or in another tab, the button is gone, and nothing could stop the listening.
	$effect(() => {
		if (!settings.voiceInput) stop?.();
	});
	// Another language chosen: what is listening now listens for the old one.
	$effect(() => {
		void lang;
		return () => stop?.();
	});

	const reason = $derived(why === null ? '' : (why === 'language' || why === 'unsupported') && here().browser === 'brave' && lang !== 'en' ? mt.whyBrave : mt.why[why]);

	function press() {
		if (hearing) {
			stop?.();
			return;
		}
		why = null;
		help = false;
		hearing = true;
		onstate?.(m.listening);
		const mine = ++session;
		let ended = false;
		const end = listen(lang, ontext, (w) => {
			ended = true;
			if (mine !== session) return;
			hearing = false;
			stop = null;
			why = w;
			onstate?.('');
		});
		// It can end before it has begun, when the browser refuses at once.
		if (!ended) stop = end;
	}
	function close() {
		why = null;
		help = false;
		btn?.focus();
	}
</script>

{#if settings.voiceInput}
	<button type="button" class="mic" class:on={hearing} bind:this={btn} aria-pressed={hearing} aria-label={hearing ? m.listening : m.speakInto} title={hearing ? m.listening : m.speakInto} onclick={press}>
		<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
			<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
			<path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
		</svg>
	</button>
	{#if why !== null}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="why" dir={LOCALE_DIR[locale]} data-no-pan data-scroll transition:pop onkeydown={(ev) => ev.key === 'Escape' && (ev.preventDefault(), ev.stopPropagation(), close())}>
			<div class="line">
				<p role="alert">{reason}</p>
				<button type="button" class="x" aria-label={mt.close} onclick={close}>
					<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
				</button>
			</div>
			{#if help}
				<MicHelp {locale} />
			{:else}
				<button type="button" class="how" onclick={() => (help = true)}>{mt.open}</button>
			{/if}
		</div>
	{/if}
{/if}

<style>
	.mic {
		position: absolute;
		inset-inline-start: 2px;
		inset-block-start: 2px;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border: 0;
		background: transparent;
		border-radius: var(--radius);
		cursor: pointer;
		color: var(--muted);
	}
	.mic:hover,
	.mic.on {
		color: var(--text);
		background: var(--chip-bg);
	}
	.mic.on {
		color: var(--accent);
	}
	.mic.on svg {
		animation: hearing 1.2s ease-in-out infinite;
	}
	@keyframes hearing {
		50% {
			opacity: 0.45;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mic.on svg {
			animation: none;
		}
	}
	.why {
		position: absolute;
		z-index: 6;
		inset-inline: 0;
		inset-block-start: calc(100% + 4px);
		max-height: min(24rem, 55vh);
		overflow-y: auto;
		padding: 0.5rem 0.7rem 0.6rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 8px 24px var(--shadow);
		font-size: 0.9rem;
		line-height: 1.45;
	}
	.line {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.line p {
		margin: 0;
	}
	.x {
		flex: none;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border: 0;
		border-radius: var(--radius);
		background: transparent;
		color: var(--muted);
		cursor: pointer;
	}
	.x:hover {
		background: var(--chip-bg);
		color: var(--text);
	}
	.how {
		margin-top: 0.3rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 2px;
		cursor: pointer;
	}
</style>
