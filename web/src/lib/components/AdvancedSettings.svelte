<script lang="ts">
	import { tick } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { settings, ACCESS_OPTIONS, type AccessOption, type QuickOption } from '#lib/settings.svelte.ts';
	import { look, LOOK_CHOICES, type LookKey } from '#lib/look.svelte.ts';
	import { MIC_TEXT } from '#lib/i18n-mic.ts';
	import { BROWSER_NAME, here, verdict } from '#lib/mic.ts';
	import AboutPanel from './AboutPanel.svelte';
	import LanguagesPanel from './LanguagesPanel.svelte';
	import MicHelp from './MicHelp.svelte';
	import { fonts } from '#lib/fonts.svelte.ts';
	import { fill } from '#lib/i18n.ts';
	import { ads } from '#lib/ads.svelte.ts';
	import { ADS_TEXT } from '#lib/i18n-ads.ts';
	import AdsAbout from './AdsAbout.svelte';

	const base = siteBase();

	/**
	 * Advanced settings in a modal window, its tabs in a column at the side: customization (what is shown
	 * among it), languages, accessibility, account (coming later), about and licensing. An option that changes what the canvas shows can be put on
	 * the screen, in the quick settings beside the zoom buttons.
	 */
	let { locale, onclosed }: { locale: Locale; /** Puts focus back where it belongs once the window closes. */ onclosed: () => void } = $props();
	const m = $derived(t(locale));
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
	let adsAbout: AdsAbout | undefined = $state();

	export async function open() {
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

	const OPTIONS: Record<'preferences' | 'customization', QuickOption[]> = {
		preferences: ['hideOld', 'hideOffensive', 'showOriginal'],
		customization: ['bubbles', 'ipaUnder', 'compactEty', 'fullTrees', 'allStepMeanings', 'ownPathOnly', 'edgePointers']
	};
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

{#snippet option(o: QuickOption)}
	<!-- One card per option: what it does, and at the bottom its pin (whether it sits on the screen beside the zoom buttons) and its switch. -->
	<div class="opt" class:on={settings[o]}>
		<label class="name" for="set-{o}">{optName(o)}</label>
		<p class="help" id="help-{o}">{optHelp(o)}{#if settings.ofItem(o)}{' '}<strong class="item-only">{m.itemOnly}</strong>{/if}</p>
		<div class="ends">
			<label class="pin">
				<input type="checkbox" checked={settings.onScreen.includes(o)} onchange={(e) => settings.setQuick(o, e.currentTarget.checked)} aria-label={m.addToScreen} aria-describedby="pin-of-{o}" />
				<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" /></svg>
				<span class="pin-tip" aria-hidden="true">{m.addToScreen}</span>
			</label>
			<span id="pin-of-{o}" hidden>{optName(o)}</span>
			<input type="checkbox" role="switch" class="switch" id="set-{o}" checked={settings[o]} onchange={(e) => settings.set(o, e.currentTarget.checked)} aria-describedby="help-{o}" />
		</div>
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
		<div class="ends">
			<input type="checkbox" role="switch" class="switch" id="set-{o}" checked={settings[o]} onchange={(e) => settings.set(o, e.currentTarget.checked)} aria-describedby="help-{o}" />
		</div>
	</div>
{/snippet}

{#snippet choice(k: LookKey)}
	<!-- One card per look choice: its name, what it does, and its choices as a row of radio buttons. -->
	<fieldset class="opt choice">
		<legend class="name">{m.look[k].name}</legend>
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

<dialog bind:this={dialog} aria-labelledby="adv-title" {dir} {onclose} onclick={(ev) => ev.target === dialog && close()}>
	<div class="inner steady">
		<div class="top">
			<h2 id="adv-title">{m.advancedTitle}</h2>
			<button type="button" class="icon-btn" aria-label={m.close} onclick={close}>
				<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
					<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
				</svg>
			</button>
		</div>
		<div class="body">
		<div class="tabs" role="tablist" aria-orientation="vertical" aria-label={m.advancedTitle}>
			{#each TABS as t (t)}
				<button
					type="button"
					role="tab"
					id="adv-tab-{t}"
					aria-selected={tab === t}
					aria-controls="adv-panel"
					tabindex={tab === t ? 0 : -1}
					onclick={() => (tab = t)}
					onkeydown={tabKeys}>{tabLabel[t]}</button
				>
			{/each}
		</div>
		<div class="panel" id="adv-panel" role="tabpanel" aria-labelledby="adv-tab-{tab}" tabindex="0">
			{#if tab === 'account'}
				<p>{m.accountText}</p>
				<p class="muted">{m.accountLocal}</p>
			{:else if tab === 'licensing'}
				<p>{m.licensingData}</p>
				<p><a class="btn" href="{base}/{locale}/credits/" onclick={close}>{m.creditsLink}</a></p>
			{:else if tab === 'languages'}
				<LanguagesPanel {locale} />
			{:else if tab === 'about'}
				<AboutPanel {locale} manifest={dictionary.manifest} onleave={close} />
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
				<div class="grid">{#each OPTIONS.customization as o (o)}{@render option(o)}{/each}</div>
				<h3 class="sect">{m.tabPreferences}</h3>
				<div class="grid">{#each OPTIONS.preferences as o (o)}{@render option(o)}{/each}{@render slider('aiMarks')}
					{#if ads.ready}
						<!-- Taking the yes back is as easy as giving it. -->
						<div class="opt" class:on={ads.answer === 'yes'}>
							<label class="name" for="set-ads">{ADS_TEXT[locale].setting}</label>
							<p class="help" id="help-ads">{ADS_TEXT[locale].settingHelp}</p>
							<p class="help"><button type="button" class="linkish" onclick={() => adsAbout?.show()}>{ADS_TEXT[locale].more}</button></p>
							<div class="ends">
								<input type="checkbox" role="switch" class="switch" id="set-ads" checked={ads.answer === 'yes'} onchange={(e) => ads.set(e.currentTarget.checked ? 'yes' : 'no')} aria-describedby="help-ads" />
							</div>
						</div>
					{/if}
				</div>
				<h3 class="sect">{m.lookTitle}</h3>
				<div class="grid">
					{#each SLIDERS as k (k)}{@render slider(k)}{/each}
					{@render choice('quickPlace')}
					<!-- Only the shades of the theme in use: the other's would change nothing in view. -->
					{@render choice(look.dark ? 'darkShade' : 'lightShade')}
					<div class="opt">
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
{#if ads.ready}<AdsAbout bind:this={adsAbout} {locale} />{/if}

<style>
	.linkish {
		padding: 0.2rem 0;
		border: 0;
		background: none;
		color: var(--link);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	/* One size for every tab, so the window doesn't jump when the tab changes; a long tab scrolls inside. */
	dialog {
		width: min(60rem, calc(100vw - 2rem));
		height: min(40rem, calc(100dvh - 2rem));
		max-height: calc(100dvh - 2rem);
		padding: 0;
		border: 2px solid var(--border);
		border-radius: calc(var(--radius) * 1.5);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 18px 50px rgb(0 0 0 / 0.3);
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}
	dialog[open] {
		display: flex;
		overflow: hidden;
		flex-direction: column;
	}
	.inner {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		padding: 1rem 1.25rem 1.25rem;
	}
	/* The tabs in a column at the start of the window, the options beside them. */
	.body {
		display: grid;
		grid-template-columns: 11.5rem minmax(0, 1fr);
		gap: 1.25rem;
		flex: 1;
		min-height: 0;
		margin-block-start: 0.85rem;
	}
	.panel {
		/* What is hidden for screen readers stays inside it: laid out from the window, it gave the window a scroll bar of its own. */
		position: relative;
		min-height: 0;
		overflow-y: auto;
		padding-inline-end: 0.35rem;
	}
	.panel > :global(p:first-child) {
		margin-block-start: 0.4rem;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	h2 {
		margin: 0;
		font-size: 1.2rem;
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
	.tabs {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		padding-inline-end: 0.75rem;
		border-inline-end: 1px solid var(--hairline);
	}
	[role='tab'] {
		min-height: 44px;
		padding: 0 0.8rem;
		border: 0;
		border-radius: var(--radius);
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-weight: 600;
		text-align: start;
		cursor: pointer;
		transition: background 0.15s, color 0.15s;
	}
	[role='tab']:hover {
		background: var(--chip-bg);
	}
	[role='tab'][aria-selected='true'] {
		background: var(--chip-bg);
		box-shadow: inset 4px 0 0 var(--accent);
		color: var(--accent);
	}
	:dir(rtl)[role='tab'][aria-selected='true'] {
		box-shadow: inset -4px 0 0 var(--accent);
	}
	@media (max-width: 720px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
			gap: 0.75rem;
		}
		.tabs {
			flex-direction: row;
			overflow-x: auto;
			padding: 0 0 0.4rem;
			border-inline-end: 0;
			border-block-end: 1px solid var(--hairline);
		}
		[role='tab'] {
			white-space: nowrap;
		}
	}
	[role='tab']:focus-visible,
	.panel:focus-visible {
		outline: 3px solid var(--focus);
	}
	.panel p {
		line-height: 1.55;
	}
	/* The options as a grid of cards: two or three across, one on a phone. */
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(15rem, 100%), 1fr));
		gap: 0.75rem;
		padding: 0.15rem;
	}
	.opt {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding: 0.75rem 0.85rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface-2, var(--surface));
	}
	.opt.on {
		border-color: var(--accent);
	}
	/* The pin and the switch at the bottom of every card, level with their neighbours'. */
	.ends {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		min-height: 36px;
	}
	.ends > .switch:only-child {
		margin-inline-start: auto;
	}
	label.name {
		cursor: pointer;
	}
	.name {
		font-weight: 650;
		line-height: 1.35;
	}
	.pin input:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.help {
		flex: 1;
		margin: 0;
		color: var(--muted);
		font-size: 0.88rem;
		line-height: 1.45;
	}
	.pin {
		position: relative;
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border: 1px solid var(--border);
		border-radius: 999px;
		color: var(--muted);
		cursor: pointer;
	}
	/* Its name, when it is pointed at or reached with the keyboard. */
	.pin-tip {
		position: absolute;
		inset-block-end: calc(100% + 0.35rem);
		inset-inline-start: 0;
		z-index: 3;
		padding: 0.2rem 0.55rem;
		border-radius: 0.4rem;
		background: var(--text);
		color: var(--bg);
		font-size: 0.82rem;
		font-weight: 600;
		white-space: nowrap;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.12s;
	}
	.pin:hover .pin-tip,
	.pin:has(input:focus-visible) .pin-tip {
		opacity: 1;
	}
	.pin input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	.pin:has(input:checked) {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 18%, transparent);
		color: var(--text);
	}
	.pin:has(input:focus-visible) {
		outline: 3px solid var(--focus);
	}
	.muted {
		color: var(--muted);
	}
	.sect {
		margin: 1.2rem 0 0.6rem;
		font-size: 1rem;
	}
	fieldset.choice {
		margin: 0;
		min-width: 0;
	}
	fieldset.choice legend {
		float: inline-start;
		width: 100%;
		margin-block-end: 0.2rem;
		padding: 0;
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
	.item-only {
		color: var(--text);
		font-weight: 600;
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
