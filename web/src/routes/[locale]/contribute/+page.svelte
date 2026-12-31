<script lang="ts">
	import { onMount } from 'svelte';
	import { boundsOf, firstView, HEAD, type Disc, type Head, type Laid, type Link, type Sheet } from '#lib/circle-canvas.ts';
	import { CIRCLE_CANVAS } from '#lib/i18n-circle-canvas.ts';
	import CanvasTitle from '#lib/components/CanvasTitle.svelte';
	import CircleCanvas, { type CanvasItem } from '#lib/components/CircleCanvas.svelte';
	import { siteBase } from '#lib/base.ts';
	import { fill, LOCALES, LOCALE_DIR, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { CONTRIBUTE, type ContributeKind, type FormName } from '#lib/i18n-contribute.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { STEP_KINDS } from '#lib/etymology.ts';

	const base = siteBase();

	/**
	 * A preview of the contributions page, on a canvas: a circle for each kind of thing to add, three notes to fill in
	 * one after the other, and circles for how it will look and what happens then. It is there to try before anything stands behind it: what is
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
	let remark = $state('');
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

	/* ---- The canvas ---- */
	const w = $derived(CIRCLE_CANVAS[locale]);
	const rtl = $derived(LOCALE_DIR[locale] === 'rtl');
	/** An etymology is drawn as it is on a tree: the word, and each older form after it. */
	const chain = $derived(kind === 'etymology' && shown ? filled : []);
	const items = $derived<Record<string, CanvasItem>>({
		...Object.fromEntries(KINDS.map((k): [string, CanvasItem] => [k, { name: c.kinds[k].name, c: 'var(--a)', act: 'pick', on: kind === k }])),
		preview: { name: c.title, c: 'var(--both)', act: 'note' },
		step1: { name: w.step1, c: 'var(--a)', act: 'note' },
		step2: { name: c.kinds[kind].name, c: 'var(--a)', act: 'note' },
		step3: { name: w.step3, c: 'var(--a)', act: 'note' },
		look: { name: shown ? `${c.look}: ${word}` : c.look, c: `var(--l-${lang})`, act: 'note', on: shown, dashed: !shown },
		...Object.fromEntries(chain.map((s, i): [string, CanvasItem] => [`old${i}`, { name: s.form, c: i === chain.length - 1 ? 'var(--ety-root)' : `var(--l-${lang})`, act: 'note', note: 'look' }])),
		...Object.fromEntries(c.afterSteps.map((s, i): [string, CanvasItem] => [`after${i}`, { name: s, c: 'var(--both)', act: 'note' }])),
		...Object.fromEntries(c.sample.map((s, i): [string, CanvasItem] => [`mine${i}`, { name: `${s.what}, ${s.state}`, c: 'var(--l-it)', act: 'note', note: 'mine', on: false, dashed: true }]))
	});
	function layout(W: number, H: number, hs: Record<string, number>): Laid {
		const o = rtl ? -1 : 1;
		const discs: Disc[] = [];
		const heads: Head[] = [];
		const sheets: Sheet[] = [];
		const links: Link[] = [{ from: 'step1', to: 'step2', kind: 'arrow' }, { from: 'step2', to: 'step3', kind: 'arrow' }];
		const wide = W > 940;
		const h = (k: string, est: number) => hs[k] ?? est;
		const head = (key: string, text: string, x: number, y: number) => heads.push({ key: `h:${key}`, text, x, y: y + HEAD / 2, w: Math.min(W, [...text].length * 10 + 16), h: HEAD });
		/** A row of circles after a point, or around one. */
		const row = (keys: string[], r: number, gap: number, cx: number, y: number) => keys.forEach((key, i) => discs.push({ key, x: cx + o * (i - (keys.length - 1) / 2) * (2 * r + gap), y: y + r, r }));
		const after = c.afterSteps.map((_, i) => `after${i}`);
		const mine = c.sample.map((_, i) => `mine${i}`);
		for (let i = 1; i < after.length; i++) links.push({ from: after[i - 1], to: after[i], kind: 'arrow' });
		const old = chain.map((_, i) => `old${i}`);
		old.forEach((key, i) => links.push({ from: i ? old[i - 1] : 'look', to: key, kind: 'arrow', label: m.kinds[chain[i].how as keyof typeof m.kinds].label, unsure: chain[i].unsure, c: 'var(--muted)' }));
		let y = 0;
		if (wide) {
			const full = Math.min(W, 1180);
			const x0 = -full / 2;
			const ph = h('preview', 120);
			const r = 56;
			const pw = Math.min(380, full - 4 * (2 * r + 16) - 30);
			sheets.push({ key: 'preview', x: o * (x0 + pw / 2), y: Math.max(ph, HEAD + 6 + 2 * r) / 2, w: pw, h: ph });
			const kx = o * (x0 + pw + 30 + (full - pw - 30) / 2);
			head('kinds', w.chooseKind, kx, 0);
			row(KINDS, r, 16, kx, HEAD + 6);
			y = Math.max(ph, HEAD + 6 + 2 * r) + 26;
			const gap = 46;
			const side = (full - 2 * gap) * 0.29;
			const mid = full - 2 * gap - 2 * side;
			const [h1, h2, h3] = [h('step1', 210), h('step2', 420), h('step3', 330)];
			sheets.push({ key: 'step1', x: o * (x0 + side / 2), y: y + h1 / 2, w: side, h: h1 }, { key: 'step2', x: 0, y: y + h2 / 2, w: mid, h: h2 }, { key: 'step3', x: -o * (x0 + side / 2), y: y + h3 / 2, w: side, h: h3 });
			// How it looks stands under the word, where the first note leaves room.
			const lr = Math.min(88, side / 2);
			const ly = y + h1 + 26;
			head('look', c.look, o * (x0 + side / 2), ly);
			discs.push({ key: 'look', x: o * (x0 + side / 2), y: ly + HEAD + 6 + lr, r: lr });
			y = Math.max(y + Math.max(h2, h3), ly + HEAD + 6 + 2 * lr) + 26;
			if (old.length) {
				old.forEach((key, i) => discs.push({ key, x: o * (x0 + side / 2 + (i + 1) * 250), y: y + 50, r: 50 }));
				y += 126;
			}
			const ar = Math.min(78, (full - 60 - 2 * 34 - 3 * 100) / 6 - 8);
			const aw = 6 * ar + 68;
			head('after', c.after, o * (x0 + aw / 2), y);
			row(after, ar, 34, o * (x0 + aw / 2), y + HEAD + 6);
			const mx = o * (x0 + aw + 40 + (full - aw - 40) / 2);
			head('mine', c.mine, mx, y);
			row(mine, Math.min(62, (full - aw - 40 - 28) / 6), 14, mx, y + HEAD + 6 + ar - 62);
		} else {
			const put = (key: string, est: number) => {
				const at = h(key, est);
				sheets.push({ key, x: 0, y: y + at / 2, w: Math.min(W, 520), h: at });
				y += at + 34;
			};
			put('preview', 130);
			head('kinds', w.chooseKind, 0, y);
			const r = Math.min(62, (W - 16) / 4);
			row(KINDS.slice(0, 2), r, 16, 0, y + HEAD + 6);
			row(KINDS.slice(2), r, 16, 0, y + HEAD + 6 + 2 * r + 14);
			y += HEAD + 6 + 4 * r + 14 + 24;
			put('step1', 210);
			put('step2', 480);
			put('step3', 330);
			head('look', c.look, 0, y);
			discs.push({ key: 'look', x: 0, y: y + HEAD + 6 + 92, r: 92 });
			y += HEAD + 6 + 184 + (old.length ? 60 : 24);
			for (const key of old) {
				discs.push({ key, x: 0, y: y + 48, r: 48 });
				y += 96 + 60;
			}
			head('after', c.after, 0, y);
			y += HEAD + 6;
			for (const key of after) {
				discs.push({ key, x: 0, y: y + 80, r: 80 });
				y += 160 + 34;
			}
			head('mine', c.mine, 0, y);
			row(mine, Math.min(56, (W - 28) / 6), 14, 0, y + HEAD + 6);
		}
		return { discs, heads, sheets, links, bounds: firstView(boundsOf([...discs, ...heads, ...sheets]), W, H) };
	}
</script>

<svelte:head>
	<title>{c.title} — {m.titleSuffix}</title>
	<meta name="description" content={c.intro} />
</svelte:head>

{#snippet circle(key: string, D: number, _open: boolean)}
	{#if (KINDS as string[]).includes(key)}
		<b style="font-size: {Math.max(11.5, D * 0.125)}px; width: {D * 0.8}px">{c.kinds[key as ContributeKind].name}</b>
		{#if D >= 108}<span class="muted" style="font-size: {Math.max(10.5, D * 0.095)}px; width: {D * 0.82}px">{c.kinds[key as ContributeKind].about}</span>{/if}
	{:else if key === 'look'}
		{#if shown}
			<b class="big"><bdi {lang} dir="auto">{word}</bdi></b><span class="muted">{m.langName[lang]}</span>
			{#if kind === 'meaning'}<span class="says" dir="auto" style="width: {D * 0.8}px">{meaning}</span>
			{:else if kind === 'form'}<span class="says"><bdi {lang}>{form}</bdi></span><span class="muted">{c.forms[formKind]}</span>
			{:else if kind === 'example'}<span class="says" {lang} dir="auto" style="width: {D * 0.82}px">{sentence}</span>{/if}
		{:else}<span class="muted" style="width: {D * 0.74}px">{c.lookEmpty}</span>{/if}
	{:else if key.startsWith('old')}
		{@const s = chain[+key.slice(3)]}
		<b dir="auto">{s.form}</b>{#if s.lang}<span class="muted">{s.lang}</span>{/if}{#if +key.slice(3) === chain.length - 1}<span class="muted">{c.oldest}</span>{/if}
	{:else if key.startsWith('after')}
		<b class="no">{num(locale, +key.slice(5) + 1)}</b>{#if D >= 120}<span class="says" style="font-size: {Math.max(11, D * 0.077)}px; width: {D * 0.8}px">{c.afterSteps[+key.slice(5)]}</span>{/if}
	{:else}
		{@const s = c.sample[+key.slice(4)]}
		<bdi class="says" dir={LOCALE_DIR[locale]} style="width: {D * 0.82}px; font-size: {Math.max(11, D * 0.105)}px">{s.what}</bdi><span class="muted" style="font-size: {Math.max(10.5, D * 0.095)}px; width: {D * 0.8}px">{s.state}</span>
	{/if}
{/snippet}

{#snippet sheet(key: string)}
	{#if key === 'preview'}
		<p>{c.intro}</p>
		<p><b>{c.preview}</b></p>
	{:else if key === 'step1'}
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

	{:else if key === 'step2'}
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

	{:else}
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
			<textarea id="c-note" rows="2" bind:value={remark} dir="auto"></textarea>
		</div>
		<p><button type="submit" class="btn btn-primary">{c.submit}</button></p>
		<p class="sent" role="status">{sent}</p>
	{/if}
{/snippet}

{#snippet note(key: string)}
	{#if key.startsWith('after')}<p>{c.afterSteps[+key.slice(5)]}</p>
	{:else if key === 'mine'}
		<p class="muted">{c.mineNote}</p>
		<ul class="mine">{#each c.sample as s (s.what)}<li><bdi dir={LOCALE_DIR[locale]}>{s.what}</bdi> <span class="tag">{s.state}</span></li>{/each}</ul>
	{:else if shown}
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
	{:else}<p class="muted">{c.lookEmpty}</p>{/if}
{/snippet}

{#snippet plain()}
	<p>{c.intro}</p>
	<p>{c.preview}</p>
	<h2>{w.chooseKind}</h2>
	<ul>{#each KINDS as k (k)}<li><b>{c.kinds[k].name}</b>: {c.kinds[k].about}</li>{/each}</ul>
	<h2>{c.after}</h2>
	<ol>{#each c.afterSteps as s, i (i)}<li>{s}</li>{/each}</ol>
{/snippet}

<!-- The notes are parts of one form: Enter in any of them sends it. -->
<form id="contribute" onsubmit={send} novalidate>
	{#key locale}
		<CircleCanvas {locale} label={c.title} fitKey={kind} {layout} {items} {circle} {sheet} {note} {plain} onpick={(k) => (kind = k as ContributeKind)}>
			{#snippet chrome()}<CanvasTitle {locale} title={c.title} back={w.backAbout} href="{base}/{locale}/about/" />{/snippet}
		</CircleCanvas>
	{/key}
</form>

<style>
	#contribute {
		height: 100%;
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
		min-height: 42px;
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
	.no {
		color: var(--both);
		font-size: 1.2rem;
	}
	.says {
		font-size: 0.9rem;
		line-height: 1.3;
	}
	.muted {
		color: var(--muted);
		font-size: 0.85rem;
	}
	.big {
		font-size: 1.35rem;
		font-weight: 700;
	}
	.big .muted {
		font-size: 0.9rem;
		font-weight: 400;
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
