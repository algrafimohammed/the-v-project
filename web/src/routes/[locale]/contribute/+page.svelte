<script lang="ts">
	import { onMount } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { fill, LOCALES, LOCALE_DIR, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { CONTRIBUTE, type ContributeKind, type FormName } from '#lib/i18n-contribute.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { STEP_KINDS } from '#lib/etymology.ts';

	const base = siteBase();

	/**
	 * A preview of the contributions page, to try the forms before anything stands behind them: what is
	 * written lives only on the page while it is open. Nothing is kept on the device and nothing is sent.
	 */
	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
	const c = $derived(CONTRIBUTE[locale]);
	onMount(() => void dictionary.start(fetch, base));

	const KINDS: ContributeKind[] = ['meaning', 'etymology', 'form', 'example'];
	const FORMS: Record<Lang, FormName[]> = {
		ar: ['plural', 'dual', 'feminine', 'past', 'present', 'participle', 'masdar', 'spelling', 'other'],
		en: ['plural', 'past', 'participle', 'spelling', 'other'],
		it: ['plural', 'feminine', 'past', 'present', 'participle', 'spelling', 'other'],
		fa: ['plural', 'past', 'present', 'participle', 'masdar', 'spelling', 'other']
	};
	let kind = $state<ContributeKind>('meaning');
	let lang = $state<Lang>('ar');
	let word = $state('');
	let meaning = $state('');
	let pos = $state('noun');
	let uses = $state<string[]>(['everyday']);
	let field = $state('');
	let same = $state<Record<Lang, string>>({ ar: '', en: '', it: '', fa: '' });
	let steps = $state<{ form: string; lang: string; how: string; unsure: boolean }[]>([{ form: '', lang: '', how: 'inh', unsure: false }]);
	let form = $state('');
	let formKind = $state<FormName>('plural');
	let ipa = $state('');
	let sentence = $state('');
	let translation = $state('');
	let trLang = $state<Lang>('en');
	let source = $state<'book' | 'web' | 'own'>('book');
	let sourceText = $state('');
	let note = $state('');
	let sent = $state('');

	const tag = (cat: string, id: string) => dictionary.tags[cat]?.values[id]?.[locale] ?? id;
	const values = (cat: string) => Object.keys(dictionary.tags[cat]?.values ?? {});
	const filled = $derived(steps.filter((s) => s.form.trim()));
	const shown = $derived(!!word.trim() && (kind === 'meaning' ? !!meaning.trim() : kind === 'etymology' ? !!filled.length : kind === 'form' ? !!form.trim() : !!sentence.trim()));

	$effect(() => {
		// A form kind the chosen language doesn't have goes back to its first.
		if (!FORMS[lang].includes(formKind)) formKind = FORMS[lang][0];
	});
	$effect(() => {
		if (kind === 'etymology' && source === 'own') source = 'book';
	});
	function send(ev: SubmitEvent) {
		ev.preventDefault();
		sent = '';
		// Said again on every press, also to a screen reader.
		setTimeout(() => (sent = c.submitted), 50);
	}
</script>

<svelte:head>
	<title>{c.title} — {m.titleSuffix}</title>
	<meta name="description" content={c.intro} />
</svelte:head>

<h1>{c.title}</h1>
<p class="preview" role="note">{c.preview}</p>
<p>{c.intro}</p>

<div class="cols">
	<form onsubmit={send} novalidate>
		<fieldset class="kinds">
			<legend>{c.kindLabel}</legend>
			{#each KINDS as k (k)}
				<label class="kind">
					<input type="radio" name="kind" value={k} bind:group={kind} />
					<span class="k-name">{c.kinds[k].name}</span>
					<span class="k-about">{c.kinds[k].about}</span>
				</label>
			{/each}
		</fieldset>

		<div class="pair">
			<div class="row">
				<label class="field-label" for="c-lang">{c.lang}</label>
				<select id="c-lang" bind:value={lang}>{#each LOCALES as l (l)}<option value={l}>{m.langName[l]}</option>{/each}</select>
			</div>
			<div class="row wide">
				<label class="field-label" for="c-word">{c.word}</label>
				<input id="c-word" bind:value={word} {lang} dir={word ? 'auto' : LOCALE_DIR[lang]} autocomplete="off" />
			</div>
		</div>

		{#if kind === 'meaning'}
			<div class="row">
				<label class="field-label" for="c-meaning">{c.meaning}</label>
				<input id="c-meaning" bind:value={meaning} dir="auto" autocomplete="off" aria-describedby="c-meaning-h" />
				<p id="c-meaning-h" class="hint">{c.meaningHelp}</p>
			</div>
			<div class="pair">
				<div class="row">
					<label class="field-label" for="c-pos">{c.grammar}</label>
					<select id="c-pos" bind:value={pos}>{#each values('pos') as v (v)}<option value={v}>{tag('pos', v)}</option>{/each}</select>
				</div>
				<div class="row">
					<label class="field-label" for="c-field">{c.field}</label>
					<select id="c-field" bind:value={field}>
						<option value="">{c.noField}</option>
						{#each values('domain').map((v) => [v, tag('domain', v)]).sort((a, b) => a[1].localeCompare(b[1], locale)) as [v, name] (v)}<option value={v}>{name}</option>{/each}
					</select>
				</div>
			</div>
			<fieldset class="chips">
				<legend>{c.use}</legend>
				<p class="hint">{c.useHelp}</p>
				{#each values('usage') as v (v)}
					<label class="chip"><input type="checkbox" value={v} bind:group={uses} /> {tag('usage', v)}</label>
				{/each}
			</fieldset>
			<fieldset>
				<legend>{c.same}</legend>
				<p class="hint">{c.sameHelp}</p>
				<div class="same">
					{#each LOCALES.filter((l) => l !== lang) as l (l)}
						<label class="row"><span class="field-label">{m.langName[l]}</span><input bind:value={same[l]} lang={l} dir={same[l] ? 'auto' : LOCALE_DIR[l]} autocomplete="off" /></label>
					{/each}
				</div>
			</fieldset>
		{:else if kind === 'etymology'}
			<fieldset>
				<legend>{c.steps}</legend>
				<p class="hint">{c.stepsHelp}</p>
				<ol class="steps">
					{#each steps as s, i (i)}
						<li>
							<div class="s-head">
								<strong>{fill(c.stepNo, { n: num(locale, i + 1) })}</strong>
								{#if steps.length > 1}
									<button type="button" class="x" aria-label={fill(c.stepRemove, { n: num(locale, i + 1) })} title={fill(c.stepRemove, { n: num(locale, i + 1) })} onclick={() => (steps = steps.filter((_, j) => j !== i))}>
										<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v5.5M14 10.5v5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
									</button>
								{/if}
							</div>
							<div class="three">
								<label class="row"><span class="field-label">{c.stepForm}</span><input bind:value={s.form} dir="auto" autocomplete="off" /></label>
								<label class="row"><span class="field-label">{c.stepLang}</span><input bind:value={s.lang} dir="auto" autocomplete="off" /></label>
								<label class="row"><span class="field-label">{c.stepHow}</span><select bind:value={s.how}>{#each STEP_KINDS as k (k)}<option value={k}>{m.kinds[k].label}</option>{/each}</select></label>
							</div>
							<label class="check"><input type="checkbox" bind:checked={s.unsure} /> {c.stepUnsure}</label>
						</li>
					{/each}
				</ol>
				<button type="button" class="btn" onclick={() => (steps = [...steps, { form: '', lang: '', how: 'inh', unsure: false }])}>+ {c.stepAdd}</button>
			</fieldset>
		{:else if kind === 'form'}
			<div class="pair">
				<div class="row wide">
					<label class="field-label" for="c-form">{c.form}</label>
					<input id="c-form" bind:value={form} {lang} dir={form ? 'auto' : LOCALE_DIR[lang]} autocomplete="off" />
				</div>
				<div class="row">
					<label class="field-label" for="c-fkind">{c.formKind}</label>
					<select id="c-fkind" bind:value={formKind}>{#each FORMS[lang] as f (f)}<option value={f}>{c.forms[f]}</option>{/each}</select>
				</div>
			</div>
			<div class="row">
				<label class="field-label" for="c-ipa">{c.ipa}</label>
				<input id="c-ipa" bind:value={ipa} dir="ltr" autocomplete="off" aria-describedby="c-ipa-h" />
				<p id="c-ipa-h" class="hint">{c.ipaHelp}</p>
			</div>
		{:else}
			<div class="row">
				<label class="field-label" for="c-of">{c.ofMeaning}</label>
				<input id="c-of" bind:value={meaning} dir="auto" autocomplete="off" />
			</div>
			<div class="row">
				<label class="field-label" for="c-sent">{c.sentence}</label>
				<textarea id="c-sent" rows="2" bind:value={sentence} {lang} dir={sentence ? 'auto' : LOCALE_DIR[lang]}></textarea>
			</div>
			<div class="pair">
				<div class="row wide">
					<label class="field-label" for="c-tr">{c.translation}</label>
					<textarea id="c-tr" rows="2" bind:value={translation} dir="auto"></textarea>
				</div>
				<div class="row">
					<label class="field-label" for="c-trl">{c.translationLang}</label>
					<select id="c-trl" bind:value={trLang}>{#each LOCALES as l (l)}<option value={l}>{m.langName[l]}</option>{/each}</select>
				</div>
			</div>
		{/if}

		<fieldset class="chips">
			<legend>{c.source}</legend>
			{#if kind === 'etymology'}<p class="hint">{c.sourceHelp}</p>{/if}
			{#each ['book', 'web', 'own'] as const as s (s)}
				{#if s !== 'own' || kind !== 'etymology'}
					<label class="chip"><input type="radio" name="source" value={s} bind:group={source} /> {c.sources[s]}</label>
				{/if}
			{/each}
			{#if source !== 'own'}
				<label class="row src"><span class="field-label">{source === 'book' ? c.sourceTitle : c.sourceLink}</span><input bind:value={sourceText} dir={source === 'web' ? 'ltr' : 'auto'} autocomplete="off" /></label>
			{/if}
		</fieldset>
		<div class="row">
			<label class="field-label" for="c-note">{c.note}</label>
			<textarea id="c-note" rows="2" bind:value={note} dir="auto"></textarea>
		</div>
		<p><button type="submit" class="btn btn-primary">{c.submit}</button></p>
		<p class="sent" role="status">{sent}</p>
	</form>

	<div class="side">
		<section class="card" aria-labelledby="c-look">
			<h2 id="c-look">{c.look}</h2>
			{#if shown}
				<p class="big"><bdi {lang} dir="auto">{word}</bdi> <span class="muted">{m.langName[lang]}</span></p>
				{#if kind === 'meaning'}
					<p dir="auto">{meaning}</p>
					<p class="tags">
						<span class="tag">{tag('pos', pos)}</span>{#each uses as u (u)}<span class="tag">{tag('usage', u)}</span>{/each}{#if field}<span class="tag">{tag('domain', field)}</span>{/if}<span class="tag src">{tag('source', 'user')}</span>
					</p>
					{#each LOCALES.filter((l) => l !== lang && same[l].trim()) as l (l)}
						<p class="muted">{m.langName[l]}: <bdi lang={l}>{same[l]}</bdi></p>
					{/each}
				{:else if kind === 'etymology'}
					<ol class="chain">
						{#each filled as s, i (i)}
							<li class:unsure={s.unsure}>
								<span class="how">{m.kinds[s.how as keyof typeof m.kinds].label}{s.unsure ? ` · ${m.etyUncertain}` : ''}</span>
								<span class="step" class:old={i === filled.length - 1}><bdi dir="auto">{s.form}</bdi>{#if s.lang}<small>{s.lang}</small>{/if}{#if i === filled.length - 1}<small>{c.oldest}</small>{/if}</span>
							</li>
						{/each}
					</ol>
				{:else if kind === 'form'}
					<p><span class="muted">{c.forms[formKind]}:</span> <bdi {lang} class="big">{form}</bdi></p>
					{#if ipa}<p class="muted" dir="ltr">{ipa}</p>{/if}
				{:else}
					{#if meaning}<p class="muted" dir="auto">{meaning}</p>{/if}
					<p {lang} dir="auto">{sentence}</p>
					{#if translation}<p lang={trLang} dir="auto" class="muted">{translation}</p>{/if}
				{/if}
			{:else}
				<p class="muted">{c.lookEmpty}</p>
			{/if}
		</section>
		<section class="card" aria-labelledby="c-after">
			<h2 id="c-after">{c.after}</h2>
			<ol>{#each c.afterSteps as s, i (i)}<li>{s}</li>{/each}</ol>
		</section>
		<section class="card" aria-labelledby="c-mine">
			<h2 id="c-mine">{c.mine}</h2>
			<p class="muted small">{c.mineNote}</p>
			<ul class="mine">{#each c.sample as s (s.what)}<li><bdi dir={LOCALE_DIR[locale]}>{s.what}</bdi> <span class="tag">{s.state}</span></li>{/each}</ul>
		</section>
	</div>
</div>
<p><a href="{base}/{locale}/about/">{c.back}</a></p>

<style>
	.preview {
		padding: 0.7rem 0.9rem;
		border-inline-start: 4px solid var(--note-border);
		border-radius: var(--radius);
		background: var(--note-bg);
		font-weight: 600;
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: 1.5rem;
		align-items: start;
		max-width: 68rem;
	}
	.cols > form {
		grid-column: span 1;
	}
	@media (min-width: 1100px) {
		.cols {
			grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
		}
	}
	fieldset {
		margin: 0 0 1.1rem;
		padding: 0;
		border: 0;
		min-width: 0;
	}
	legend {
		padding: 0;
		margin-block-end: 0.35rem;
		font-weight: 650;
	}
	.kinds {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
		gap: 0.5rem;
	}
	.kind {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.1rem 0.6rem;
		align-items: center;
		padding: 0.6rem 0.8rem;
		border: 2px solid var(--border);
		border-radius: var(--radius);
		cursor: pointer;
	}
	.kind:has(input:checked) {
		border-color: var(--accent);
		background: var(--surface);
	}
	.kind:has(input:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.k-name {
		font-weight: 650;
	}
	.k-about {
		grid-column: 2;
		color: var(--muted);
		font-size: 0.88rem;
	}
	.kind input,
	.chip input,
	.check input {
		width: 1.1rem;
		height: 1.1rem;
		accent-color: var(--accent);
	}
	.row {
		display: grid;
		gap: 0.25rem;
		align-content: start;
		margin-block-end: 0.9rem;
	}
	.pair,
	.three,
	.same {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.75rem;
	}
	.pair > *,
	.three > *,
	.same > * {
		flex: 1 1 9rem;
		min-width: 0;
	}
	.pair > .wide {
		flex: 2 1 14rem;
	}
	.row input,
	.row select,
	.row textarea {
		width: 100%;
		min-height: 46px;
		padding: 0.5rem 0.75rem;
		border: 2px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
	}
	.hint {
		margin: 0 0 0.4rem;
	}
	.chips {
		display: flow-root;
	}
	.chips .chip {
		display: inline-flex;
		background: transparent;
		font-size: 0.95rem;
		align-items: center;
		gap: 0.45rem;
		min-height: 40px;
		margin: 0 0.4rem 0.4rem 0;
		padding: 0 0.8rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		cursor: pointer;
	}
	.row.src {
		margin-block-start: 0.4rem;
	}
	.steps {
		display: grid;
		gap: 0.75rem;
		margin: 0 0 0.75rem;
		padding: 0;
		list-style: none;
	}
	.steps li {
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
	}
	.s-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 36px;
	}
	.x {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--muted);
		cursor: pointer;
	}
	.x:hover {
		background: var(--chip-bg);
		color: var(--text);
	}
	.check {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}
	.sent {
		min-height: 1.6em;
		font-weight: 650;
	}
	.side {
		display: grid;
		gap: 1rem;
	}
	.card {
		padding: 0.9rem 1.1rem;
		border: 1px solid var(--border);
		border-radius: calc(var(--radius) * 1.5);
		background: var(--surface);
	}
	.card h2 {
		margin: 0 0 0.5rem;
		font-size: 1.05rem;
	}
	.card p {
		margin: 0.25rem 0;
	}
	.card ol:not(.chain) {
		margin: 0;
		padding-inline-start: 1.2rem;
	}
	.card li + li {
		margin-block-start: 0.3rem;
	}
	.big {
		font-size: 1.35rem;
		font-weight: 700;
	}
	.big .muted {
		font-size: 0.9rem;
		font-weight: 400;
	}
	.small {
		font-size: 0.88rem;
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.tag {
		padding: 0.1rem 0.6rem;
		border-radius: 999px;
		background: var(--chip-bg);
		font-size: 0.85rem;
	}
	.tag.src {
		margin: 0;
		border: 1px dashed var(--border);
		background: none;
	}
	.chain {
		display: grid;
		gap: 0.2rem;
		margin: 0.4rem 0 0;
		padding: 0;
		list-style: none;
	}
	.chain li {
		display: grid;
		justify-items: start;
		gap: 0.2rem;
	}
	.how {
		margin-inline-start: 1rem;
		padding-inline-start: 0.7rem;
		border-inline-start: 2px solid var(--muted);
		color: var(--muted);
		font-size: 0.85rem;
		line-height: 1.9;
	}
	.unsure .how {
		border-inline-start: 2px dashed var(--ety-unsure);
	}
	.step {
		display: inline-flex;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.25rem 0.8rem;
		border: 1.5px solid var(--border);
		border-radius: 999px;
		font-weight: 650;
	}
	.step small {
		color: var(--muted);
		font-weight: 400;
	}
	.step.old {
		border-color: var(--ety-root);
		background: var(--ety-root-bg);
	}
	.mine {
		display: grid;
		gap: 0.4rem;
		margin: 0.5rem 0 0;
		padding: 0;
		list-style: none;
	}
	.mine li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.3rem;
	}
</style>
