<script lang="ts">
	import { onMount } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { hints } from '#lib/hints.svelte.ts';
	import { LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { pop } from '#lib/motion.ts';

	/**
	 * Two hints for someone new, each shown once: after three minutes of using the app, the Help page;
	 * after a while on the Help page, the study board, where what it says can be tried.
	 */
	let { locale, here }: { locale: Locale; /** The page's path, from its language on. */ here: string } = $props();
	const base = siteBase();
	const m = $derived(t(locale));

	const HELP = 'to-help-seen';
	const BOARD = 'to-board-seen';
	const USED = 'used-seconds';
	const HELP_AFTER = 180;
	const BOARD_AFTER = 45;
	const STEP = 5;
	const onHelp = $derived(here === `/${locale}/help/`);
	const onBoard = $derived(here === `/${locale}/canvas/`);
	/** Only the time the page is in view counts: for the app across visits, for the Help page on this one. */
	let used = 0;
	let read = 0;

	onMount(() => {
		try {
			used = Number(localStorage.getItem(USED)) || 0;
		} catch {
			/* private mode: counted for this visit */
		}
		const timer = setInterval(() => {
			if (document.visibilityState !== 'visible') return;
			if (onHelp) {
				read += STEP;
				if (read >= BOARD_AFTER) hints.ask(BOARD);
			}
			if (hints.seen(HELP)) return;
			used += STEP;
			if (used >= HELP_AFTER) hints.ask(HELP);
			try {
				localStorage.setItem(USED, String(used));
			} catch {
				/* private mode */
			}
		}, STEP * 1000);
		return () => clearInterval(timer);
	});
	// Whoever found the page has no need of the hint to it.
	$effect(() => {
		if (onHelp) hints.done(HELP);
		// Gone where it says, the person has followed it; gone elsewhere, it can come again.
		else if (onBoard && hints.showing === BOARD) hints.done(BOARD);
		else hints.drop(BOARD);
	});
	const now = $derived(
		hints.showing === HELP
			? { key: HELP, text: m.hintHelp, to: `${base}/${locale}/help/`, go: m.hintHelpGo }
			: hints.showing === BOARD
				? { key: BOARD, text: m.hintBoard, to: `${base}/${locale}/canvas/`, go: m.hintBoardGo }
				: null
	);
</script>

{#if now}
	<div class="new-hint" role="status" dir={LOCALE_DIR[locale]} data-hint={now.key} transition:pop={{ from: 'bottom' }}>
		<p>{now.text}</p>
		<a class="btn" href={now.to} onclick={() => hints.done(now.key)}>{now.go}</a>
		<button type="button" class="x" aria-label={m.dismissHint} onclick={() => hints.done(now.key)}>
			<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
		</button>
	</div>
{/if}

<style>
	.new-hint {
		position: fixed;
		z-index: 40;
		inset-block-end: 1.1rem;
		left: 50%;
		translate: -50% 0;
		display: flex;
		align-items: center;
		gap: 0.7rem;
		width: max-content;
		max-width: min(34rem, calc(100vw - 1.5rem));
		padding: 0.6rem 0.6rem 0.6rem 0.9rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 10px 28px var(--shadow);
		font-size: 0.95rem;
	}
	.new-hint:dir(rtl) {
		padding: 0.6rem 0.9rem 0.6rem 0.6rem;
	}
	p {
		margin: 0;
	}
	.btn {
		flex: none;
		min-height: 36px;
		padding-block: 0;
		white-space: nowrap;
	}
	.x {
		flex: none;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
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
	/* Above the zoom buttons, which take the same place on a phone. */
	@media (max-width: 640px) {
		.new-hint {
			inset-block-end: 4.6rem;
		}
	}
</style>
