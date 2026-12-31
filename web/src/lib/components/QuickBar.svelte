<script lang="ts">
	import { flip } from 'svelte/animate';
	import PathSymbol from './PathSymbol.svelte';
	import { settingPic } from '#lib/pics.ts';
	import { fill, LOCALE_DIR, num, t, type Locale } from '#lib/i18n.ts';
	import { look } from '#lib/look.svelte.ts';
	import { ms, pop } from '#lib/motion.ts';
	import { QUICK_OPTIONS, settings, type QuickOption } from '#lib/settings.svelte.ts';

	/**
	 * Advanced options the person put on the screen, as toggles, with a hint when one is added.
	 * Pointing at one shows an x that takes it off; holding one lets it be dragged to another place.
	 */
	let { locale, raised = false }: { locale: Locale; /** On a phone, a saved item's own bar sits right above: the hint goes over it. */ raised?: boolean } = $props();
	const m = $derived(t(locale));
	const dir = $derived(LOCALE_DIR[locale]);
	// Each option's name has the option's own key in the messages.
	const label = $derived(Object.fromEntries(QUICK_OPTIONS.map((o) => [o, m[o]])) as Record<QuickOption, string>);
	/** The name beside an icon, as much as the settings ask for. */
	const words = (o: QuickOption) => look.quickWords === 'full' || (look.quickWords === 'some' && settings[o]);

	/* ---- Holding an option picks it up; dragging then moves it along the row ---- */
	const HOLD = 320;
	let held = $state<QuickOption | null>(null);
	let row: HTMLElement | undefined = $state();
	let press: { o: QuickOption; pid: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null = null;
	/** Set once an option was held, so letting it go doesn't also switch it. */
	let wasHeld = false;
	let notice = $state('');
	function down(o: QuickOption, ev: PointerEvent) {
		if (ev.pointerType === 'mouse' && ev.button !== 0) return;
		wasHeld = false;
		const el = ev.currentTarget as Element;
		const timer = setTimeout(() => {
			held = o;
			wasHeld = true;
			try {
				el.setPointerCapture(ev.pointerId);
			} catch {
				/* already let go */
			}
		}, HOLD);
		press = { o, pid: ev.pointerId, x: ev.clientX, y: ev.clientY, timer };
	}
	function move(ev: PointerEvent) {
		if (!press || ev.pointerId !== press.pid || !row) return;
		if (!held) {
			// A finger that slides away before the hold is done was not holding.
			if (Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 10) stop();
			return;
		}
		const items = [...row.querySelectorAll<HTMLElement>('[data-opt]')];
		// Where it would sit: after every option of the lines above the pointer, and those of its own line whose middle is before it.
		// The options' own places are measured from what holds the row, so the pointer is too: the hint above moves the row down in it.
		const box = row.getBoundingClientRect();
		const own = items[0]?.offsetParent === row;
		const x = ev.clientX - box.left + (own ? 0 : row.offsetLeft);
		const y = ev.clientY - box.top + (own ? 0 : row.offsetTop);
		const tops = items.map((el) => el.offsetTop);
		const line = Math.max(...tops.filter((t, i) => t <= y || i === 0));
		const at = items.filter((el) => el.dataset.opt !== held && (el.offsetTop < line || (el.offsetTop === line && el.offsetLeft + el.offsetWidth / 2 < x))).length;
		settings.moveQuick(held, at);
	}
	function stop() {
		if (press) clearTimeout(press.timer);
		press = null;
		held = null;
	}
	function keys(o: QuickOption, ev: KeyboardEvent) {
		if (ev.shiftKey && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
			ev.preventDefault();
			settings.moveQuick(o, settings.onScreen.indexOf(o) + (ev.key === 'ArrowRight' ? 1 : -1));
			notice = fill(m.quickMoved, { a: label[o], n: num(locale, settings.onScreen.indexOf(o) + 1) });
			const el = ev.currentTarget as HTMLElement;
			requestAnimationFrame(() => el.focus());
		} else if (ev.key === 'Delete' || ev.key === 'Backspace') {
			ev.preventDefault();
			takeOff(o);
		}
	}
	function takeOff(o: QuickOption) {
		const i = settings.onScreen.indexOf(o);
		settings.setQuick(o, false);
		// By name: the one taken off is still in the row while it fades. With none left, the canvas.
		const next = settings.onScreen[Math.min(i, settings.onScreen.length - 1)];
		requestAnimationFrame(() => (next ? row?.querySelector<HTMLElement>(`[data-opt="${next}"] .ctl`) : document.querySelector<HTMLElement>('.plane'))?.focus({ preventScroll: true }));
	}
	/* ---- Resting on an option shows what it does; passing over the row, or going to its x, shows nothing ---- */
	const REST = 900;
	let hint = $state<QuickOption | null>(null);
	let resting: ReturnType<typeof setTimeout> | undefined;
	function rest(o: QuickOption, ev?: PointerEvent) {
		clearTimeout(resting);
		if (ev && ev.pointerType !== 'mouse') return;
		// Already reading one: the next shows at once.
		if (hint) hint = o;
		else resting = setTimeout(() => !held && settings.onScreen.includes(o) && (hint = o), REST);
	}
	function leave() {
		clearTimeout(resting);
		resting = setTimeout(() => (hint = null), 120);
	}
	$effect(() => () => clearTimeout(resting));
	$effect(() => {
		if (held || (hint && !settings.onScreen.includes(hint))) hint = null;
	});
	// The hint goes at the first click anywhere, the option itself included: no need to press Got it.
	function dismiss() {
		if (settings.justAdded) settings.justAdded = null;
		settings.itemNote = false;
	}
</script>

<!-- Clicks in Advanced settings, where the option was just put on the screen, leave the hint for when it closes.
     It goes on release, not on press: the buttons below it move up when it goes, and a press must land where it started. -->
<svelte:window onpointermove={move} onpointercancel={stop} onpointerup={(ev) => (stop(), !(ev.target as Element).closest?.('dialog') && dismiss())} />

{#if settings.onScreen.length}
	<div class="quick-wrap" class:raised data-no-pan>
		{#if hint}
			{@const o = hint}
			<!-- Rested on: what it does, in a picture of before and after. It stands beside the row, level with it, so it covers
			     neither the x above the option nor the canvas over it. The button's own name says it to screen readers. -->
			<div class="q-hint" aria-hidden="true" {dir} lang={locale} transition:pop={{ from: 'bottom' }}>
				<span class="q-text"><b>{label[o]}</b><span class="q-help">{m[`${o}Help`]}</span></span>
				<span class="q-pics" dir="ltr">
					<span class:now={!settings[o]}>{@html settingPic(o, false, locale)}</span>
					<svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12h13M13 6.500l5.500 5.500-5.500 5.500" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
					<span class:now={settings[o]}>{@html settingPic(o, true, locale)}</span>
				</span>
			</div>
		{/if}
		{#if settings.justAdded && settings.quick.includes(settings.justAdded)}
			<p class="quick-hint" role="status" {dir} transition:pop={{ from: 'bottom' }}>
				<span>{fill(m.addedHint, { a: label[settings.justAdded] })}</span>
				<button type="button" class="btn" onclick={() => (settings.justAdded = null)}>{m.gotIt}</button>
			</p>
		{:else if settings.itemNote}
			<!-- A saved item with settings of its own was opened. -->
			<p class="quick-hint" role="status" {dir} transition:pop={{ from: 'bottom' }}>
				<span>{m.itemSettings}</span>
				<button type="button" class="btn" onclick={() => (settings.itemNote = false)}>{m.gotIt}</button>
			</p>
		{/if}
		<div class="cluster quick" role="group" aria-label={m.quickGroup} dir="ltr" bind:this={row}>
			{#each settings.onScreen as o (o)}
				<span class="q-item" class:held={held === o} data-opt={o} role="presentation" onpointerenter={(ev) => rest(o, ev)} onpointerleave={leave} onfocusin={(ev) => (ev.target as Element).matches(':focus-visible') && rest(o)} onfocusout={leave} animate:flip={{ duration: ms(180) }} transition:pop={{ from: 'center' }}>
				<button
					type="button"
					class="q-x"
					tabindex="-1"
					title={fill(m.quickRemove, { a: label[o] })}
					aria-label={fill(m.quickRemove, { a: label[o] })}
					onclick={() => takeOff(o)}
					><svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" /></svg></button
				>
				<button
					type="button"
					class="ctl icon sm q-btn"
					class:named={words(o)}
					class:differs={settings.differs(o)}
					aria-pressed={settings[o]}
					aria-label={label[o]}
					aria-describedby={settings.differs(o) ? 'quick-differs quick-keys' : 'quick-keys'}
					onpointerdown={(ev) => down(o, ev)}
					onkeydown={(ev) => keys(o, ev)}
					oncontextmenu={(ev) => wasHeld && ev.preventDefault()}
					onclick={() => {
						if (wasHeld) {
							wasHeld = false;
							return;
						}
						dismiss();
						settings.toggle(o);
					}}
				>
					{#if o === 'ipaUnder'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<path d="M7 5l-3 14M17 5l3 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
							<path d="M10.5 15.5c-1.4 0-2.2-1-2.2-2.4S9.2 10 10.6 10s2 .9 2 2.2v3.3M12.6 12.4c.5-1.5 1.4-2.4 2.6-2.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
						</svg>
					{:else if o === 'showOriginal'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<path d="M4 6h9M8.5 4v2M6 6c.5 3 2.5 5.5 5 7M11 6c-.6 3.4-3 6.4-6 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
							<path d="M13 20l4-9 4 9M14.4 17h5.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
						</svg>
					{:else if o === 'compactEty'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<rect x="7" y="3" width="10" height="5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8" />
							<rect x="7" y="16" width="10" height="5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8" />
							<path d="M12 8v8" stroke="currentColor" stroke-width="1.8" />
						</svg>
					{:else if o === 'bubbles'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<circle cx="9" cy="10" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="2 2.2" />
							<circle cx="16" cy="15" r="4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="2 2.2" />
						</svg>
					{:else if o === 'fullTrees'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<circle cx="5" cy="12" r="2.5" fill="currentColor" /><circle cx="19" cy="6" r="2.5" fill="currentColor" /><circle cx="19" cy="18" r="2.5" fill="currentColor" />
							<path d="M7 11l9.5-4.5M7 13l9.5 4.5" stroke="currentColor" stroke-width="1.8" />
						</svg>
					{:else if o === 'edgePointers'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.8" />
							<path d="M13 9l4 3-4 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
						</svg>
					{:else if o === 'allOrders'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<path d="M3 6h5M11 6h10M3 12h10M16 12h5M3 18h3M9 18h5M17 18h4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
						</svg>
					{:else if o === 'ownPathOnly'}
						<PathSymbol />
					{:else if o === 'allStepMeanings'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8" />
							<path d="M8 9h8M8 12h8M8 15h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
						</svg>
					{:else if o === 'hideOffensive'}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<path d="M4 6h13a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H10l-4 3v-3H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
							<path d="M8 9.5h1M11 9.5h1M14 9.5h1M4 20L20 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
						</svg>
					{:else}
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
							<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2" />
							<path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
							<path d="M5 19L19 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
						</svg>
					{/if}
					{#if words(o)}<span class="q-name" lang={locale} {dir}>{m.quickShort[o]}</span>{/if}
				</button>
				</span>
			{/each}
		</div>
		<p id="quick-differs" class="sr-only">{m.itemDiffers}</p>
		<p id="quick-keys" class="sr-only">{m.quickKeys}</p>
		<p class="sr-only" role="status">{notice}</p>
	</div>
{/if}

<style>
	.quick-wrap {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.4rem;
	}
	.quick {
		flex-wrap: wrap;
		justify-content: center;
		border-radius: 1.4rem;
	}
	.q-item {
		position: relative;
		display: inline-flex;
		touch-action: none;
	}
	.q-item.held {
		z-index: 2;
	}
	.q-item.held .q-btn {
		cursor: grabbing;
		background: var(--chip-bg);
		box-shadow: 0 6px 16px var(--shadow);
		transform: translateY(-3px);
	}
	/* On: the icon is lit and has a small bar under it. Off: the icon is dimmed. No ring or fill, so several can be on in peace. */
	.quick .q-btn {
		gap: 0.35rem;
		color: var(--muted);
		transition: color 0.15s, transform 0.15s, box-shadow 0.15s;
	}
	.quick .q-btn[aria-pressed='true'] {
		border-color: transparent;
		background: transparent;
		color: var(--accent);
	}
	.quick .q-btn:hover,
	.quick .q-btn[aria-pressed='true']:hover {
		background: var(--chip-bg);
	}
	.q-btn[aria-pressed='true']::after {
		content: '';
		position: absolute;
		bottom: 1px;
		left: 50%;
		width: 12px;
		height: 2px;
		margin-left: -6px;
		border-radius: 2px;
		background: currentColor;
	}
	/* The open item has it otherwise than the person does. */
	.q-btn.differs::before {
		content: '';
		position: absolute;
		top: 4px;
		right: 4px;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--accent);
	}
	.q-name {
		font-size: 0.82rem;
		white-space: nowrap;
	}
	.q-x {
		/* All of it above the option and the row's edge. */
		position: absolute;
		bottom: calc(100% + 7px);
		left: 50%;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		margin-left: -10px;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 50%;
		background: var(--surface);
		color: var(--text);
		cursor: pointer;
		opacity: 0;
		scale: 0.6;
		pointer-events: none;
		transition: opacity 0.12s, scale 0.12s, pointer-events 0s;
	}
	/* It reaches down to the option, so the pointer keeps it while it moves up to it. */
	.q-x::after {
		content: '';
		position: absolute;
		inset: -4px -6px -9px;
	}
	/* Its x comes first, a moment after the pointer stops on it. */
	.q-item:hover .q-x,
	.q-item:has(:focus-visible) .q-x,
	.q-item.held .q-x {
		opacity: 1;
		scale: 1;
		pointer-events: auto;
		transition-delay: 0.3s;
	}
	.q-item.held .q-x {
		transition-delay: 0s;
	}
	.q-hint {
		position: absolute;
		right: calc(100% + 0.6rem);
		bottom: 0;
		z-index: 4;
		display: flex;
		align-items: center;
		gap: 0.9rem;
		width: max-content;
		max-width: min(31rem, calc(100vw - 34rem));
		padding: 0.4rem 0.5rem 0.4rem 0.9rem;
		border: 1px solid var(--hairline);
		border-radius: 1.4rem;
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
		font-size: 0.86rem;
		line-height: 1.35;
		pointer-events: none;
	}
	:global(.quick-center) .q-hint {
		max-width: calc(50vw - 20rem);
	}
	.q-hint:dir(rtl) {
		padding: 0.4rem 0.9rem 0.4rem 0.5rem;
	}
	.q-text > * {
		display: block;
	}
	/* No room for it beside the row: the settings say the same. */
	@media (max-width: 1000px) {
		.q-hint {
			display: none;
		}
	}
	.q-help {
		color: var(--muted);
		font-size: 0.8rem;
		line-height: 1.35;
	}
	.q-pics {
		flex: none;
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.q-pics > span {
		display: block;
		width: 4.6rem;
		padding: 0.1rem;
		border: 1.5px solid var(--hairline);
		border-radius: 0.45rem;
		background: var(--plane-bg);
	}
	.q-pics > .now {
		border-color: var(--accent);
	}
	.q-pics :global(svg) {
		display: block;
	}
	.q-x:hover {
		border-color: var(--danger, #e5484d);
		color: var(--danger, #e5484d);
	}
	@media (prefers-reduced-motion: reduce) {
		.q-btn,
		.q-x {
			transition: none;
		}
	}
	.quick-hint {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		max-width: min(22rem, calc(100vw - 2rem));
		margin: 0;
		padding: 0.5rem 0.6rem 0.5rem 0.85rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
		font-size: 0.9rem;
		line-height: 1.4;
	}
	.quick-hint .btn {
		flex: none;
	}
	@media (max-width: 640px) {
		.raised .quick-hint {
			margin-block-end: 3.6rem;
		}
	}
</style>
