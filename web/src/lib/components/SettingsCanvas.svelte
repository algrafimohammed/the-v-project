<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { ads } from '#lib/ads.svelte.ts';
	import { boundsOf, firstView, rows, type Disc, type Group, type Laid } from '#lib/circle-canvas.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { fonts } from '#lib/fonts.svelte.ts';
	import { AUTONYM, fill, LOCALE_DIR, LOCALES, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { ADS_TEXT } from '#lib/i18n-ads.ts';
	import { CIRCLE_CANVAS } from '#lib/i18n-circle-canvas.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import { MIC_TEXT } from '#lib/i18n-mic.ts';
	import { CANVAS_SETTINGS } from '#lib/i18n-settings-canvas.ts';
	import { look, LOOK_CHOICES, type LookKey } from '#lib/look.svelte.ts';
	import { BROWSER_NAME, here, verdict } from '#lib/mic.ts';
	import { settingPic } from '#lib/pics.ts';
	import { prefs } from '#lib/prefs.svelte.ts';
	import { settings, type AccessOption, type QuickOption } from '#lib/settings.svelte.ts';
	import AboutCanvas from './AboutCanvas.svelte';
	import AdsAbout from './AdsAbout.svelte';
	import CircleCanvas, { type CanvasItem } from './CircleCanvas.svelte';
	import MicHelp from './MicHelp.svelte';

	/**
	 * The settings. Each tab is a canvas of its own, and each of its settings a circle on it: pressed, the circle
	 * opens with its whole explanation. Moving, resizing and hiding circles only changes the canvas, never what is
	 * set, and lasts until the tab is left: another tab or closing the settings shows it as it was at first.
	 */
	let { locale, onleave }: { locale: Locale; /** Back to the app. */ onleave: () => void } = $props();
	const base = siteBase();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const w = $derived(CANVAS_SETTINGS[locale]);
	const cc = $derived(CIRCLE_CANVAS[locale]);
	const dir = $derived(LOCALE_DIR[locale]);

	const TAB_KEYS = ['customization', 'languages', 'accessibility', 'account', 'licensing', 'about'] as const;
	type TabKey = (typeof TAB_KEYS)[number];
	const TAB = $derived<Record<TabKey, { name: string; c: string }>>({
		customization: { name: m.tabCustomization, c: 'var(--a)' },
		languages: { name: m.navLanguages, c: 'var(--l-it)' },
		accessibility: { name: m.accessTitle, c: 'var(--b)' },
		account: { name: m.tabAccount, c: 'var(--l-fa)' },
		licensing: { name: m.tabLicensing, c: 'var(--ety-root)' },
		about: { name: m.tabAbout, c: 'var(--both)' }
	});
	let tab = $state<TabKey>('customization');
	let canvas: { escape: () => boolean; show?: (key: string, note: string, name: string) => void } | undefined = $state();
	let width = $state(0);

	/* ---- What each tab holds ---- */
	const QUICK: Record<string, QuickOption[]> = {
		words: ['bubbles', 'ipaUnder', 'edgePointers', 'allOrders'],
		ety: ['fullTrees', 'ownPathOnly', 'allStepMeanings', 'compactEty'],
		prefs: ['hideOffensive', 'hideOld', 'showOriginal']
	};
	const isQuick = (k: string): k is QuickOption => QUICK.words.includes(k as never) || QUICK.ety.includes(k as never) || QUICK.prefs.includes(k as never);
	const isLang = (k: string): k is Lang => (LOCALES as readonly string[]).includes(k);
	const isAccess = (k: string): k is AccessOption => k === 'readAloud' || k === 'voiceInput';
	/** Choices that go from less to more, as sliders. */
	const SLIDERS = ['aiMarks', 'buttonWords', 'quickWords', 'navLevel'];
	/** Only the shades of the theme in use: the other's would change nothing in view. */
	const shade = $derived(look.dark ? 'darkShade' : 'lightShade');
	const GROUPS = $derived<Partial<Record<TabKey, Group[]>>>({
		customization: [
			{ key: 'look', name: m.lookTitle, items: ['font', 'palette', shade, 'buttonWords', 'quickWords', 'navLevel', 'quickPlace'] },
			{ key: 'words', name: x.groupWords, items: QUICK.words },
			{ key: 'ety', name: x.groupEty, items: QUICK.ety },
			{ key: 'prefs', name: m.tabPreferences, items: [...QUICK.prefs, 'aiMarks', ...(ads.ready ? ['ads'] : [])] }
		],
		accessibility: [{ key: 'access', items: ['readAloud', 'voiceInput', 'font', 'palette', 'buttonWords'] }],
		languages: [{ key: 'langs', items: [...LOCALES, 'onData'] }]
	});
	const GROUP_C: Record<string, string> = { look: 'var(--a)', words: 'var(--b)', ety: 'var(--ety-root)', prefs: 'var(--both)' };
	const nameOf = (key: string): string =>
		isQuick(key) || isAccess(key) ? m[key] : key === 'onData' ? m.dlOnData : key === 'ads' ? ADS_TEXT[locale].setting : isLang(key) ? m.langName[key] : key in TAB ? TAB[key as TabKey].name : key === 'credits' ? m.creditsLink : m.look[key as LookKey].name;
	const isOn = (key: string): boolean =>
		isQuick(key) || isAccess(key) ? settings[key] : key === 'onData' ? dictionary.fullOnData : key === 'ads' ? ads.answer === 'yes' : isLang(key) ? prefs.saved.includes(key) : true;
	const items = $derived.by((): Record<string, CanvasItem> => {
		if (tab === 'account') return { account: { name: TAB.account.name, c: TAB.account.c, act: 'note' } };
		if (tab === 'licensing')
			return {
				licensing: { name: TAB.licensing.name, c: TAB.licensing.c, act: 'note' },
				credits: { name: m.creditsLink, c: 'var(--both)', act: 'link', href: `${base}/${locale}/credits/` }
			};
		return Object.fromEntries((GROUPS[tab] ?? []).flatMap((g) => g.items.map((key): [string, CanvasItem] => [key, { name: nameOf(key), c: isLang(key) ? `var(--l-${key})` : (GROUP_C[g.key] ?? TAB[tab].c), on: isOn(key), act: 'grow' }])));
	});
	function layout(W: number, H: number, hs: Record<string, number>): Laid {
		if (tab === 'account' || tab === 'licensing') {
			// One circle, with its note open beside it: under it on a phone.
			const r = Math.min(110, W * 0.3);
			const wide = W > 700;
			const two = tab === 'licensing';
			const px = wide ? -r - 100 : two ? -W / 2 + r : 0;
			const discs: Disc[] = [{ key: tab, x: px, y: 0, r }];
			if (two) discs.push(wide ? { key: 'credits', x: px, y: r + 46 + 64, r: 64 } : { key: 'credits', x: W / 2 - 52, y: 0, r: 52 });
			const all = boundsOf(discs);
			return { discs, heads: [], sheets: [], links: tab === 'licensing' ? [{ from: tab, to: 'credits', kind: 'arrow', c: 'var(--both)' }] : [], bounds: W > 700 ? { ...all, x1: -all.x0 } : { ...all, x0: -W / 2, x1: W / 2, y1: all.y1 + 230 } };
		}
		const got = rows(GROUPS[tab]!, W, H, { most: tab === 'customization' ? 190 : 256, order: dir === 'rtl' ? -1 : 1 });
		return { discs: got.discs, heads: got.heads, sheets: [], links: [], bounds: firstView(boundsOf([...got.discs, ...got.heads]), W, H) };
	}

	/* ---- Going from tab to tab: each opens as it was at first ---- */
	export async function go(key?: TabKey) {
		if (key) tab = key;
		await tick();
	}
	/** Escape closes an open note or circle first. True when it did. */
	export const escape = (): boolean => canvas?.escape() ?? false;
	function tabKeys(ev: KeyboardEvent) {
		const by = { ArrowRight: dir === 'rtl' ? -1 : 1, ArrowLeft: dir === 'rtl' ? 1 : -1 }[ev.key];
		const i = TAB_KEYS.indexOf(tab);
		const to = ev.key === 'Home' ? 0 : ev.key === 'End' ? TAB_KEYS.length - 1 : by ? (i + by + TAB_KEYS.length) % TAB_KEYS.length : -1;
		if (to < 0) return;
		ev.preventDefault();
		tab = TAB_KEYS[to];
		tick().then(() => document.getElementById(`adv-tab-${tab}`)?.focus());
	}

	/* ---- The options ---- */
	const lessFirst = (key: LookKey) => [...LOOK_CHOICES[key]].reverse();
	const lookPic = (key: LookKey) => settingPic(key === 'darkShade' ? 'shade' : key === 'quickWords' ? 'buttonWords' : key, (key === 'darkShade' || key === 'lightShade' ? [...LOOK_CHOICES[key]] : lessFirst(key)).indexOf(look[key] as never), locale);

	/** Said at once where speaking can't work at all, or not in every language. */
	let micNote = $state('');
	const refreshUsage = () => void dictionary.usage();
	let adsAbout: AdsAbout | undefined = $state();
	onMount(() => {
		settings.load();
		look.load();
		fonts.load();
		prefs.load();
		dictionary.start(fetch, base).then(refreshUsage);
		const me = here();
		const v = verdict(me.browser, me.system);
		if (v !== 'yes' && v !== 'unsure') micNote = fill(MIC_TEXT[locale].verdict[v], { b: me.browser === 'other' ? MIC_TEXT[locale].otherBrowser : BROWSER_NAME[me.browser] });
	});

	const OWN = 'own:';
	let fontError = $state('');
	let fileInput: HTMLInputElement | undefined = $state();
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
		if (!fonts.list.length) canvas?.escape();
	}

	/* ---- Languages ---- */
	let said = $state('');
	function toggleLang(l: Lang) {
		prefs.toggleLang(l);
		// A language saved here is one the person uses: its data starts downloading.
		if (prefs.saved.includes(l)) dictionary.use(l, true);
	}
	async function get(l: Lang, kind: 'core' | 'full') {
		said = '';
		await dictionary.download(l, kind);
		refreshUsage();
	}
	async function drop_(l: Lang) {
		await dictionary.remove(l);
		said = m.dlRemoved(m.langName[l]);
		refreshUsage();
	}


	/** Those whose explanation takes the room of the picture. */
	const LONG = ['voiceInput', 'onData', 'ads'];
	/** What a setting is set to, in words, where its own control has no room. */
	const valueOf = (key: string): string => (key === 'font' && look.font === 'own' ? (fonts.list.find((f) => f.id === fonts.chosen)?.name ?? '') : m.look[key as LookKey].values[look[key as LookKey]]);
	/** The shorter name, where there is less room. */
	const shortOf = (key: string) => (key === 'onData' ? w.onData : (w.short[key] ?? nameOf(key)));
</script>

{#snippet tabIcon(key: TabKey, size: number)}
	<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
		{#if key === 'customization'}<path d="M14 4l6 6-8 7-5-5zM7 12c-3 1-2 5-4 7 4 1 8 0 9-2" />
		{:else if key === 'languages'}<path d="M4 5h9M8.500 3v2M6 5c.5 3 2.500 5.500 5 6.500M11 5c-.5 3-3 6-6.500 7.500M12.500 21l4-10 4 10M14 17.500h5" />
		{:else if key === 'accessibility'}<circle cx="12" cy="4.500" r="1.800" /><path d="M5 8.500c4.500 1.300 9.500 1.300 14 0M12 9.500v5M12 14.500L8.500 21M12 14.500l3.500 6.500" />
		{:else if key === 'account'}<circle cx="12" cy="8" r="4" /><path d="M4.500 20c1-4 4-6 7.500-6s6.500 2 7.500 6" />
		{:else if key === 'licensing'}<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.800 6h5.600zM19 7l-2.800 6h5.600z" />
		{:else}<circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.500v.1" stroke-width="2.4" />{/if}
	</svg>
{/snippet}

{#snippet sign(key: string)}
	<!-- From too far for its name: its picture, or a language's letters. -->
	{#if isLang(key)}<span class="code" lang="en">{key.toUpperCase()}</span>
	{:else if key === 'readAloud'}<svg viewBox="0 0 24 24" class="icon" width="90" height="90" aria-hidden="true" focusable="false"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
	{:else if key === 'voiceInput'}<svg viewBox="0 0 24 24" class="icon" width="90" height="90" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2" /><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
	{:else if key === 'onData'}<svg viewBox="0 0 24 24" class="icon" width="90" height="90" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.500l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" /></svg>
	{:else if key === 'palette'}<svg viewBox="0 0 90 44" width="150" aria-hidden="true" focusable="false"><circle cx="32" cy="22" r="19" fill="var(--a)" fill-opacity=".35" stroke="var(--a)" stroke-width="2" /><circle cx="58" cy="22" r="19" fill="var(--b)" fill-opacity=".35" stroke="var(--b)" stroke-width="2" /></svg>
	{:else if key === 'quickPlace' || key === 'ads'}<!-- No picture of its own. -->
	{:else}{@html isQuick(key) ? settingPic(key, settings[key], locale) : key === 'font' ? settingPic('font', 0, locale) : lookPic(key as LookKey)}{/if}
{/snippet}

{#snippet pin(o: QuickOption)}
	<label class="pin" title={settings.onScreen.includes(o) ? m.onScreen : m.addToScreen}>
		<input type="checkbox" checked={settings.onScreen.includes(o)} onchange={(e) => settings.setQuick(o, e.currentTarget.checked)} aria-label="{m.addToScreen}: {m[o]}" />
		<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" /></svg>
	</label>
{/snippet}

{#snippet switcher(key: string, on: boolean, set: (v: boolean) => void)}
	<input type="checkbox" role="switch" dir="ltr" class="switch" id="set-{key}" aria-label={nameOf(key)} checked={on} onchange={(e) => set(e.currentTarget.checked)} />
{/snippet}

{#snippet seg(key: LookKey)}
	<div class="seg" role="radiogroup" aria-label={m.look[key].name}>
		{#each LOOK_CHOICES[key] as v (v)}
			<label class:on={look[key] === v}>
				<input type="radio" name="set-{key}-r" value={v} checked={look[key] === v} onchange={() => look.set(key, v as never)} />
				<span>{m.look[key].values[v]}</span>
			</label>
		{/each}
	</div>
{/snippet}

{#snippet circle(key: string, D: number, open: boolean)}
	<!-- What it holds grows with it: its name; then what turns it on; then its picture; and, open, all of its explanation. -->
	{@const t0 = D < 92}
	{@const t2 = D >= 138}
	{@const t3 = D >= 224}
	{@const fs = Math.max(11, Math.min(16.5, D * (t2 ? 0.083 : 0.108)))}
	{@const width = D * (t3 ? 0.76 : 0.82)}
	{#if tab === 'account'}<span class="solo">{@render tabIcon('account', D * 0.42)}</span>
	{:else if key === 'licensing'}<span class="solo">{@render tabIcon('licensing', D * 0.42)}</span>
	{:else if key === 'credits'}<b class="name" style="font-size: {Math.max(12, D * 0.13)}px; width: {width}px">{m.creditsLink}</b>
	{:else if D < 54}
		<span class="tiny">{@render sign(key)}</span>
	{:else}
		{#if (t2 || (D >= 120 && !SLIDERS.includes(key))) && !isLang(key) && !(t3 && LONG.includes(key))}<div class="picture" style="width: {D * (t3 ? 0.4 : 0.44)}px">{@render sign(key)}</div>{/if}
		<b class="name" style="font-size: {isLang(key) ? fs * 1.2 : fs}px; width: {width}px">{t3 ? nameOf(key) : shortOf(key)}</b>
		{#if isLang(key)}{@render language(key, D)}
		{:else if !t0}
			{#if t3}<p class="help" class:long={LONG.includes(key)} style="width: {width}px">{@render help(key)}</p>{/if}
			{#if isQuick(key)}
				<div class="foot" dir="ltr">{#if t2}{@render pin(key)}{/if}{@render switcher(key, settings[key], (v) => settings.set(key, v))}</div>
			{:else if isAccess(key)}
				<div class="foot" dir="ltr">
					{#if key === 'voiceInput' && t3}<button type="button" class="more" {dir} onclick={() => canvas?.show?.(key, 'mic', w.micHow)}>{w.micHow}</button>{/if}
					{@render switcher(key, settings[key], (v) => settings.set(key, v))}
				</div>
			{:else if key === 'onData'}<div class="foot" dir="ltr">{@render switcher(key, dictionary.fullOnData, (v) => dictionary.setFullOnData(v))}</div>
			{:else if key === 'ads'}
				<div class="foot" dir="ltr">
					{#if t3}<button type="button" class="more" {dir} onclick={() => adsAbout?.show()}>{ADS_TEXT[locale].more}</button>{/if}
					{@render switcher(key, ads.answer === 'yes', (v) => ads.set(v ? 'yes' : 'no'))}
				</div>
			{:else if SLIDERS.includes(key)}
				{@const kk = key as LookKey}
				{@const vals = lessFirst(kk)}
				{@const i = vals.indexOf(look[kk] as never)}
				<input type="range" dir="ltr" id="set-{key}" class="slide" style="--at: {(i / (vals.length - 1)) * 100}%; width: {Math.min(140, D * 0.66)}px" min="0" max={vals.length - 1} step="1" value={i} aria-label={nameOf(key)} aria-valuetext={m.look[kk].values[vals[i]]} oninput={(e) => look.set(kk, vals[+e.currentTarget.value] as never)} />
				<span class="now" aria-hidden="true" style="font-size: {fs * 0.88}px; max-width: {D * 0.68}px">{valueOf(key)}</span>
			{:else if !t3}<span class="now" style="font-size: {fs * 0.95}px; max-width: {width * 0.9}px">{valueOf(key)}</span>
			{:else if key === 'palette'}
				<select id="set-{key}" class="list" aria-label={nameOf(key)} value={look.palette} onchange={(e) => look.set('palette', e.currentTarget.value as never)}>
					{#each LOOK_CHOICES.palette as v (v)}<option value={v}>{m.look.palette.values[v]}</option>{/each}
				</select>
			{:else if key === 'font'}
				<div class="foot" dir="ltr">
					<select id="set-{key}" {dir} class="list" class:short={!!fonts.list.length} aria-label={nameOf(key)} value={look.font === 'own' ? OWN + fonts.chosen : look.font} onchange={pickFont}>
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
					{#if fonts.list.length}<button type="button" class="more" {dir} onclick={() => canvas?.show?.(key, 'fonts', w.ownFonts)}>{w.ownFonts}</button>{/if}
				</div>
			{:else}{@render seg(key as LookKey)}{/if}
		{:else if isQuick(key) || isAccess(key) || key === 'onData' || key === 'ads'}<span class="lamp" class:lit={isOn(key)}></span>{/if}
	{/if}
{/snippet}

{#snippet help(key: string)}
	{#if isQuick(key)}{m[`${key}Help`]}{#if settings.ofItem(key)}{' '}<b>{m.itemOnly}</b>{/if}
	{:else if isAccess(key)}{m[`${key}Help`]}{#if key === 'voiceInput' && micNote}{' '}<b>{micNote}</b>{/if}
	{:else if key === 'onData'}{m.dlOnDataHelp}
	{:else if key === 'ads'}{ADS_TEXT[locale].settingHelp}
	{:else if key === 'aiMarks'}{w.aiMarksShort}
	{:else if key === 'font' && fontError}<b role="alert">{fontError}</b>
	{:else}{m.look[key as LookKey].help}{/if}
{/snippet}

{#snippet language(l: Lang, D: number)}
	{@const st = dictionary.langs[l]}
	{@const f = dictionary.manifest?.languages[l]}
	{@const wide = D >= 150}
	{#if wide && AUTONYM[l] !== m.langName[l]}<span class="now" lang={l}>{AUTONYM[l]}</span>{/if}
	{#if wide || st.busy || st.error}
		<p class="help" style="width: {D * 0.76}px; font-size: {D < 200 ? 12 : 13.5}px">
			{#if st.busy}{m.dlProgress(st.busy.kind === 'full' ? m.dlFullPart : m.dlCorePart, m.mb(st.busy.loaded), m.mb(st.busy.total))}
			{:else if st.error}<b role="alert">{m.dlError(st.error)}</b>
			{:else if D < 200 && st.db !== 'none'}{num(locale, (st.db === 'full' ? f?.entries : f?.core_entries) ?? 0)} {cc.words}
			{:else if st.db === 'full'}{m.dlFull(num(locale, f?.entries ?? 0))}{:else if st.db === 'core'}{m.dlCore(num(locale, f?.core_entries ?? 0))}{:else}{m.dlNone}{/if}
			{#if st.memory}{' '}{m.dlMemory}{/if}{#if st.stale}{' '}{m.dlStale}{/if}
		</p>
	{/if}
	{#if D >= 92}
		<div class="foot" dir="ltr">
			{#if f && dictionary.ready && !st.busy}
				{#if (st.db !== 'full' && dictionary.persistent) || st.stale}
					{@const does = m.dlGetFull(m.mb(dictionary.size(l, 'full')))}
					<button type="button" class="pin get" title={does} aria-label="{m.langName[l]}: {does}" onclick={() => get(l, 'full')}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
				{/if}
				{#if st.db !== 'none' && !st.memory && wide}
					<button type="button" class="pin" title={m.dlRemove} aria-label="{m.dlRemove}: {m.langName[l]}" onclick={() => drop_(l)}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
				{/if}
			{/if}
			{@render switcher(l, prefs.saved.includes(l), () => toggleLang(l))}
		</div>
	{/if}
{/snippet}

{#snippet note(key: string)}
	{#if key === 'mic'}<MicHelp {locale} />
	{:else if key === 'fonts'}
		<p>{m.fontAddHelp}</p>
		<ul class="fonts">
			{#each fonts.list as f (f.id)}<li><bdi>{f.name}</bdi><button type="button" class="pin" aria-label={fill(m.fontRemove, { a: f.name })} title={fill(m.fontRemove, { a: f.name })} onclick={() => dropFont(f.id)}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></button></li>{/each}
		</ul>
	{:else if key === 'account'}<p>{m.accountText}</p><p>{m.accountLocal}</p>
	{:else}<p>{m.licensingData}</p>{/if}
{/snippet}

<div class="settings-canvas" dir="ltr" bind:clientWidth={width}>
	<div class="panel" role="tabpanel" id="adv-panel" aria-labelledby="adv-tab-{tab}">
		{#key tab}
			{#if tab === 'about'}<AboutCanvas bind:this={canvas} {locale} manifest={dictionary.manifest} top={width < 1000 ? 116 : 64} {onleave} />
			{:else}<CircleCanvas bind:this={canvas} {locale} label={TAB[tab].name} {layout} {items} {circle} {note} start={tab === 'account' || tab === 'licensing' ? tab : undefined} top={width < 1000 ? 116 : 64} hiddenText={cc.hiddenSetting} {onleave} />{/if}
		{/key}
	</div>
	<div class="stage top">
		<div class="cluster back">
			<button type="button" class="ctl icon" id="settings-back" onclick={onleave} aria-label={w.back} title={w.back}>
				<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</button>
			<h2 id="adv-title" {dir}>{m.advancedTitle}</h2>
		</div>
		<!-- Each tab opens a canvas of its own. -->
		<div class="tabs" role="tablist" tabindex="-1" aria-label={m.advancedTitle} {dir} onkeydown={tabKeys}>
			{#each TAB_KEYS as key (key)}
				<button type="button" role="tab" id="adv-tab-{key}" aria-controls="adv-panel" aria-selected={tab === key} tabindex={tab === key ? 0 : -1} aria-label={TAB[key].name} title={width < 640 ? TAB[key].name : undefined} style="--c: {TAB[key].c}" onclick={() => (tab = key)}><i>{@render tabIcon(key, 18)}</i><span>{TAB[key].name}</span></button>
			{/each}
		</div>
	</div>
	<input bind:this={fileInput} type="file" class="file" tabindex="-1" aria-label={m.fontAdd} accept=".ttf,.otf,.woff,.woff2,font/*" onchange={addFont} />
	<p class="sr-only" aria-live="polite">{said}</p>
</div>
{#if ads.ready}<AdsAbout bind:this={adsAbout} {locale} />{/if}

<style>
	.settings-canvas {
		position: relative;
		width: 100%;
		height: 100%;
	}
	.panel {
		height: 100%;
	}
	.stage.top {
		position: absolute;
		inset: 0;
		z-index: 16;
		pointer-events: none;
	}
	.stage.top > * {
		pointer-events: auto;
	}
	.back {
		position: absolute;
		top: 0.75rem;
		left: 0.75rem;
	}
	.stage .cluster.back {
		padding-inline-end: 1.1rem;
	}
	.back h2 {
		margin: 0;
		font-size: 1rem;
		white-space: nowrap;
	}
	.tabs {
		position: absolute;
		top: 0.75rem;
		/* In the middle of what the title and the button to put back leave. */
		left: calc(50% + 4rem);
		display: flex;
		gap: 0.15rem;
		padding: 0.1rem 0.3rem;
		border: 1px solid var(--hairline);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 2px 10px var(--shadow);
		transform: translateX(-50%);
	}
	.tabs button {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 44px;
		padding: 0 0.7rem 0 0.35rem;
		border: 0;
		border-radius: 999px;
		background: none;
		color: var(--muted);
		font: inherit;
		font-size: 0.9rem;
		white-space: nowrap;
		cursor: pointer;
	}
	.tabs button:dir(rtl) {
		padding: 0 0.35rem 0 0.7rem;
	}
	.tabs i {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border: 2px solid var(--c);
		border-radius: 50%;
		background: var(--surface);
		color: var(--text);
	}
	.tabs button:hover {
		color: var(--text);
	}
	.tabs [aria-selected='true'] {
		background: color-mix(in srgb, var(--c) 20%, transparent);
		color: var(--text);
		font-weight: 650;
	}
	.tabs [aria-selected='true'] i {
		background: color-mix(in srgb, var(--c) 45%, var(--surface));
	}
	.tabs button:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: -2px;
	}
	/* Too narrow for the names beside the title: the tabs go under it, and on a phone only the open one has its name. */
	@media (max-width: 1000px) {
		.tabs {
			top: 3.9rem;
			left: 50%;
		}
	}
	@media (max-width: 760px) {
		.tabs {
			gap: 0;
			padding: 0.1rem 0.15rem;
		}
		.tabs button {
			min-width: 42px;
			justify-content: center;
			gap: 0.25rem;
			padding: 0;
			font-size: 0.85rem;
		}
		.tabs button:not([aria-selected='true']) span {
			display: none;
		}
		.tabs [aria-selected='true'] {
			padding-inline: 0.2rem 0.5rem;
		}
	}
	.name {
		margin: 0;
		font-weight: 650;
		line-height: 1.22;
		overflow-wrap: break-word;
	}
	.picture {
		flex: none;
		margin-block-end: 2px;
	}
	.picture :global(svg),
	.tiny :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	.picture:has(:global(.icon)) {
		width: 46px !important;
	}
	.tiny {
		width: 62%;
	}
	.solo {
		color: var(--c);
	}
	.code {
		font-size: 0.9rem;
		font-weight: 650;
	}
	.help {
		margin: 3px 0 0;
		color: var(--muted);
		font-size: 13.5px;
		line-height: 1.32;
	}
	.help.long {
		font-size: 12.5px;
		line-height: 1.28;
	}
	.help b {
		color: var(--text);
	}
	.now {
		margin-top: 2px;
		overflow: hidden;
		color: var(--muted);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* On or off, where there is no room for the switch. */
	.lamp {
		width: 9px;
		height: 9px;
		margin-top: 4px;
		border: 1.5px solid var(--muted);
		border-radius: 50%;
	}
	.lamp.lit {
		border-color: var(--accent);
		background: var(--accent);
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 9px;
		margin-top: 7px;
	}
	.foot .switch[type='checkbox'] {
		width: 44px;
		height: 24px;
		margin: 0;
	}
	.foot .switch[type='checkbox']::after {
		top: 4px;
		inset-inline-start: 4px;
	}
	.foot .switch[type='checkbox']:checked::after {
		inset-inline-start: 24px;
	}
	.pin {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 1.5px solid var(--border);
		border-radius: 50%;
		background: none;
		color: var(--muted);
		cursor: pointer;
	}
	.pin:hover {
		border-color: var(--accent);
		color: var(--text);
	}
	.pin input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.pin:has(input:checked) {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-text);
	}
	.pin.get {
		border-color: var(--accent);
		color: var(--accent);
	}
	.pin:has(input:focus-visible),
	.seg label:has(input:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.more {
		min-height: 30px;
		padding: 3px 10px;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: none;
		color: var(--text);
		font: inherit;
		font-size: 12.5px;
		cursor: pointer;
	}
	.more:hover {
		border-color: var(--accent);
	}
	.list {
		max-width: 158px;
		min-height: 34px;
		margin-top: 7px;
		padding: 0 6px;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 13.5px;
	}
	.foot .list {
		margin-top: 0;
	}
	.list.short {
		max-width: 96px;
	}
	.seg {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 4px;
		max-width: 80%;
		margin-top: 7px;
	}
	.seg label {
		position: relative;
		padding: 5px 9px;
		border: 1px solid var(--border);
		border-radius: 999px;
		color: var(--muted);
		font-size: 12.5px;
		line-height: 1.3;
		cursor: pointer;
	}
	.seg input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	.seg .on {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 22%, transparent);
		color: var(--text);
		font-weight: 600;
	}
	.slide {
		height: 24px;
		margin: 2px 0 0;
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
		width: 18px;
		height: 18px;
		margin-top: -6px;
		border: 3px solid var(--surface);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.slide::-moz-range-thumb {
		width: 13px;
		height: 13px;
		border: 3px solid var(--surface);
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	:is(button, select, .slide, .switch):focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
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
	}
	.file {
		display: none;
	}
</style>
