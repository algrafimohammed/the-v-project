<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { siteBase } from '#lib/base.ts';
	import { browser, dev } from '$app/env';
	import { AUTONYM, LOCALES, LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { prefs, type Screen } from '#lib/prefs.svelte.ts';
	import { saved } from '#lib/saved.svelte.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import AdvancedSettings from '#lib/components/AdvancedSettings.svelte';
	import { myIpa } from '#lib/myipa.svelte.ts';
	import NewHints from '#lib/components/NewHints.svelte';
	import PageZoom from '#lib/components/PageZoom.svelte';
	import ReportBox from '#lib/components/ReportBox.svelte';
	import RootCard from '#lib/components/RootCard.svelte';
	import ChoiceBar from '#lib/components/ChoiceBar.svelte';
	import { REPORT_TEXT } from '#lib/i18n-report.ts';
	import AdStrip from '#lib/components/AdStrip.svelte';
	import { adsOn, placeFor } from '#lib/ads.ts';
	import { ads } from '#lib/ads.svelte.ts';
	import '@fontsource-variable/noto-naskh-arabic';
	import '@fontsource-variable/vazirmatn';
	// Fonts for the font choice in the settings; each downloads only when it is chosen.
	import '@fontsource-variable/noto-sans-arabic';
	import '@fontsource/amiri/400.css';
	import '@fontsource/amiri/700.css';
	import '@fontsource/atkinson-hyperlegible/400.css';
	import '@fontsource/atkinson-hyperlegible/700.css';
	import { look } from '#lib/look.svelte.ts';
	import { emerge, pop } from '#lib/motion.ts';
	import '../../app.css';
	import '#lib/canvas.css';

	const base = siteBase();

	let { data, children } = $props();
	const locale = $derived(data.locale as Locale);
	const m = $derived(t(locale));
	const dir = $derived(LOCALE_DIR[locale]);

	// The page's own path, from its language on. (Not cut by the length of `base`: that is a relative path while the pages are prebuilt.)
	const here = $derived(page.url.pathname.slice(page.url.pathname.indexOf(`/${locale}/`)));
	// Path after the locale, so the language switch keeps you on the same page.
	const rest = $derived(here.split('/').slice(2).join('/'));
	const search = $derived(browser ? page.url.search : '');
	// The three functions are canvas pages: no page padding, the plane fills the main area.
	// A saved item open on its own screen is a canvas page too.
	/** About and its pages are canvases of notes and circles. */
	const ABOUT = ['about/', 'credits/', 'etymology/', 'contribute/', 'words/'];
	const isCanvas = $derived(
		['', 'across/', 'meaning/', 'canvas/', ...ABOUT].some((p) => here === `/${locale}/${p}`) ||
			(here === `/${locale}/saved/` && browser && (saved.held?.id ?? '') === page.url.searchParams.get('open')) ||
			(here === `/${locale}/saved/` && browser && saved.items.some((x) => x.id === page.url.searchParams.get('open')))
	);

	/** Where an ad may stand on this screen, if anywhere (ads.ts). */
	let width = $state(0);
	let height = $state(0);
	const adPlace = $derived(browser && adsOn() ? placeFor({ locale, path: here, words: ads.words, width, height }) : null);

	type Item = { href: string; label: string; icon: string; screen?: Screen };
	const nav = $derived<Item[][]>([
		[
			{ href: `/${locale}/`, label: m.navCompare, icon: 'compare', screen: 'compare' },
			{ href: `/${locale}/across/`, label: m.navAcross, icon: 'across', screen: 'across' },
			{ href: `/${locale}/canvas/`, label: m.navCanvas, icon: 'canvas', screen: 'canvas' }
		],
		[
			{ href: `/${locale}/saved/`, label: m.navSaved, icon: 'saved' },
			{ href: `/${locale}/help/`, label: m.navHelp, icon: 'help' }
		]
	]);
	// Going back to a canvas brings back what was on it.
	const linkFor = (item: Item) => `${base}${item.href}${item.screen && here !== item.href ? prefs.restore(item.screen) : ''}`;
	let advanced: AdvancedSettings | undefined = $state();
	let advBtn: HTMLButtonElement | undefined = $state();
	let reportBox: ReportBox | undefined = $state();
	let reportBtn: HTMLButtonElement | undefined = $state();

	// Collapsed: an icon rail. On small screens the open menu covers the page and closes after a choice.
	// Known from the start in the browser, so the menu doesn't open and slide shut as the page loads; until this
	// script has loaded, data-nav from app.html keeps it closed.
	const NARROW = '(max-width: 640px)';
	const keptShut = () => {
		try {
			return localStorage.getItem('nav-collapsed') === '1';
		} catch {
			return false; // private mode
		}
	};
	let narrow = $state(browser && matchMedia(NARROW).matches);
	let collapsed = $state(browser && (matchMedia(NARROW).matches || keptShut()));
	let toggleBtn: HTMLButtonElement | undefined = $state();
	/** The phone's menu button: closed, the menu is this one button in the corner, and the page has the whole width. */
	let floatBtn: HTMLButtonElement | undefined = $state();

	onMount(() => {
		delete document.documentElement.dataset.nav;
		saved.load();
		prefs.load();
		settings.load();
		look.load();
		myIpa.load();
		ads.load();
		keepOffline();
		const mq = matchMedia(NARROW);
		const apply = () => {
			narrow = mq.matches;
			collapsed = narrow || keptShut();
		};
		mq.addEventListener('change', apply);
		return () => mq.removeEventListener('change', apply);
	});

	/** Starts the service worker, which keeps the site on the device: after what the page itself needs, so it never waits behind it. */
	async function keepOffline() {
		if (dev || !('serviceWorker' in navigator)) return;
		if (document.readyState !== 'complete') await new Promise((r) => window.addEventListener('load', r, { once: true }));
		await dictionary.settled();
		navigator.serviceWorker.register(`${base}/service-worker.js`, { type: 'module' }).catch(() => {});
	}

	async function toggle() {
		collapsed = !collapsed;
		settingsOpen = false;
		langsOpen = false;
		if (!narrow) {
			try {
				localStorage.setItem('nav-collapsed', collapsed ? '1' : '0');
			} catch {
				/* private mode */
			}
			return;
		}
		// On a phone the button that opens the menu and the one that closes it are two: the focus goes along.
		await tick();
		(collapsed ? floatBtn : toggleBtn)?.focus();
	}

	// Dark is the default; the choice is kept on this device. app.html applies it before the first paint.
	const toggleTheme = () => look.setDark(!look.dark);

	function closeOverlay() {
		if (narrow && !collapsed) collapsed = true;
	}

	// The server sets <html lang dir>; after in-app navigation to another language, update them here.
	// The page frame itself stays left to right in every language; only the text inside follows the language.
	$effect(() => {
		document.documentElement.lang = locale;
		document.documentElement.dir = LOCALE_DIR[locale];
	});

	function remember(l: Locale) {
		try {
			localStorage.setItem('locale', l);
		} catch {
			/* private mode: nothing to keep */
		}
		settingsOpen = false;
		langsOpen = false;
		closeOverlay();
	}

	// Settings: four small buttons. The open menu shows them in a row; the collapsed rail has a gear that opens them.
	let settingsOpen = $state(false);
	let langsOpen = $state(false);
	let gearBtn: HTMLButtonElement | undefined = $state();
	let langBtn: HTMLButtonElement | undefined = $state();
	let firstSetting: HTMLButtonElement | undefined = $state();
	const siteLangs = $derived(prefs.shown(LOCALES).includes(locale) ? prefs.shown(LOCALES) : [locale, ...prefs.shown(LOCALES)]);

	/** Where each settings button comes from: the gear, below them in the narrow menu and at the start of the row in the open one. */
	const away = (i: number) => (collapsed ? { x: 0, y: (4 - i) * 46, i: 3 - i } : { x: -i * 60, y: 0, i });

	/** After a window opened from the menu closes. The Escape that closes it can close the menu on a phone too: then its button is what is left. */
	async function focusBack(to: () => HTMLElement | undefined) {
		await tick();
		(narrow && collapsed ? floatBtn : to())?.focus();
	}
	async function toggleSettings() {
		settingsOpen = !settingsOpen;
		langsOpen = false;
		if (settingsOpen) {
			await tick();
			firstSetting?.focus();
		}
	}
	async function toggleLangs() {
		langsOpen = !langsOpen;
		if (langsOpen) {
			await tick();
			document.querySelector<HTMLElement>('#site-langs a')?.focus();
		}
	}
	function onwindowkey(ev: KeyboardEvent) {
		if (ev.key !== 'Escape') return;
		if (langsOpen) {
			langsOpen = false;
			langBtn?.focus();
		} else if (settingsOpen) {
			settingsOpen = false;
			gearBtn?.focus();
		} else if (narrow && !collapsed) {
			toggle();
		}
	}
	function onwindowdown(ev: PointerEvent) {
		if ((settingsOpen || langsOpen) && !(ev.target as Element).closest('.settings, dialog')) {
			settingsOpen = false;
			langsOpen = false;
		}
	}
</script>

<svelte:head>
	{#each LOCALES as l (l)}
		<link rel="alternate" hreflang={l} href="{base}/{l}/{rest}" />
	{/each}
</svelte:head>

<svelte:window onkeydown={onwindowkey} onpointerdown={onwindowdown} bind:innerWidth={width} bind:innerHeight={height} />

<a class="skip" href="#main" {dir}>{m.skip}</a>

<div class="shell" class:collapsed class:narrow class:text={!isCanvas} dir="ltr">
	<button type="button" class="rail-btn float" bind:this={floatBtn} inert={narrow && !collapsed} aria-expanded={!collapsed} aria-label={m.expandNav} onclick={toggle}>
		<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
	</button>
	<!-- Closed on a phone it is off the screen: nothing in it is to be reached. -->
	<aside class="sidebar" aria-label={m.menu} inert={narrow && collapsed}>
		<div class="brand-row">
			<a class="brand" href="{base}/{locale}/" aria-label={collapsed ? m.siteName : undefined} onclick={closeOverlay}>
				<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
					<circle cx="12" cy="16" r="9" />
					<circle cx="20" cy="16" r="9" />
				</svg>
				<span class="label" {dir}>{m.siteName}</span>
			</a>
			<button
				type="button"
				class="rail-btn toggle"
				bind:this={toggleBtn}
				aria-expanded={!collapsed}
				aria-label={collapsed && !narrow ? m.expandNav : m.collapseNav}
				onclick={toggle}
			>
				<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
					{#if collapsed}
						<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
					{:else}
						<path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
					{/if}
				</svg>
				<span class="tip" aria-hidden="true" {dir}>{collapsed ? m.expandNav : m.collapseNav}</span>
			</button>
		</div>

		<nav aria-label={m.navLabel}>
			{#each nav as list, gi (gi)}
				<ul class="nav" class:more={gi > 0}>
					{#each list as item (item.href)}
						<li>
							<a
								class="menu-link"
								href={linkFor(item)}
								aria-current={here === item.href ? 'page' : undefined}
								aria-label={collapsed ? item.label : undefined}
								onclick={closeOverlay}
							>
								<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
									{#if item.icon === 'compare'}
										<circle cx="9" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2" />
										<circle cx="15" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2" />
									{:else if item.icon === 'across'}
										<circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2" />
										<circle cx="12" cy="3.5" r="2" fill="none" stroke="currentColor" stroke-width="1.7" />
										<circle cx="20" cy="15.5" r="2" fill="none" stroke="currentColor" stroke-width="1.7" />
										<circle cx="4" cy="15.5" r="2" fill="none" stroke="currentColor" stroke-width="1.7" />
									{:else if item.icon === 'meaning'}
										<circle cx="7.5" cy="7.5" r="5" fill="none" stroke="currentColor" stroke-width="1.8" />
										<circle cx="16.5" cy="7.5" r="5" fill="none" stroke="currentColor" stroke-width="1.8" />
										<circle cx="7.5" cy="16.5" r="5" fill="none" stroke="currentColor" stroke-width="1.8" />
										<circle cx="16.5" cy="16.5" r="5" fill="none" stroke="currentColor" stroke-width="1.8" />
										<circle cx="12" cy="12" r="2" fill="currentColor" />
									{:else if item.icon === 'canvas'}
										<!-- A study board on its stand, with a pinned note and a word circle linked to it. -->
										<rect x="3" y="3" width="18" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.9" />
										<path d="M8.5 16l-2.5 5M15.5 16l2.5 5M12 16v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
										<rect x="6" y="6.5" width="5" height="4.5" rx="0.6" fill="none" stroke="currentColor" stroke-width="1.6" />
										<circle cx="8.5" cy="6.5" r="1" fill="currentColor" />
										<circle cx="16" cy="9.5" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6" />
										<path d="M11 8.8h2.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
									{:else if item.icon === 'saved'}
										<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" />
									{:else}
										<!-- An open book. -->
										<path d="M12 6.5C10 5 7 4.5 3 4.5v13.5c4 0 7 .5 9 2 2-1.5 5-2 9-2V4.5c-4 0-7 .5-9 2zM12 6.5V20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" />
									{/if}
								</svg>
								<span class="label" {dir}>{item.label}</span>
								<span class="tip" aria-hidden="true" {dir}>{item.label}</span>
							</a>
						</li>
					{/each}
				</ul>
			{/each}
		</nav>

		<div class="bottom settings">
			{#if settingsOpen || !collapsed}
				<!-- In the narrow menu the four come up out of the gear one by one, and go back into it. -->
				<div id="settings-menu" class="settings-row" class:out={collapsed && !settingsOpen} role="group" aria-label={m.settings} transition:pop={{ from: collapsed ? 'bottom' : 'left bottom', duration: 220 }}>
					<button type="button" class="rail-btn" transition:emerge|global={away(0)} role="switch" aria-checked={look.dark} aria-label={m.darkMode} bind:this={firstSetting} onclick={toggleTheme}>
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
							<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill={look.dark ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
						</svg>
						<span class="tip up" aria-hidden="true" {dir}>{m.darkMode}</span>
					</button>
					<button
						type="button"
						class="rail-btn"
						transition:emerge|global={away(1)}
						bind:this={langBtn}
						aria-label={m.siteLanguage}
						aria-expanded={langsOpen}
						aria-controls="site-langs"
						onclick={toggleLangs}
					>
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
							<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2" />
							<path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" />
						</svg>
						<span class="tip up" aria-hidden="true" {dir}>{m.siteLanguage}</span>
					</button>
					<button
						type="button"
						class="rail-btn"
						transition:emerge|global={away(2)}
						aria-label={m.advanced}
						aria-haspopup="dialog"
						bind:this={advBtn}
						onclick={() => advanced?.open()}
					>
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
							<path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
							<circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="1.9" />
							<circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="1.9" />
						</svg>
						<span class="tip up" aria-hidden="true" {dir}>{m.advanced}</span>
					</button>
					<button
						type="button"
						class="rail-btn"
						transition:emerge|global={away(3)}
						aria-label={REPORT_TEXT[locale].open}
						aria-haspopup="dialog"
						bind:this={reportBtn}
						onclick={() => reportBox?.open()}
					>
						<!-- A speech bubble with an exclamation mark. -->
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
							<path d="M5 4h14a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 19 17h-6.5L8 21v-4H5a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
							<path d="M12 7.2v3.8M12 13.7v.3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
						</svg>
						<span class="tip up" aria-hidden="true" {dir}>{REPORT_TEXT[locale].open}</span>
					</button>
					{#if langsOpen}
						<ul id="site-langs" class="site-langs" {dir} aria-label={m.siteLanguage} transition:pop={{ from: collapsed ? 'left' : 'bottom' }}>
							{#each siteLangs as l (l)}
								<li>
									<a
										class="menu-link"
										href="{base}/{l}/{rest}{search}"
										lang={l}
										hreflang={l}
										aria-current={l === locale ? 'true' : undefined}
										onclick={() => remember(l)}><bdi>{AUTONYM[l]}</bdi></a
									>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/if}
			{#if collapsed}
				<button
					type="button"
					class="rail-btn gear"
					transition:pop={{ from: 'center', duration: 200 }}
					bind:this={gearBtn}
					aria-expanded={settingsOpen}
					aria-controls="settings-menu"
					aria-label={m.settings}
					onclick={toggleSettings}
				>
					<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
						<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2" />
						<path
							d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
							fill="none"
							stroke="currentColor"
							stroke-width="1.7"
						/>
					</svg>
					<span class="tip" aria-hidden="true" {dir}>{m.settings}</span>
				</button>
			{/if}
		</div>
	</aside>

	{#if narrow && !collapsed}
		<!-- A mouse and touch shortcut only: the menu button and Escape close it too. -->
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="scrim" aria-hidden="true" onclick={() => (collapsed = true)}></div>
	{/if}

	<AdvancedSettings bind:this={advanced} {locale} onclosed={() => focusBack(() => (advBtn?.isConnected ? advBtn : gearBtn))} />
	<ReportBox bind:this={reportBox} {locale} dataVersion={data.dataVersion} onclosed={() => focusBack(() => (settingsOpen || !collapsed ? reportBtn : gearBtn))} />
	<RootCard {locale} />
	<PageZoom {locale} canvas={isCanvas} />
	<ChoiceBar />

	<div class="view">
		<main id="main" tabindex="-1" class:canvas={isCanvas} {dir}>
			{#if isCanvas}
				{@render children()}
			{:else}
				<div class="wrap page steady">
					{@render children()}
					{#if adPlace === 'page'}<AdStrip {locale} place="page" path={here} />{/if}
				</div>
			{/if}
		</main>
		{#if adPlace === 'canvas'}<AdStrip {locale} place="canvas" path={here} />{/if}
	</div>
</div>
<NewHints {locale} {here} />

<style>
	/* Opening and closing: the frame slides, the names of the pages fade in beside their icons, which stay where they are. */
	.shell {
		--rail: 4.5rem;
		--side: 15.5rem;
		--slide: 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
		display: grid;
		grid-template-columns: var(--side) minmax(0, 1fr);
		height: 100dvh;
		transition: grid-template-columns var(--slide);
	}
	.shell.collapsed {
		grid-template-columns: var(--rail) minmax(0, 1fr);
	}
	.shell.narrow {
		grid-template-columns: minmax(0, 1fr);
	}

	.sidebar {
		position: relative;
		z-index: 30;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-width: 0;
		height: 100dvh;
		padding: 0.75rem 0.6rem;
		background: var(--surface);
		border-inline-end: 1px solid var(--hairline);
		overflow-y: auto;
		overflow-x: hidden;
	}
	/* The icon rail lets its tooltips stick out past its edge. */
	.collapsed .sidebar {
		overflow: visible;
	}
	/* On a phone the menu lies over the page and slides in from its side; closed, only its button is left. */
	.narrow .sidebar {
		position: fixed;
		inset-block: 0;
		left: 0;
		width: min(var(--side), 85vw);
		overflow: hidden auto;
		box-shadow: 0 0 40px rgb(0 0 0 / 0.3);
		transition:
			transform var(--slide),
			visibility 0s;
	}
	.narrow.collapsed .sidebar {
		visibility: hidden;
		transform: translateX(-100%);
		box-shadow: none;
		transition:
			transform var(--slide),
			visibility 0s 260ms;
	}
	.rail-btn.float {
		display: none;
	}
	.narrow .rail-btn.float {
		position: fixed;
		top: 0.6rem;
		left: 0.6rem;
		z-index: 24;
		display: grid;
		border: 1px solid var(--hairline);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
	}
	.narrow.text .rail-btn.float {
		top: 0.3rem;
		box-shadow: none;
	}
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 25;
		border: 0;
		background: rgb(0 0 0 / 0.35);
		animation: scrim-in 200ms ease-out;
	}
	@keyframes scrim-in {
		from {
			opacity: 0;
		}
	}

	.brand-row {
		position: relative;
		flex: none;
		height: 44px;
		transition: height var(--slide);
	}
	.collapsed:not(.narrow) .brand-row {
		height: 92px;
	}
	.rail-btn.toggle {
		position: absolute;
		top: 0;
		left: calc(100% - 44px);
		transition:
			top var(--slide),
			left var(--slide),
			background 0.15s;
	}
	.collapsed:not(.narrow) .rail-btn.toggle {
		top: 48px;
		left: calc(50% - 22px);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 44px;
		margin-inline-end: 44px;
		padding-inline: calc(1.65rem - 1rem) 0;
		font-weight: 800;
		font-size: 1.15rem;
		color: var(--text);
		text-decoration: none;
	}
	.brand-mark {
		width: 2rem;
		height: 2rem;
		flex: none;
	}
	.brand-mark circle:first-child {
		fill: var(--a);
		opacity: 0.85;
	}
	.brand-mark circle:last-child {
		fill: var(--b);
		opacity: 0.85;
	}

	.rail-btn {
		position: relative;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		flex: none;
		border: 0;
		border-radius: var(--radius);
		background: transparent;
		color: var(--text);
		cursor: pointer;
	}
	.rail-btn:hover {
		background: var(--chip-bg);
	}

	.nav {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.nav a {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 48px;
		/* The icon in the middle of the closed menu, where it stays when the menu opens. */
		padding-inline: calc((var(--rail) - 1.2rem) / 2 - 11px) 0;
		border-radius: var(--radius);
		color: var(--text);
		text-decoration: none;
		font-weight: 600;
	}
	.nav a svg {
		flex: none;
	}
	.nav.more {
		margin-block-start: 0.5rem;
		padding-block-start: 0.5rem;
		border-block-start: 1px solid var(--hairline);
	}
	.label {
		flex: 1 1 0;
		min-width: 0;
		overflow: hidden;
		line-height: 1.5;
		white-space: nowrap;
		text-align: left;
		transition:
			opacity 180ms ease-out 60ms,
			visibility 0s;
	}
	.collapsed:not(.narrow) .label {
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 100ms ease-out,
			visibility 0s 100ms;
	}
	/* Closed, the logo and the icons fill their places. */
	.collapsed:not(.narrow) .brand {
		margin-inline-end: 0;
		gap: 0;
	}

	.bottom {
		position: relative;
		margin-block-start: auto;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.4rem;
	}
	.collapsed .bottom {
		align-items: center;
	}
	.settings-row {
		position: relative;
		display: flex;
		gap: 0.25rem;
		padding: 0.25rem;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
	}
	.collapsed .settings-row {
		flex-direction: column;
	}
	/* On its way back into the gear it takes no room, so the gear stays where it is. */
	.settings-row.out {
		position: absolute;
		bottom: 48px;
	}
	.gear :global(svg) {
		transition: rotate 0.25s;
	}
	.gear[aria-expanded='true'] :global(svg) {
		rotate: 60deg;
	}
	/* In the open menu the settings are part of the menu, not a pop-up. */
	.shell:not(.collapsed) .settings-row {
		width: 100%;
		box-sizing: border-box;
		justify-content: space-around;
		background: transparent;
		box-shadow: none;
	}
	.rail-btn[aria-checked='true'] {
		color: var(--accent);
	}
	.site-langs {
		position: absolute;
		inset-block-end: calc(100% + 0.35rem);
		left: 0;
		z-index: 45;
		list-style: none;
		margin: 0;
		padding: 0.25rem;
		/* As wide as the names, which all stand on one side: the one the app's language starts from. */
		width: max-content;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
	}
	.collapsed .site-langs {
		inset-block-end: auto;
		inset-block-start: 0;
		left: calc(100% + 0.5rem);
	}
	.site-langs a {
		display: flex;
		align-items: center;
		min-height: 40px;
		padding-inline: 0.85rem;
		border-radius: var(--radius);
		color: var(--text);
		text-decoration: none;
		font-weight: 600;
	}

	/* Tooltips for the icon rail, shown on hover and keyboard focus. The menu is always on the
	   left, so side tips open to the right in every language. */
	.tip {
		display: none;
	}
	.collapsed .nav a:hover .tip,
	.collapsed .nav a:focus-visible .tip,
	.rail-btn:hover .tip,
	.rail-btn:focus-visible .tip {
		display: block;
		position: absolute;
		left: calc(100% + 0.5rem);
		right: auto;
		top: 50%;
		transform: translateY(-50%);
		z-index: 40;
		padding: 0.25rem 0.6rem;
		border-radius: 0.4rem;
		background: var(--text);
		color: var(--bg);
		font-size: 0.85rem;
		font-weight: 600;
		white-space: nowrap;
		pointer-events: none;
	}

	/* In the open menu the settings tips sit above the settings row, inside the menu's width,
	   and wrap when long, so none is cut off at the edge. */
	:not(.collapsed) .settings-row .rail-btn {
		position: static;
	}
	:not(.collapsed) .settings-row .rail-btn:hover .tip.up,
	:not(.collapsed) .settings-row .rail-btn:focus-visible .tip.up {
		left: 0;
		top: auto;
		bottom: calc(100% + 0.4rem);
		transform: none;
		width: max-content;
		max-width: 13.5rem;
		white-space: normal;
		line-height: 1.35;
	}
	/* A closed menu before this page's script has loaded (app.html sets data-nav): the same as .collapsed and .narrow. */
	:global([data-nav='shut']) .shell {
		grid-template-columns: var(--rail) minmax(0, 1fr);
	}
	:global([data-nav='shut']) .sidebar {
		overflow: visible;
	}
	:global([data-nav='shut']) .brand-row {
		height: 92px;
	}
	:global([data-nav='shut']) .rail-btn.toggle {
		top: 48px;
		left: calc(50% - 22px);
	}
	:global([data-nav='shut']) .label,
	:global([data-nav='shut']) .settings-row {
		display: none;
	}
	:global([data-nav='narrow']) .shell {
		grid-template-columns: minmax(0, 1fr);
	}
	:global([data-nav='narrow']) .sidebar {
		display: none;
	}
	:global([data-nav='narrow']) .rail-btn.float {
		position: fixed;
		top: 0.6rem;
		left: 0.6rem;
		z-index: 24;
		display: grid;
	}

	/* The page, and under a canvas the strip an ad may have (AdStrip.svelte). */
	.view {
		display: flex;
		flex-direction: column;
		min-width: 0;
		height: 100dvh;
	}
	main {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow-y: auto;
	}
	main:focus {
		outline: none;
	}
	main.canvas {
		overflow: hidden;
	}
	/* The phone's menu button has a strip of its own above a page of text. */
	.narrow.text main {
		height: calc(100dvh - 3.4rem);
		margin-block-start: 3.4rem;
	}
	.page {
		padding-block: 1.5rem 3rem;
	}
</style>
