<script lang="ts">
	import { tick } from 'svelte';
	import { version } from '$app/env';
	import { siteBase } from '#lib/base.ts';
	import { LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { REPORT_TEXT, type Unsent } from '#lib/i18n-report.ts';
	import { REPORT_DETAILS, REPORT_KINDS, REPORT_MAX, REPORT_PATH, type Details, type ReportKind } from '#lib/report.ts';
	import { detailsHere } from '#lib/report-details.ts';

	const base = siteBase();

	/**
	 * The box for reporting a problem or sending a comment. It shows everything that goes with the report
	 * before it is sent, and keeps what the person wrote on the device until it has arrived.
	 */
	let { locale, dataVersion, onclosed }: { locale: Locale; dataVersion: string; /** Puts focus back where it belongs once the box closes. */ onclosed: () => void } = $props();
	const m = $derived(t(locale));
	const r = $derived(REPORT_TEXT[locale]);
	const dir = $derived(LOCALE_DIR[locale]);

	const DRAFT = 'report-draft';
	/** How long to wait for an answer, in milliseconds. */
	const PATIENCE = 20_000;

	let dialog: HTMLDialogElement | undefined = $state();
	let field: HTMLTextAreaElement | undefined = $state();
	let done: HTMLElement | undefined = $state();
	/** The page as it was when the box opened: what goes with the report. */
	let details = $state<Details | null>(null);
	let kind = $state<ReportKind>('problem');
	let text = $state('');
	/** A field no person sees or fills in: see readReport. */
	let more = $state('');
	let step = $state<'writing' | 'sending' | 'sent'>('writing');
	let problem = $state<Unsent | 'empty' | ''>('');

	export async function open() {
		// One sent just before the box was closed may still be on its way, or have an answer the person hasn't seen.
		if (step === 'writing') {
			details = detailsHere(version, dataVersion);
			if (problem === 'empty') problem = '';
			more = '';
			if (!text) restore();
		}
		dialog?.showModal();
		await tick();
		(step === 'sent' ? done : field)?.focus();
	}
	const close = () => dialog?.close();
	function onclose() {
		if (step === 'sent') step = 'writing';
		onclosed();
	}

	function restore() {
		try {
			const kept = JSON.parse(localStorage.getItem(DRAFT) ?? 'null') as { kind?: unknown; text?: unknown } | null;
			if (typeof kept?.text !== 'string') return;
			text = kept.text.slice(0, REPORT_MAX.text);
			kind = REPORT_KINDS.find((k) => k === kept.kind) ?? 'problem';
		} catch {
			/* nothing kept, or private mode */
		}
	}
	function keep() {
		if (problem === 'empty') problem = '';
		try {
			if (text.trim()) localStorage.setItem(DRAFT, JSON.stringify({ kind, text }));
			else localStorage.removeItem(DRAFT);
		} catch {
			/* private mode: it stays in the box while the app is open */
		}
	}

	/** Sends it, and says what stopped it if something did. */
	async function post(): Promise<Unsent | ''> {
		if (!navigator.onLine) return 'offline';
		try {
			const res = await fetch(base + REPORT_PATH, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ kind, text: text.trim(), ...details, more }),
				signal: AbortSignal.timeout(PATIENCE)
			});
			return res.status === 201 ? '' : res.status === 429 ? 'busy' : 'failed';
		} catch (e) {
			return !navigator.onLine ? 'offline' : (e as Error).name === 'TimeoutError' ? 'silent' : 'failed';
		}
	}

	async function send(ev: SubmitEvent) {
		ev.preventDefault();
		if (step !== 'writing') return;
		problem = '';
		if (!text.trim()) {
			// Said again on every press, also by a screen reader.
			await tick();
			problem = 'empty';
			field?.focus();
			return;
		}
		keep();
		step = 'sending';
		const stopped = await post();
		if (stopped) {
			step = 'writing';
			problem = stopped;
			return;
		}
		step = 'sent';
		text = '';
		kind = 'problem';
		keep();
		await tick();
		if (dialog?.open) done?.focus();
	}
</script>

<dialog bind:this={dialog} aria-labelledby="report-title" {dir} {onclose} onclick={(ev) => ev.target === dialog && close()}>
	{#if details}
		<div class="inner">
			<div class="top">
				<h2 id="report-title">{r.title}</h2>
				<button type="button" class="icon-btn" aria-label={m.close} onclick={close}>
					<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
						<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
					</svg>
				</button>
			</div>
			{#if step === 'sent'}
				<div class="done" tabindex="-1" bind:this={done}>
					<p class="big">{r.sent}</p>
					<p>{r.thanks}</p>
				</div>
				<div class="acts"><button type="button" class="btn btn-primary" onclick={close}>{m.close}</button></div>
			{:else}
				<form onsubmit={send} novalidate>
					<div class="scroll">
						<!-- What is written stays as it was sent until the answer comes. -->
						<fieldset class="kinds" disabled={step === 'sending'}>
							<legend class="field-label">{r.kindLabel}</legend>
							{#each REPORT_KINDS as k (k)}
								<label class:on={kind === k}><input type="radio" name="report-kind" value={k} bind:group={kind} onchange={keep} /><span>{r.kinds[k]}</span></label>
							{/each}
						</fieldset>
						<label class="field-label" for="report-text">{r.ask[kind]}</label>
						<textarea
							id="report-text"
							rows="4"
							dir="auto"
							maxlength={REPORT_MAX.text}
							bind:this={field}
							bind:value={text}
							oninput={keep}
							readonly={step === 'sending'}
							required
							aria-invalid={problem === 'empty' ? 'true' : undefined}
							aria-describedby={problem === 'empty' ? 'report-problem report-help' : 'report-help'}></textarea>
						<p class="hint" id="report-help">{r.help}</p>
						<div class="more" aria-hidden="true"><input name="more" tabindex="-1" autocomplete="off" bind:value={more} /></div>

						<h3>{r.goes}</h3>
						<dl>
							{#each REPORT_DETAILS as d (d)}
								<div>
									<dt>{r.details[d]}</dt>
									<dd><bdi>{details[d] || r.none}</bdi></dd>
								</div>
							{/each}
						</dl>
						<p class="hint">{r.where}</p>
					</div>

					<!-- Always in view, however small the screen is. -->
					<div class="foot">
						<p class="problem" id="report-problem" role="alert">{problem === 'empty' ? r.empty : problem ? r.unsent[problem] : ''}</p>
						<div class="acts">
							<button type="button" class="btn" onclick={close}>{r.cancel}</button>
							<button type="submit" class="btn btn-primary" aria-disabled={step === 'sending'}>{step === 'sending' ? r.sending : r.send}</button>
						</div>
					</div>
				</form>
			{/if}
		</div>
	{/if}
</dialog>

<style>
	dialog {
		width: min(34rem, calc(100vw - 1.5rem));
		max-height: calc(100dvh - 1.5rem);
		padding: 0;
		border: 2px solid var(--border);
		border-radius: calc(var(--radius) * 1.5);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 18px 50px rgb(0 0 0 / 0.3);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}
	.inner,
	form {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
	.inner {
		padding-block: 1rem 1.1rem;
	}
	.top,
	.scroll,
	.foot,
	.done,
	.inner > .acts {
		padding-inline: 1.25rem;
	}
	.scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		/* Room for the ring around the first thing in it. */
		padding-block: 0.25rem 0.75rem;
	}
	.foot {
		padding-block-start: 0.75rem;
		border-block-start: 1px solid var(--hairline);
	}
	.top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		margin-block-end: 0.4rem;
	}
	h2 {
		margin: 0;
		padding-block-start: 0.35rem;
		font-size: 1.2rem;
	}
	h3 {
		margin: 1rem 0 0.4rem;
		font-size: 1rem;
	}
	.icon-btn {
		display: grid;
		place-items: center;
		flex: none;
		width: 40px;
		height: 40px;
		border: 0;
		border-radius: var(--radius);
		background: transparent;
		cursor: pointer;
	}
	.icon-btn:hover {
		background: var(--chip-bg);
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0 0 0.9rem;
		padding: 0;
		border: 0;
		min-width: 0;
	}
	.kinds legend {
		padding: 0;
	}
	.kinds label {
		position: relative;
		display: inline-flex;
		align-items: center;
		min-height: 40px;
		padding: 0 0.9rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		color: var(--muted);
		cursor: pointer;
	}
	.kinds input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	.kinds label.on {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 22%, transparent);
		color: var(--text);
		font-weight: 600;
	}
	.kinds label:has(input:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	textarea {
		display: block;
		width: 100%;
		min-height: 5.5rem;
		padding: 0.5rem 0.75rem;
		border: 2px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: inherit;
		font: inherit;
		resize: vertical;
	}
	/* Out of sight and out of reach, for people and screen readers alike. */
	.more {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	dl {
		margin: 0 0 0.6rem;
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
		background: var(--surface-2);
		font-size: 0.92rem;
	}
	dl div + div {
		margin-block-start: 0.3rem;
	}
	/* Name and value side by side where there is room. */
	@media (min-width: 540px) {
		dl div {
			display: grid;
			grid-template-columns: 10rem minmax(0, 1fr);
			gap: 0.75rem;
			align-items: baseline;
		}
	}
	dt {
		color: var(--muted);
		font-size: 0.88em;
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.hint {
		max-width: none;
	}
	.problem {
		max-width: none;
		margin: 0 0 0.75rem;
		padding-inline-start: 0.75rem;
		border-inline-start: 4px solid var(--note-border);
		font-weight: 600;
	}
	.problem:empty {
		margin: 0;
		border: 0;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.6rem;
	}
	[aria-disabled='true'] {
		opacity: 0.75;
		cursor: progress;
	}
	.done {
		margin-block-end: 1rem;
	}
	.done:focus {
		outline: none;
	}
	.done p {
		margin: 0;
	}
	.big {
		font-size: 1.15rem;
		font-weight: 700;
	}
</style>
