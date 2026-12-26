<script lang="ts">
	import { tick } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { settings, ACCESS_OPTIONS, type AccessOption, type QuickOption } from '#lib/settings.svelte.ts';
	import { look, LOOK_CHOICES, type LookKey } from '#lib/look.svelte.ts';
	import { MIC_TEXT } from '#lib/i18n-mic.ts';
	import { BROWSER_NAME, here, verdict } from '#lib/mic.ts';
	import MicHelp from './MicHelp.svelte';
	import { fonts } from '#lib/fonts.svelte.ts';
	import { fill } from '#lib/i18n.ts';
	import { choices } from '#lib/choices.svelte.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import { examplePic, settingPic } from '#lib/pics.ts';
	import LanguagesPanel from './LanguagesPanel.svelte';
	import AboutPanel from './AboutPanel.svelte';

	const base = siteBase();

	/**
	 * Settings in a modal window: customization (words, etymologies, preferences and the look), languages,
	 * accessibility, account (coming later) and about. Only the options scroll, so there is one scroll bar. An option that changes what the canvas shows can be put on
	 * the screen, in the quick settings beside the zoom buttons.
	 */
	let { locale, onclosed }: { locale: Locale; /** Puts focus back where it belongs once the window closes. */ onclosed: () => void } = $props();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const dir = $derived(LOCALE_DIR[locale]);

	type Tab = 'customization' | 'languages' | 'accessibility' | 'account' | 'about' | 'licensing';
	const TABS: Tab[] = ['customization', 'languages', 'accessibility', 'account', 'about', 'licensing'];
	const tabLabel = $derived<Record<Tab, string>>({
		customization: m.tabCustomization,
		languages: m.navLanguages,
		accessibility: m.accessTitle,
		account: m.tabAccount,
		about: m.tabAbout,
		licensing: m.tabLicensing
	});
	let tab = $state<Tab>('customization');
	let dialog: HTMLDialogElement | undefined = $state();

	export async function open(at?: Tab) {
		if (at) tab = at;
		settings.load();
		opened = true;
		look.load();
		fonts.load();
		dialog?.showModal();
		await tick();
		dialog?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus();
	}
	function close() {
		dialog?.close();
	}
	function onclose() {
		onclosed();
	}

	function tabKeys(ev: KeyboardEvent) {
		// From the tab that has focus, which may not be the selected one.
		const i = Math.max(0, TABS.indexOf((ev.currentTarget as HTMLElement).id.replace('adv-tab-', '') as (typeof TABS)[number]));
		let next = -1;
		const back = 'ArrowLeft';
		const fwd = 'ArrowRight';
		// The tabs stand in a column on a wide screen and in a row on a phone: both pairs of arrows work.
		if (ev.key === fwd || ev.key === 'ArrowDown') next = (i + 1) % TABS.length;
		else if (ev.key === back || ev.key === 'ArrowUp') next = (i + TABS.length - 1) % TABS.length;
		else if (ev.key === 'Home') next = 0;
		else if (ev.key === 'End') next = TABS.length - 1;
		if (next < 0) return;
		ev.preventDefault();
		tab = TABS[next];
		tick().then(() => document.getElementById(`adv-tab-${tab}`)?.focus());
	}

	/** The options of the customization tab, in their sections. */
	const SECTIONS = $derived<[string, QuickOption[]][]>([
		[x.groupWords, ['bubbles', 'ipaUnder', 'edgePointers']],
		[x.groupEty, ['fullTrees', 'ownPathOnly', 'allStepMeanings', 'compactEty']],
		[m.tabPreferences, ['hideOffensive', 'hideOld', 'showOriginal', 'markHelp']]
	]);
	/** Where a choice stands among its values, as its picture takes it. */
	const lookPic = (k: LookKey) => settingPic(k === 'darkShade' ? 'shade' : k === 'quickWords' ? 'buttonWords' : k, (k === 'darkShade' || k === 'lightShade' ? [...LOOK_CHOICES[k]] : less(k)).indexOf(look[k] as never), locale);
	/** Choices that go from less to more, as sliders; their values from less to more. */
	const SLIDERS: LookKey[] = ['buttonWords', 'quickWords', 'navLevel'];
	const less = (k: LookKey) => [...LOOK_CHOICES[k]].reverse();
	// Each option's name and help have the option's own key in the messages ("bubbles", "bubblesHelp").
	const optName = (o: QuickOption) => m[o];
	/** Said at once where speaking can't work at all, or not in every language. */
	const micNote = $derived.by(() => {
		if (!opened) return '';
		const at = here();
		const v = verdict(at.browser, at.system);
		return v === 'yes' || v === 'unsure' ? '' : fill(MIC_TEXT[locale].verdict[v], { b: at.browser === 'other' ? MIC_TEXT[locale].otherBrowser : BROWSER_NAME[at.browser] });
	});
	let opened = $state(false);
	let fontError = $state('');
	let fileInput: HTMLInputElement | undefined = $state();
	const OWN = 'own:';
	async function pickFont(ev: Event) {
		const el = ev.currentTarget as HTMLSelectElement;
		const v = el.value;
		fontError = '';
		if (v === 'add') {
			// The list goes back to the font in use until a file is read.
			el.value = look.font === 'own' ? OWN + fonts.chosen : look.font;
			fileInput?.click();
		} else if (v.startsWith(OWN)) {
			if (await fonts.use(v.slice(OWN.length))) look.set('font', 'own');
		} else {
			fonts.another();
			look.set('font', v as never);
		}
	}
	async function addFont(ev: Event) {
		const el = ev.currentTarget as HTMLInputElement;
		const file = el.files?.[0];
		el.value = '';
		if (!file) return;
		fontError = '';
		try {
			if (await fonts.add(file)) look.set('font', 'own');
		} catch {
			fontError = m.fontBad;
		}
	}
	async function dropFont(id: string) {
		if (fonts.chosen === id && look.font === 'own') look.set('font', 'standard');
		await fonts.remove(id);
	}
	const optHelp = (o: QuickOption) => m[`${o}Help`];
</script>

{#snippet foot(o: QuickOption)}
	<!-- Under every option: the pin puts it on the screen beside the zoom buttons, the switch turns it on and off. -->
	<div class="foot">
		<label class="pin">
			<input type="checkbox" checked={settings.quick.includes(o)} onchange={(e) => settings.setQuick(o, e.currentTarget.checked)} aria-label={m.addToScreen} aria-describedby="pin-of-{o}" />
			<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" /></svg>
			<span class="tipx" aria-hidden="true">{settings.quick.includes(o) ? m.onScreen : m.addToScreen}</span>
		</label>
		<span id="pin-of-{o}" hidden>{optName(o)}</span>
		<input type="checkbox" role="switch" class="switch" id="set-{o}" checked={settings[o]} onchange={(e) => settings.set(o, e.currentTarget.checked)} aria-describedby="help-{o}" />
	</div>
{/snippet}

{#snippet option(o: QuickOption)}
	<div class="opt" class:on={settings[o]}>
		{#if choices.settings !== 'B'}<div class="picture">{@html settingPic(o, settings[o], locale)}</div>{/if}
		<label class="name" for="set-{o}">{optName(o)}</label>
		<p class="help" id="help-{o}">{optHelp(o)}</p>
		{@render foot(o)}
	</div>
{/snippet}

{#snippet access(o: AccessOption)}
	<!-- An accessibility option: a switch and what it does; it changes no canvas, so it can't go on the screen. -->
	<div class="opt" class:on={settings[o]}>
		<label class="name" for="set-{o}">{m[o]}</label>
		<p class="help" id="help-{o}">{m[`${o}Help`]}</p>
		{#if o === 'voiceInput'}
			<!-- What it takes on this browser and device, before anyone presses the microphone. -->
			<details class="mic">
				<summary>{MIC_TEXT[locale].open}</summary>
				<MicHelp {locale} />
			</details>
			{#if micNote}<p class="help small warn">{micNote}</p>{/if}
		{/if}
		<div class="foot"><input type="checkbox" role="switch" class="switch" id="set-{o}" checked={settings[o]} onchange={(e) => settings.set(o, e.currentTarget.checked)} aria-describedby="help-{o}" /></div>
	</div>
{/snippet}

{#snippet choice(k: LookKey)}
	<!-- One card per look choice: its name, what it does, and its choices as a row of radio buttons. -->
	<fieldset class="opt choice">
		<legend class="sr-only">{m.look[k].name}</legend>
		{#if choices.settings !== 'B' && k !== 'quickPlace'}<div class="picture">{@html lookPic(k)}</div>{/if}
		<p class="name" aria-hidden="true">{m.look[k].name}</p>
		<p class="help" id="help-look-{k}">{m.look[k].help}</p>
		<div class="seg">
			{#each LOOK_CHOICES[k] as v (v)}
				<label class:on={look[k] === v}>
					<input type="radio" name="look-{k}" value={v} checked={look[k] === v} onchange={() => look.set(k, v as never)} aria-describedby="help-look-{k}" />
					<span>{m.look[k].values[v]}</span>
				</label>
			{/each}
		</div>
	</fieldset>
{/snippet}

{#snippet slider(k: LookKey)}
	<!-- A choice from less to more: a slider with a stop for each, and what the stop means under it. -->
	{@const vals = less(k)}
	{@const at = vals.indexOf(look[k] as never)}
	<div class="opt">
		{#if choices.settings !== 'B'}<div class="picture">{@html lookPic(k)}</div>{/if}
		<label class="name" for="slide-{k}">{m.look[k].name}</label>
		<p class="help" id="help-look-{k}">{m.look[k].help}</p>
		<input
			type="range"
			id="slide-{k}"
			class="slide"
			min="0"
			max={vals.length - 1}
			step="1"
			value={at}
			style="--at: {(at / (vals.length - 1)) * 100}%"
			aria-valuetext={m.look[k].values[vals[at]]}
			aria-describedby="help-look-{k}"
			oninput={(e) => look.set(k, vals[+e.currentTarget.value] as never)}
		/>
		<div class="stops" aria-hidden="true">
			{#each vals as v, i (v)}<button type="button" tabindex="-1" class:on={i === at} onclick={() => look.set(k, v as never)}>{m.look[k].values[v]}</button>{/each}
		</div>
	</div>
{/snippet}

{#snippet tabIcon(k: Tab)}
	<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
		{#if k === 'customization'}<path d="M14 4l6 6-8 7-5-5zM7 12c-3 1-2 5-4 7 4 1 8 0 9-2" />
		{:else if k === 'languages'}<path d="M4 5h9M8.500 3v2M6 5c.5 3 2.500 5.500 5 6.500M11 5c-.5 3-3 6-6.500 7.500M12.500 21l4-10 4 10M14 17.500h5" />
		{:else if k === 'accessibility'}<circle cx="12" cy="4.500" r="1.800" /><path d="M5 8.500c4.500 1.300 9.500 1.300 14 0M12 9.500v5M12 14.500L8.500 21M12 14.500l3.500 6.500" />
		{:else if k === 'account'}<circle cx="12" cy="8" r="4" /><path d="M4.500 20c1-4 4-6 7.500-6s6.500 2 7.500 6" />
		{:else if k === 'licensing'}<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.800 6h5.600zM19 7l-2.800 6h5.600z" />
		{:else}<circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.500v.1" stroke-width="2.4" />{/if}
	</svg>
{/snippet}

<dialog bind:this={dialog} aria-labelledby="adv-title" {dir} {onclose} data-look={choices.settings} onclick={(ev) => ev.target === dialog && close()}>
	<div class="inner steady">
		<div class="top">
			<h2 id="adv-title">{m.advancedTitle}</h2>
			<button type="button" class="icon-btn" aria-label={m.close} onclick={close}>
				<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
					<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
				</svg>
			</button>
		</div>
		<div class="tabs" role="tablist" aria-label={m.settings}>
			{#each TABS as t (t)}
				<button
					type="button"
					role="tab"
					id="adv-tab-{t}"
					aria-selected={tab === t}
					aria-controls="adv-panel"
					tabindex={tab === t ? 0 : -1}
					onclick={() => (tab = t)}
					onkeydown={tabKeys}><span class="ti">{@render tabIcon(t)}</span><span>{tabLabel[t]}</span></button
				>
			{/each}
		</div>
		<div class="body" class:cols={choices.settings === 'B' && tab === 'customization'}>
			{#if choices.settings === 'B' && tab === 'customization'}
				<div class="live" aria-hidden="true"><span class="cap">{x.preview}</span>{@html examplePic(settings, locale)}</div>
			{/if}
			<div class="panel" id="adv-panel" role="tabpanel" aria-labelledby="adv-tab-{tab}" tabindex="0">
				{#if tab === 'account'}
					<p>{m.accountText}</p>
					<p class="muted">{m.accountLocal}</p>
				{:else if tab === 'languages'}
					<LanguagesPanel {locale} />
				{:else if tab === 'about'}
					<AboutPanel {locale} manifest={dictionary.manifest} inWindow onleave={close} />
				{:else if tab === 'licensing'}
					<p>{m.licensingData}</p>
					<p><a class="btn" href="{base}/{locale}/credits/" onclick={close}>{m.creditsLink}</a></p>
				{:else if tab === 'accessibility'}
					<div class="grid">
						{#each ACCESS_OPTIONS as o (o)}{@render access(o)}{/each}
					<div class="opt">
							<label class="name" for="pick-palette">{m.look.palette.name}</label>
							<p class="help" id="help-palette">{m.look.palette.help}</p>
							<select id="pick-palette" class="list" aria-describedby="help-palette" value={look.palette} onchange={(e) => look.set('palette', e.currentTarget.value as never)}>
								{#each LOOK_CHOICES.palette as v (v)}<option value={v}>{m.look.palette.values[v]}</option>{/each}
							</select>
						</div>
					</div>
				{:else}
					{#each SECTIONS as [name, list] (name)}
						<h3 class="sect">{name}</h3>
						<div class="grid">{#each list as o (o)}{@render option(o)}{/each}</div>
					{/each}
					<h3 class="sect">{m.lookTitle}</h3>
					<div class="grid">
						{#each SLIDERS as k (k)}{@render slider(k)}{/each}
						<!-- Only the shades of the theme in use: the other's would change nothing in view. -->
						{@render choice(look.dark ? 'darkShade' : 'lightShade')}
						{@render choice('quickPlace')}
					<div class="opt">
							{#if choices.settings !== 'B'}<div class="picture">{@html settingPic('font', 0, locale)}</div>{/if}
							<label class="name" for="pick-font">{m.look.font.name}</label>
							<p class="help" id="help-font">{m.look.font.help}</p>
							<select id="pick-font" class="list" aria-describedby="help-font" value={look.font === 'own' ? OWN + fonts.chosen : look.font} onchange={pickFont}>
								<optgroup label={m.fontApp}>
									{#each LOOK_CHOICES.font.filter((v) => v !== 'own') as v (v)}<option value={v}>{m.look.font.values[v]}</option>{/each}
								</optgroup>
								{#if fonts.list.length}
									<optgroup label={m.fontOwn}>
										{#each fonts.list as f (f.id)}<option value="{OWN}{f.id}">{f.name}</option>{/each}
									</optgroup>
								{/if}
								<option value="add">{m.fontAdd}</option>
							</select>
							<input bind:this={fileInput} type="file" class="file" tabindex="-1" aria-label={m.fontAdd} accept=".ttf,.otf,.woff,.woff2,font/*" onchange={addFont} />
							<p class="help small">{m.fontAddHelp}</p>
							{#if fontError}<p class="help bad" role="alert">{fontError}</p>{/if}
							{#if fonts.list.length}
								<ul class="fonts">
									{#each fonts.list as f (f.id)}
										<li>
											<bdi>{f.name}</bdi>
											<button type="button" class="icon-btn sm" aria-label={fill(m.fontRemove, { a: f.name })} title={fill(m.fontRemove, { a: f.name })} onclick={() => dropFont(f.id)}
												><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></button
											>
										</li>
									{/each}
								</ul>
							{/if}
						</div>
					</div>
				{/if}
			</div>
		</div>
	</div>
</dialog>

<style>
	/* One size for every tab, so the window doesn't jump when the tab changes. The window itself never
	   scrolls: only the options do, so there is one scroll bar. */
	dialog {
		width: min(62rem, calc(100vw - 2rem));
		height: min(44rem, calc(100dvh - 2rem));
		max-height: calc(100dvh - 2rem);
		padding: 0;
		overflow: hidden;
		border: 1px solid var(--hairline);
		border-radius: calc(var(--radius) * 1.8);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 18px 50px rgb(0 0 0 / 0.3);
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	.inner {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.8rem 1.25rem 0.3rem;
	}
	h2 {
		margin: 0;
		font-size: 1.35rem;
	}
	.icon-btn {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border: 0;
		border-radius: var(--radius);
		background: transparent;
		color: var(--text);
		cursor: pointer;
	}
	.icon-btn:hover {
		background: var(--chip-bg);
	}
	.body {
		display: flex;
		flex: 1;
		min-height: 0;
	}
	.panel {
		/* What is hidden for screen readers stays inside it: laid out from the window, it gave the window a scroll bar of its own. */
		position: relative;
		flex: 1;
		min-width: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: var(--border) transparent;
		padding: 0.5rem 1.25rem 1.5rem;
	}
	.panel > :global(p:first-child) {
		margin-block-start: 0.4rem;
	}
	.panel p {
		line-height: 1.5;
	}
	[role='tab']:focus-visible,
	.panel:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: -3px;
	}

	/* The tabs along the top; on a phone they scroll sideways. */
	.tabs {
		display: flex;
		gap: 0.35rem;
		padding: 0.25rem 1.25rem 0.7rem;
		overflow-x: auto;
		scrollbar-width: none;
		flex: none;
	}
	[role='tab'] {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		min-height: 44px;
		padding: 0 0.9rem;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-weight: 600;
		white-space: nowrap;
		cursor: pointer;
		transition: background 0.15s, color 0.15s, box-shadow 0.15s;
	}
	[role='tab']:hover {
		background: var(--chip-bg);
	}
	.ti {
		display: grid;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
		gap: 0.75rem;
	}
	.sect {
		margin: 1.4rem 0 0.6rem;
		font-size: 1.05rem;
	}
	.sect:first-child {
		margin-block-start: 0.2rem;
	}
	.opt {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		margin: 0;
		padding: 0.8rem 0.9rem;
		border: 0;
	}
	label.name {
		cursor: pointer;
	}
	.name {
		margin: 0;
		font-weight: 650;
		line-height: 1.35;
	}
	.help {
		margin: 0.15rem 0 0;
		color: var(--muted);
		font-size: 0.86rem;
		line-height: 1.45;
	}
	.picture {
		flex: none;
	}
	.picture :global(svg) {
		display: block;
		width: 100%;
	}
	/* The pin and the switch, always the last line. */
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-block-start: auto;
		padding-block-start: 0.55rem;
	}
	.foot > .switch:only-child {
		margin-inline-start: auto;
	}
	.pin {
		position: relative;
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border: 1.5px solid var(--border);
		border-radius: 50%;
		color: var(--muted);
		cursor: pointer;
		transition: background 0.15s, color 0.15s, border-color 0.15s;
	}
	.pin:hover {
		border-color: var(--accent);
		color: var(--text);
	}
	.pin input {
		position: absolute;
		inset: 0;
		opacity: 0;
		margin: 0;
		cursor: pointer;
	}
	.pin:has(input:checked) {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-text);
	}
	.pin:has(input:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.tipx {
		position: absolute;
		bottom: calc(100% + 7px);
		inset-inline-start: -4px;
		z-index: 5;
		padding: 0.2rem 0.55rem;
		border-radius: 0.4rem;
		background: var(--text);
		color: var(--bg);
		font-size: 0.8rem;
		font-weight: 600;
		line-height: 1.4;
		white-space: nowrap;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.12s;
	}
	.pin:hover .tipx,
	.pin:has(input:focus-visible) .tipx {
		opacity: 1;
	}

	/* ---------- Look A: tiles with a picture on top ---------- */
	[data-look='A'] [role='tab'][aria-selected='true'] {
		background: var(--chip-bg);
		box-shadow: inset 0 0 0 2px var(--accent);
		color: var(--accent);
	}
	[data-look='A'] .panel .opt {
		padding: 0 0 0.75rem;
		border-radius: 1rem;
		background: var(--surface-2);
	}
	[data-look='A'] .opt > :not(.picture) {
		margin-inline: 0.9rem;
	}
	[data-look='A'] .opt > .name:first-child {
		margin-block-start: 0.8rem;
	}
	[data-look='A'] .picture {
		margin-block-end: 0.6rem;
		border-radius: 1rem 1rem 0 0;
		background: var(--plane-bg) radial-gradient(var(--dot-soft) 1.2px, transparent 1.7px) 0 0 / 20px 20px;
		opacity: 0.62;
		transition: opacity 0.2s;
	}
	[data-look='A'] .opt.on .picture,
	[data-look='A'] .opt:not(:has(.foot)) .picture {
		opacity: 1;
	}

	/* ---------- Look B: one big example beside plain rows ---------- */
	[data-look='B'] .tabs {
		gap: 1.2rem;
		border-block-end: 1px solid var(--hairline);
		padding-block-end: 0;
	}
	[data-look='B'] [role='tab'] {
		padding: 0 0.1rem;
		border-radius: 0;
		border-block-end: 3px solid transparent;
	}
	[data-look='B'] [role='tab']:hover {
		background: none;
		color: var(--text);
	}
	[data-look='B'] [role='tab'][aria-selected='true'] {
		border-color: var(--accent);
		color: var(--text);
	}
	[data-look='B'] [role='tab']:focus-visible {
		outline-offset: 3px;
		border-radius: 0.3rem;
	}
	[data-look='B'] .ti {
		display: none;
	}
	.live {
		position: relative;
		flex: 0 0 46%;
		display: grid;
		place-items: center;
		padding: 2.2rem 1.5rem 1rem;
		background: var(--plane-bg) radial-gradient(var(--dot-soft) 1.2px, transparent 1.7px) 0 0 / 28px 28px;
	}
	.live :global(svg) {
		width: 100%;
		height: 100%;
		max-height: 32rem;
	}
	.cap {
		position: absolute;
		top: 0.7rem;
		inset-inline-start: 1.1rem;
		color: var(--muted);
		font-size: 0.85rem;
	}
	[data-look='B'] .cols .grid {
		grid-template-columns: minmax(0, 1fr);
		gap: 0;
	}
	[data-look='B'] .opt {
		padding: 0.8rem 0.1rem;
		border-block-end: 1px solid var(--hairline);
	}
	[data-look='B'] .opt.on .name {
		color: var(--accent);
	}

	/* ---------- Look C: every setting in a circle, on the canvas's dots ---------- */
	[data-look='C'] .inner {
		background: var(--plane-bg) radial-gradient(var(--dot-soft) 1.2px, transparent 1.7px) 0 0 / 28px 28px;
	}
	[data-look='C'] .tabs {
		justify-content: safe center;
		gap: 0;
	}
	[data-look='C'] [role='tab'] {
		--c: var(--accent);
		flex: none;
		flex-direction: column;
		justify-content: center;
		gap: 0.1rem;
		width: 7rem;
		height: 7rem;
		margin-inline: -0.35rem;
		padding: 0.4rem;
		border: 2px solid var(--c);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 9%, transparent);
		font-size: 0.8rem;
		line-height: 1.25;
		white-space: normal;
		text-align: center;
	}
	[data-look='C'] [role='tab']:nth-child(2) {
		--c: var(--l-it);
	}
	[data-look='C'] [role='tab']:nth-child(3) {
		--c: var(--b);
	}
	[data-look='C'] [role='tab']:nth-child(4) {
		--c: var(--l-fa);
	}
	[data-look='C'] [role='tab']:nth-child(6) {
		--c: var(--ety-root);
	}
	[data-look='C'] [role='tab']:nth-child(5) {
		--c: var(--both);
	}
	[data-look='C'] [role='tab'][aria-selected='true'] {
		background: color-mix(in srgb, var(--c) 34%, var(--plane-bg));
		color: var(--text);
		z-index: 1;
	}
	[data-look='C'] .sect {
		text-align: center;
	}
	[data-look='C'] .grid {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.9rem;
	}
	[data-look='C'] .opt {
		--c: var(--a);
		align-items: center;
		justify-content: center;
		width: 14.5rem;
		height: 14.5rem;
		padding: 0.8rem 1.6rem 1rem;
		border: 2px solid color-mix(in srgb, var(--c) 55%, transparent);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 5%, var(--plane-bg));
		text-align: center;
		transition: background 0.2s, border-color 0.2s;
	}
	[data-look='C'] .opt:nth-child(3n + 2) {
		--c: var(--b);
	}
	[data-look='C'] .opt:nth-child(3n) {
		--c: var(--l-it);
	}
	[data-look='C'] .opt.on {
		border-color: var(--c);
		background: color-mix(in srgb, var(--c) 17%, var(--plane-bg));
	}
	[data-look='C'] .picture {
		width: 6.2rem;
	}
	[data-look='C'] .name {
		font-size: 0.86rem;
	}
	[data-look='C'] .opt .help {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	/* What a setting does shows under its circle while it is pointed at or used. */
	[data-look='C'] .opt {
		position: relative;
	}
	[data-look='C'] .opt:is(:hover, :focus-within) {
		z-index: 2;
	}
	[data-look='C'] .opt:is(:hover, :focus-within) .help {
		inset: auto auto 0 50%;
		translate: -50% 78%;
		width: 15rem;
		height: auto;
		padding: 0.55rem 0.8rem;
		overflow: visible;
		clip-path: none;
		border-radius: 0.8rem;
		background: var(--surface-2);
		box-shadow: var(--shadow-2, 0 6px 20px rgb(0 0 0 / 0.5));
		color: var(--text);
		pointer-events: none;
	}
	[data-look='C'] .foot {
		gap: 0.8rem;
		margin-block-start: 0;
		padding-block-start: 0.4rem;
	}
	[data-look='C'] .foot > .switch:only-child {
		margin: 0;
	}
	[data-look='C'] .stops {
		width: 100%;
		font-size: 0.72rem;
	}
	[data-look='C'] .stops button:not(.on) {
		display: none;
	}
	[data-look='C'] .stops {
		display: block;
		text-align: center;
	}
	[data-look='C'] .seg {
		justify-content: center;
	}
	[data-look='C'] .seg label {
		min-height: 30px;
		padding: 0 0.5rem;
		font-size: 0.78rem;
	}
	[data-look='C'] .list {
		max-width: 100%;
	}

	@media (max-width: 720px) {
		dialog {
			width: 100vw;
			max-width: 100vw;
			height: 100dvh;
			max-height: 100dvh;
			margin: 0;
			border: 0;
			border-radius: 0;
		}
		.top {
			padding-inline: 1rem 0.6rem;
		}
		.tabs {
			padding-inline: 1rem;
		}
		.panel {
			padding-inline: 0.9rem;
		}
		[data-look='A'] .grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.6rem;
		}
		[data-look='A'] .opt > :not(.picture) {
			margin-inline: 0.65rem;
		}
		[data-look='A'] .name {
			font-size: 0.92rem;
		}
		[data-look='A'] .help {
			font-size: 0.8rem;
		}
		.body.cols {
			flex-direction: column;
		}
		.live {
			flex: 0 0 38%;
			min-height: 0;
			padding: 0.4rem;
		}
		[data-look='C'] [role='tab'] {
			width: 5.6rem;
			height: 5.6rem;
			font-size: 0.7rem;
		}
		[data-look='C'] .tabs {
			justify-content: flex-start;
		}
		[data-look='C'] .grid {
			gap: 0.4rem;
		}
		[data-look='C'] .opt {
			width: 10.2rem;
			height: 10.2rem;
			padding: 0.5rem 0.7rem 0.7rem;
		}
		[data-look='C'] .picture {
			width: 4.4rem;
		}
		[data-look='C'] .name {
			font-size: 0.76rem;
		}
	}
	.muted {
		color: var(--muted);
	}
	fieldset.choice {
		margin: 0;
		min-width: 0;
	}
	/* A slider with a stop for each choice, and the choices' names under their stops. */
	.slide {
		width: 100%;
		height: 28px;
		margin: 0;
		appearance: none;
		background: none;
		cursor: pointer;
	}
	.slide::-webkit-slider-runnable-track {
		height: 6px;
		border-radius: 999px;
		background: linear-gradient(to right, var(--accent) var(--at), var(--border) var(--at));
	}
	.slide::-moz-range-track {
		height: 6px;
		border-radius: 999px;
		background: var(--border);
	}
	.slide::-moz-range-progress {
		height: 6px;
		border-radius: 999px;
		background: var(--accent);
	}
	.slide::-webkit-slider-thumb {
		appearance: none;
		width: 20px;
		height: 20px;
		margin-top: -7px;
		border: 3px solid var(--surface);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.slide::-moz-range-thumb {
		width: 15px;
		height: 15px;
		border: 3px solid var(--surface);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.slide:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
		border-radius: 999px;
	}
	.stops {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.stops button {
		padding: 0.1rem 0;
		border: 0;
		background: none;
		color: var(--muted);
		font: inherit;
		font-size: 0.8rem;
		line-height: 1.3;
		text-align: center;
		cursor: pointer;
	}
	.stops button:first-child {
		text-align: start;
	}
	.stops button:last-child {
		text-align: end;
	}
	.stops .on {
		color: var(--text);
		font-weight: 650;
	}
	.list {
		min-height: 40px;
		padding: 0 0.6rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 0.92rem;
	}
	.list:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	/* The list above opens it; a file button of its own would say the same thing twice. */
	.file {
		display: none;
	}
	.sr-only {
		position: absolute;
	}
	.help.small {
		flex: none;
		font-size: 0.8rem;
	}
	.help.warn {
		color: var(--text);
		font-weight: 600;
	}
	.mic summary {
		color: var(--accent);
		font-size: 0.9rem;
		font-weight: 600;
		cursor: pointer;
	}
	.help.bad {
		flex: none;
		color: var(--danger, #e5484d);
	}
	.fonts {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.fonts li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.9rem;
	}
	.icon-btn.sm {
		width: 32px;
		height: 32px;
	}

	/* The choices as a row of joined buttons; each is a real radio button for keys and screen readers. */
	.seg {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.seg label {
		position: relative;
		display: inline-flex;
		align-items: center;
		min-height: 34px;
		padding: 0 0.7rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		color: var(--muted);
		font-size: 0.86rem;
		cursor: pointer;
	}
	.seg input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	.seg label.on {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 22%, transparent);
		color: var(--text);
		font-weight: 600;
	}
	.seg label:has(input:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
</style>
