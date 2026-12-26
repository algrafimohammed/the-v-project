<script lang="ts">
	import { onMount } from 'svelte';
	import { choices, CHOICES } from '#lib/choices.svelte.ts';

	/**
	 * TRIAL ONLY (see choices.svelte.ts): switches between the numbered looks in the running app, and copies the
	 * list of those showing. Goes with the looks not picked, before anything is merged.
	 */
	let open = $state(false);
	let copied = $state(false);
	let host: HTMLElement | undefined = $state();
	let hidden = $state(false);
	onMount(() => {
		choices.load();
		hidden = new URLSearchParams(location.search).has('nobar');
		const home = host?.parentElement;
		// Nothing outside an open window of the app can be pressed, so the switch goes into it, and back when it closes.
		const raise = () => {
			if (!host || !home) return;
			const at = [...document.querySelectorAll('dialog:modal')].at(-1) ?? home;
			if (host.parentElement === at) return;
			at.append(host);
			host.showPopover();
		};
		host?.showPopover();
		const seen = new MutationObserver((list) => list.some((x) => (x.target as HTMLElement).tagName === 'DIALOG') && raise());
		seen.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
		return () => seen.disconnect();
	});
	const copy = () =>
		navigator.clipboard.writeText(choices.list).then(() => {
			copied = true;
			setTimeout(() => (copied = false), 1800);
		});
</script>

<div class="trial" class:hidden popover="manual" bind:this={host} dir="ltr" lang="en">
	{#if open}
		<div class="list">
			<p><b>Looks to compare</b><button type="button" onclick={() => (open = false)} aria-label="Close">×</button></p>
			{#each CHOICES as c (c.key)}
				<div class="row">
					<span>{c.n}. {c.name}</span>
					<div>
						{#each c.of as v, i (v)}<button type="button" class:on={choices[c.key] === v} aria-pressed={choices[c.key] === v} title={c.names[i]} onclick={() => choices.set(c.key, v)}>{v === '0' ? 'Today' : `${c.n}${v}`}</button>{/each}
					</div>
					<small>{c.names[(c.of as readonly string[]).indexOf(choices[c.key])]}</small>
				</div>
			{/each}
			<button type="button" class="copy" onclick={copy}>{copied ? 'Copied' : `Copy: ${choices.list}`}</button>
		</div>
	{:else}
		<button type="button" class="pillx" onclick={() => (open = true)}>Looks</button>
	{/if}
</div>

<style>
	.trial {
		position: fixed;
		inset: 38% 0 auto auto;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: #111;
		font: 600 14px/1.35 system-ui, sans-serif;
		overflow: visible;
	}
	.hidden {
		display: none;
	}
	button {
		min-height: 34px;
		padding: 0 0.7rem;
		border: 0;
		border-radius: 999px;
		background: #fff;
		color: #111;
		font: inherit;
		cursor: pointer;
	}
	.pillx {
		min-height: 0;
		padding: 0.7rem 0.3rem;
		border-radius: 0.6rem 0 0 0.6rem;
		writing-mode: vertical-rl;
		background: #ffe14d;
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.5);
	}
	.list {
		width: min(24rem, calc(100vw - 1rem));
		position: fixed;
		inset: 1rem 0.5rem auto auto;
		max-height: calc(100dvh - 2rem);
		overflow-y: auto;
		padding: 0.7rem 0.9rem;
		border-radius: 1rem;
		background: #ffe14d;
		box-shadow: 0 8px 30px rgb(0 0 0 / 0.6);
	}
	p {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 0 0 0.3rem;
	}
	.row {
		padding-block: 0.35rem;
		border-block-start: 1px solid rgb(0 0 0 / 0.18);
	}
	.row div {
		display: flex;
		gap: 0.3rem;
		margin-block: 0.2rem;
	}
	.on {
		background: #111;
		color: #fff;
	}
	small {
		font-weight: 400;
	}
	.copy {
		width: 100%;
		margin-block-start: 0.4rem;
	}
</style>
