<script lang="ts">
	import { onMount } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { AUTONYM, LOCALES, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { prefs } from '#lib/prefs.svelte.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';

	const base = siteBase();

	/** The languages the person uses, and which are downloaded: a tab of the settings, and a page of its own. */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	let used = $state<number | null>(null);
	let said = $state('');

	async function refreshUsage() {
		const u = await dictionary.usage();
		used = u ? u.usage : null;
	}
	onMount(() => {
		prefs.load();
		dictionary.start(fetch, base).then(refreshUsage);
	});

	// What the site uses on the device changes as downloads finish.
	const dbs = $derived(LOCALES.map((l) => dictionary.langs[l].db).join());
	$effect(() => {
		void dbs;
		if (dictionary.ready) refreshUsage();
	});

	function toggle(l: Lang) {
		prefs.toggleLang(l);
		// A language saved here is one the person uses: its data starts downloading.
		if (prefs.saved.includes(l)) dictionary.use(l, true);
	}
	async function get(l: Lang, kind: 'core' | 'full') {
		said = '';
		await dictionary.download(l, kind);
		refreshUsage();
	}
	/** The language that couldn't be removed when it was last asked for. */
	let stays = $state<Lang | null>(null);
	async function drop(l: Lang) {
		said = '';
		stays = null;
		try {
			await dictionary.remove(l);
			said = m.dlRemoved(m.langName[l]);
		} catch {
			stays = l;
		} finally {
			refreshUsage();
		}
	}
	const files = (l: Lang) => dictionary.manifest?.languages[l];
	/** What a button shows comes first in its spoken name, so that "click 13 MB" finds it; then what it does. */
	const named = (shown: string, does: string) => `${shown}: ${does.replace(/ \([^()]*\)$/, '')}`;
</script>

{#snippet down()}
	<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
{/snippet}

<p>{m.languagesIntro}</p>

<fieldset class="langs">
	<legend class="sr-only">{m.languagesTitle}</legend>
	{#each LOCALES as l (l)}
		<label class="lang" class:on={prefs.saved.includes(l)} style="--c: var(--l-{l})">
			<input type="checkbox" checked={prefs.saved.includes(l)} onchange={() => toggle(l)} />
			<span class="name">{m.langName[l]}</span>
			{#if AUTONYM[l] !== m.langName[l]}<span class="auto muted" lang={l}>{AUTONYM[l]}</span>{/if}
		</label>
	{/each}
</fieldset>

<div class="status">
	<p role="status">{prefs.saved.length ? m.languagesSaved(prefs.saved.length) : m.languagesNone}</p>
	{#if prefs.saved.length}
		<button type="button" class="btn" onclick={() => prefs.clearLangs()}>{m.clearSaved}</button>
	{/if}
</div>

<section class="downloads" aria-labelledby="dl-title">
	<h2 id="dl-title">{m.downloadsTitle}</h2>
	<p>{m.downloadsIntro}</p>
	{#if dictionary.ready && !dictionary.persistent}<p class="note">{m.dlNoStorage}</p>{/if}
	<ul class="dl-list still">
		{#each LOCALES as l (l)}
			{@const st = dictionary.langs[l]}
			{@const f = files(l)}
			<li class="dl" style="--c: var(--l-{l})" aria-labelledby="dl-{l}">
				<h3 id="dl-{l}">{m.langName[l]}</h3>
				<p class="muted">
					{#if st.db === 'full'}{m.dlFull(num(locale, f?.entries ?? 0))}{:else if st.db === 'core'}{m.dlCore(num(locale, f?.core_entries ?? 0))}{:else}{m.dlNone}{/if}
					{#if st.memory}{' '}{m.dlMemory}{/if}
					{#if st.stale}{' '}{m.dlStale}{/if}
				</p>
				{#if st.busy}
					{@const part = st.busy.kind === 'full' ? m.dlFullPart : m.dlCorePart}
					{@const text = m.dlProgress(part, m.mb(st.busy.loaded), m.mb(st.busy.total))}
					<progress max={st.busy.total} value={st.busy.loaded} aria-label={text}></progress>
					<p class="small" aria-hidden="true">{text}</p>
				{/if}
				{#if st.error}<p class="err" role="alert">{m.dlError(st.error)}</p>{/if}
				{#if stays === l}<p class="err" role="alert">{m.dlNotRemoved(m.langName[l])}</p>{/if}
				{#if f && dictionary.ready && !st.busy}
					<div class="dl-actions">
						{#if st.db !== 'full' && dictionary.persistent}
							<button type="button" class="btn dl-btn" aria-label={named(m.dlSize(m.mb(dictionary.size(l, 'full'))), m.dlGetFull(m.mb(dictionary.size(l, 'full'))))} title={m.dlGetFull(m.mb(dictionary.size(l, 'full')))} onclick={() => get(l, 'full')}>{@render down()}<span>{m.dlSize(m.mb(dictionary.size(l, 'full')))}</span></button>
						{:else if st.stale}
							<button type="button" class="btn" onclick={() => get(l, 'full')}>{m.dlUpdate}</button>
						{/if}
						{#if st.db === 'none'}
							<button type="button" class="btn dl-btn" aria-label={named(`${m.dlSize(m.mb(dictionary.size(l, 'core')))} · ${m.dlCommonOnly}`, m.dlGetCore(m.mb(dictionary.size(l, 'core'))))} title={m.dlGetCore(m.mb(dictionary.size(l, 'core')))} onclick={() => get(l, 'core')}>{@render down()}<span>{m.dlSize(m.mb(dictionary.size(l, 'core')))} · {m.dlCommonOnly}</span></button>
						{:else if !st.memory}
							<button type="button" class="btn quiet dl-btn" aria-label="{m.dlRemove}: {m.langName[l]}" title={m.dlRemove} onclick={() => drop(l)}>
								<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v5.5M14 10.5v5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
							</button>
						{/if}
					</div>
				{/if}
			</li>
		{/each}
	</ul>
	<label class="ondata">
		<input type="checkbox" checked={dictionary.fullOnData} onchange={(e) => dictionary.setFullOnData(e.currentTarget.checked)} aria-describedby="ondata-help" />
		<span>{m.dlOnData}</span>
	</label>
	<p id="ondata-help" class="muted small">{m.dlOnDataHelp}</p>
	{#if used !== null}<p class="muted small">{m.dlUsage(m.mb(used))}</p>{/if}
	<p class="sr-only" aria-live="polite">{said}</p>
</section>

<style>
	.downloads {
		margin-block-start: 2rem;
		max-width: 56rem;
	}
	.dl-list {
		list-style: none;
		margin: 1rem 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
		gap: 0.75rem;
	}
	.dl {
		padding: 0.75rem 1rem;
		border: 1px solid color-mix(in srgb, var(--c) 55%, transparent);
		border-radius: var(--radius);
	}
	.dl h3 {
		margin: 0 0 0.25rem;
		font-size: 1.05rem;
	}
	.dl p {
		margin: 0.2rem 0;
	}
	.dl progress {
		width: 100%;
		height: 0.75rem;
		accent-color: var(--accent);
	}
	.dl-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.dl-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.btn.quiet {
		background: transparent;
	}
	.err {
		padding: 0.4rem 0.6rem;
		border-inline-start: 4px solid var(--note-border);
		background: var(--note-bg);
	}
	.note {
		padding: 0.5rem 0.75rem;
		border-inline-start: 4px solid var(--note-border);
		background: var(--note-bg);
	}
	.ondata {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 44px;
		font-weight: 600;
		cursor: pointer;
	}
	.ondata input {
		width: 1.15rem;
		height: 1.15rem;
		accent-color: var(--accent);
	}
	.small {
		font-size: 0.88rem;
	}
	.langs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
		gap: 0.5rem;
		margin: 1rem 0;
		padding: 0;
		border: 0;
		max-width: 56rem;
	}
	.lang {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 48px;
		padding: 0.5rem 0.8rem;
		border: 2px solid var(--border);
		border-radius: var(--radius);
		cursor: pointer;
		font-weight: 600;
	}
	.lang.on {
		border-color: var(--c);
		background: color-mix(in srgb, var(--c) 12%, transparent);
	}
	.lang input {
		width: 1.15rem;
		height: 1.15rem;
		accent-color: var(--c);
	}
	.auto {
		margin-inline-start: auto;
		font-weight: 500;
	}
	.status {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
</style>
