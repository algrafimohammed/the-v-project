<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { DEMO, DEMO_WORDS } from '#lib/i18n-demo.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import type { ScreenKey } from '#lib/i18n-manual.ts';
	import DemoBoard, { type DemoWord } from './DemoBoard.svelte';
	import LinkSymbol from './LinkSymbol.svelte';

	const base = siteBase();

	/** Each screen as a small one that works, one step at a time: a step is done by doing it, or passed with Next. */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const d = $derived(DEMO[locale]);
	const dir = $derived(locale === 'ar' || locale === 'fa' ? 'rtl' : 'ltr');
	const SCREENS = $derived<[ScreenKey, string, string][]>([
		['compare', m.navCompare, `/${locale}/`],
		['across', m.navAcross, `/${locale}/across/`],
		['canvas', m.navCanvas, `/${locale}/canvas/`],
		['saved', m.navSaved, `/${locale}/saved/`],
		['languages', m.navLanguages, `/${locale}/languages/`]
	]);

	let screen = $state<ScreenKey>('compare');
	let step = $state(0);
	/** The last step was done, not only passed. */
	let finished = $state(false);
	const caps = $derived(x.caps[screen]);
	const last = $derived(step === caps.length - 1);

	let words = $state<DemoWord[]>([]);
	let board: DemoBoard | undefined = $state();
	let picker = $state(false);
	/* The study board. */
	let menu = $state(false);
	let kind = $state(0);
	let ghost = $state(false);
	let sel = $state<string | null>(null);
	let picking = $state<string[] | null>(null);
	let linked = $state(false);
	let kept = $state(false);
	/* Saved, and languages. */
	let opened = $state<number | null>(null);
	let onBoard = $state<number[]>([]);
	let used = $state<Lang[]>([]);
	let got = $state<Partial<Record<Lang, 'busy' | 'here'>>>({});
	let to = $state<'ar' | 'it' | 'fa'>('it');

	const word = (i: number, x0: number, y0 = 0, r = 172): DemoWord => ({ ...DEMO_WORDS[i], lang: DEMO_WORDS[i].uid, x: x0, y: y0, r });
	const across = (l: 'ar' | 'it' | 'fa'): DemoWord => ({ uid: 'across', lang: 'en', text: 'head', x: 0, y: 12, r: 222, own: [], to: l });
	const LEFT: DemoWord = { uid: 'ar', lang: 'ar', text: 'رأس', x: -165, y: 0, r: 128, own: ['body', 'begin'] };
	const NEW = (i: number, at: { x: number; y: number }): DemoWord =>
		i === 0
			? { uid: 'new', lang: 'en', text: 'head', ...at, r: 128, own: ['mind', 'foam'] }
			: i === 1
				? { uid: 'new', lang: 'en', text: 'head', ...at, r: 170, own: [], to: 'it' }
				: { uid: 'new', lang: 'en', text: i === 2 ? 'head' : d.noteText, ...at, r: i === 2 ? 110 : 90, own: [], box: i === 2 ? 'ety' : 'note' };

	/** Sets a screen as it is at the start of a step. */
	function go(k: ScreenKey, i: number) {
		screen = k;
		step = i;
		finished = picker = menu = ghost = linked = kept = false;
		sel = picking = null;
		board?.reset();
		if (k === 'compare') words = [[], [word(0, 0)], [word(0, -98), word(1, 98)]][i];
		else if (k === 'across') words = i ? [across(to)] : [];
		else if (k === 'canvas') {
			ghost = i === 1;
			words = i === 2 ? [LEFT, NEW(kind, { x: 165, y: 0 })] : [LEFT];
		} else if (k === 'saved') {
			opened = null;
			onBoard = [];
			words = [word(0, -98), word(1, 98)];
		} else if (!i) {
			used = [];
			got = {};
		}
	}
	const did = (i: number) => {
		if (step !== i) return;
		if (last) finished = true;
		else step = i + 1;
	};
	const next = () => (last ? go(SCREENS[(SCREENS.findIndex(([k]) => k === screen) + 1) % SCREENS.length][0], 0) : go(screen, step + 1));

	function add(i: number) {
		picker = false;
		board?.reset();
		const all = [...words, word(i, 0)];
		// One stands in the middle; two overlap; a third goes under them.
		const at: [number, number][] = all.length === 1 ? [[0, 0]] : all.length === 2 ? [[-98, 0], [98, 0]] : [[-98, -62], [98, -62], [0, 98]];
		words = all.map((w, n) => ({ ...w, x: at[n][0], y: at[n][1], r: all.length === 3 ? 150 : 172 }));
		did(Math.min(words.length, 2) - 1);
	}
	function acted(what: string, uid: string, joined?: boolean) {
		if (screen === 'compare' && what === 'move' && joined === false && words.length > 1) did(2);
		if (screen === 'across' && (what === 'target' || what === 'press')) did(1);
		if (screen === 'canvas' && what === 'pick' && step === 2 && !linked) {
			if (picking) picking = picking.includes(uid) ? picking.filter((u) => u !== uid) : [...picking, uid];
			else sel = uid;
		}
		if (screen === 'canvas' && what === 'remove' && !uid) linked = false;
	}
	function placed(at: { x: number; y: number }) {
		if (screen !== 'canvas' || !ghost) return;
		ghost = false;
		// Beside what is there already, however near it was pressed.
		words = [LEFT, NEW(kind, { x: Math.max(120, at.x), y: Math.max(-90, Math.min(90, at.y)) })];
		did(1);
	}
	function fetch_(l: Lang) {
		got = { ...got, [l]: 'busy' };
		setTimeout(() => {
			got = { ...got, [l]: 'here' };
			did(1);
		}, 1300);
	}
	const left = $derived(DEMO_WORDS.map((w, i) => ({ ...w, i })).filter((w) => !words.some((o) => o.uid === w.uid)));
	const LANGS: Lang[] = ['ar', 'en', 'it', 'fa'];
</script>

{#snippet arrowDown()}<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>{/snippet}

{#snippet controls()}
	{#if screen === 'canvas'}
		{#if sel && !linked && step === 2}
			<div class="cluster"><button type="button" class="ctl icon only" class:hot={!picking} aria-pressed={!!picking} aria-label={m.linkStart} title={m.linkStart} onclick={() => (picking = picking ? null : [sel!])}><LinkSymbol size={18} /></button></div>
		{/if}
		<div class="cluster">
			<button type="button" class="ctl icon only" class:hot={linked && !kept} aria-pressed={kept} aria-label={kept ? m.savedState : m.saveCanvas} title={kept ? m.savedState : m.saveCanvas} onclick={() => (kept = !kept)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill={kept ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg></button>
			<span class="grp" {dir}><button type="button" class="ctl primary" onclick={() => ((ghost = true), (menu = false), did(0))}>{x.add} +</button><button type="button" class="ctl primary arrow" class:hot={step === 0 && !menu} aria-label={m.chooseAdd} aria-expanded={menu} onclick={() => (menu = !menu)}>{@render arrowDown()}</button></span>
		</div>
		{#if menu}
			<div class="pop" {dir}>{#each x.kinds as name, i (name)}<button type="button" onclick={() => ((kind = i), (menu = false), (ghost = true), (words = [LEFT]), did(0))}><i style="--c: {['var(--a)', 'var(--l-it)', 'var(--ety-root)', 'var(--note-border)'][i]}"></i>{name}</button>{/each}</div>
		{/if}
	{:else if screen !== 'saved'}
		<div class="cluster"><button type="button" class="ctl primary" class:hot={!picker && (screen === 'compare' ? words.length < 2 : !words.length)} aria-expanded={picker} disabled={screen === 'compare' && !left.length} onclick={() => (picker = !picker)}><span {dir}>{x.add} +</span></button></div>
		{#if picker}
			<div class="pop" {dir}>
				{#if screen === 'compare'}
					{#each left as w (w.uid)}<button type="button" onclick={() => add(w.i)}><i style="--c: var(--l-{w.uid})"></i><b lang={w.uid}>{w.text}</b><small>{m.langName[w.uid]}</small></button>{/each}
				{:else}
					<p><b lang="en">head</b> <small>{m.langName.en} → …</small></p>
					{#each ['ar', 'it', 'fa'] as const as l (l)}<button type="button" onclick={() => ((to = l), (picker = false), (words = [across(l)]), did(0))}><i style="--c: var(--l-{l})"></i>{m.langName[l]}</button>{/each}
				{/if}
			</div>
		{/if}
	{:else}
		<div class="cluster"><button type="button" class="ctl icon only" aria-label={x.back} title={x.back} onclick={() => (opened = null)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg></button></div>
	{/if}
{/snippet}

{#snippet box(w: DemoWord)}
	{#if w.box === 'note'}<div class="note">{w.text}</div>
	{:else}<svg class="ety" viewBox="0 0 250 76" width="250" height="76" lang="en"><path d="M68 38h24M158 38h24" stroke="var(--muted)" stroke-width="2" /><path d="M86 32l7 6-7 6M176 32l7 6-7 6" fill="none" stroke="var(--muted)" stroke-width="2" /><circle cx="36" cy="38" r="32" fill="var(--ety-root-bg)" stroke="var(--ety-root)" stroke-width="2" /><circle cx="126" cy="38" r="32" fill="var(--surface)" stroke="var(--muted)" stroke-width="2" /><circle cx="215" cy="38" r="33" fill="var(--surface)" stroke="var(--l-en)" stroke-width="3" />{#each [['*haubudą', 36, 12.5], ['hēafod', 126, 15], ['head', 215, 19]] as [s, cx, f] (s)}<text x={cx} y="43" font-size={f} font-weight="700" fill="var(--text)" text-anchor="middle">{s}</text>{/each}</svg>{/if}
{/snippet}

{#snippet thumb(i: number)}
	<svg viewBox="0 0 120 70" aria-hidden="true" focusable="false">
		{#if i === 2}<path d="M34 35h16M72 35h14" stroke="var(--muted)" stroke-width="2" /><circle cx="24" cy="35" r="11" fill="var(--ety-root-bg)" stroke="var(--ety-root)" stroke-width="1.800" /><circle cx="61" cy="35" r="11" fill="var(--surface)" stroke="var(--muted)" stroke-width="1.800" /><circle cx="99" cy="35" r="13" fill="var(--surface)" stroke="var(--l-en)" stroke-width="2.200" />
		{:else}<circle cx="47" cy="35" r="25" fill="var(--l-en)" fill-opacity=".14" stroke="var(--l-en)" stroke-width="1.800" /><circle cx="75" cy="35" r="25" fill={i ? 'var(--l-it)' : 'var(--l-ar)'} fill-opacity=".14" stroke={i ? 'var(--l-it)' : 'var(--l-ar)'} stroke-width="1.800" />{/if}
	</svg>
{/snippet}

<div class="player">
	<div class="pick" role="group" aria-label={m.navLabel}>
		{#each SCREENS as [k, name] (k)}<button type="button" class:on={screen === k} aria-pressed={screen === k} onclick={() => go(k, 0)}>{name}</button>{/each}
	</div>
	<div class="show">
		<p class="line" aria-live="polite"><span class="no" aria-hidden="true">{#if finished}✓{:else}{num(locale, step + 1)}{/if}</span><span>{caps[step]}{#if linked}{' '}<b>{d.both}</b>{/if}</span></p>
		{#if screen === 'saved' && opened === null}
			<ul class="cards still">
				{#each d.yours as name, i (name)}
					<li>
						<button type="button" class="saved" class:hot={step === 0 && i === 0} onclick={() => ((opened = i), (words = i === 1 ? [word(0, -98), word(2, 98)] : i === 2 ? [NEW(2, { x: 0, y: 0 })] : [word(0, -98), word(1, 98)]), did(0))}>{@render thumb(i)}<span>{name}</span></button>
						<button type="button" class="plus" class:hot={step === 1 && i === 0 && !onBoard.length} class:in={onBoard.includes(i)} aria-pressed={onBoard.includes(i)} aria-label="{d.boardOf}: {name}" onclick={() => ((onBoard = onBoard.includes(i) ? onBoard.filter((o) => o !== i) : [...onBoard, i]), onBoard.length && did(1))}>{onBoard.includes(i) ? '✓' : '+'}</button>
					</li>
				{/each}
				<li class="mini"><b>{d.boardOf}</b><div>{#each onBoard as i (i)}<span class="in">{@render thumb(i)}</span>{/each}</div><small role="status">{onBoard.length ? d.added : ''}</small></li>
			</ul>
		{:else if screen === 'languages'}
			<ul class="langs still">
				{#each LANGS as l, i (l)}
					<li style="--c: var(--l-{l})" class:on={used.includes(l)}>
						<label class:hot={step === 0 && i === 0}><input type="checkbox" checked={used.includes(l)} onchange={() => ((used = used.includes(l) ? used.filter((o) => o !== l) : [...used, l]), did(0))} />{m.langName[l]}</label>
						{#if got[l] === 'busy'}<span class="bar" role="progressbar" aria-label={m.langName[l]}><i></i></span>
						{:else if got[l] === 'here'}<span class="here">✓ {d.onDevice}</span>
						{:else if used.includes(l)}<button type="button" class="get" class:hot={step === 1 && l === used[0]} aria-label="{d.get}: {m.langName[l]}" title={d.get} onclick={() => fetch_(l)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" /></svg></button>{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<DemoBoard bind:this={board} {locale} bind:words label={SCREENS.find(([k]) => k === screen)![1]} height={350} {linked} {picking} {controls} {box} onact={acted} onspot={placed} />
		{/if}
		{#if picking}
			<p class="acts"><button type="button" class="btn btn-primary" class:hot={picking.length > 1} disabled={picking.length < 2} onclick={() => ((linked = true), (picking = sel = null), did(2))}>{m.linkDo}</button></p>
		{/if}
		<div class="go">
			<button type="button" class="btn" disabled={step === 0} onclick={() => go(screen, step - 1)}>{x.back}</button>
			<span class="dots" aria-hidden="true">{#each caps as _, i (i)}<i class:on={i <= step} class:done={i < step || finished}></i>{/each}</span>
			<button type="button" class="btn btn-primary" onclick={next}>{last ? SCREENS[(SCREENS.findIndex(([k]) => k === screen) + 1) % SCREENS.length][1] : x.next}</button>
		</div>
		<p class="full"><a href="{base}{SCREENS.find(([k]) => k === screen)![2]}">{d.openIt}: {SCREENS.find(([k]) => k === screen)![1]}</a></p>
	</div>
</div>

<style>
	:global([dir='rtl'] .steady) p {
		max-width: none;
	}
	.player {
		display: grid;
		grid-template-columns: 11rem minmax(0, 36rem);
		gap: 1.2rem;
	}
	.pick {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.pick button {
		min-height: 46px;
		padding: 0 1rem;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--text);
		font: inherit;
		font-weight: 600;
		text-align: start;
		cursor: pointer;
	}
	.pick button:hover {
		background: var(--chip-bg);
	}
	.pick .on {
		background: var(--chip-bg);
		box-shadow: inset 0 0 0 2px var(--accent);
		color: var(--accent);
	}
	.line {
		display: flex;
		align-items: baseline;
		gap: 0.55rem;
		min-height: 1.6rem;
		margin: 0 0 0.6rem;
		font-size: 1.08rem;
		line-height: 1.45;
	}
	.no {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: var(--accent);
		color: var(--accent-text);
		font-size: 0.88rem;
		font-weight: 700;
	}
	.go {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-block-start: 0.7rem;
	}
	.go .btn {
		border-radius: 999px;
		padding-inline: 1.3rem;
	}
	.go .btn:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.dots {
		display: flex;
		gap: 0.5rem;
	}
	.dots i {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: var(--border);
	}
	.dots .on {
		background: var(--accent);
	}
	.dots .done {
		opacity: 0.55;
	}
	.full {
		margin: 0.5rem 0 0;
		font-size: 0.92rem;
	}
	.acts {
		margin: 0.6rem 0 0;
	}
	.grp {
		display: flex;
		gap: 2px;
	}
	/* What to press next: a ring around it grows and fades. */
	.hot {
		position: relative;
	}
	.hot::after {
		content: '';
		position: absolute;
		inset: -4px;
		border: 3px solid var(--accent);
		border-radius: inherit;
		pointer-events: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.hot::after {
			animation: call 1.3s ease-out infinite;
		}
		.bar i {
			animation: load 1.3s linear both;
		}
		.in {
			animation: arrive 0.25s ease-out;
		}
	}
	@keyframes call {
		from {
			inset: -1px;
			opacity: 1;
		}
		to {
			inset: -11px;
			opacity: 0;
		}
	}
	@keyframes load {
		from {
			width: 0;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			scale: 0.7;
		}
	}
	.pop {
		position: absolute;
		top: 3.3rem;
		right: 0;
		z-index: 8;
		display: grid;
		min-width: 13rem;
		padding: 0.35rem;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 10px 28px var(--shadow);
	}
	.pop p {
		margin: 0;
		padding: 0.35rem 0.7rem;
	}
	.pop button {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 42px;
		padding: 0 0.7rem;
		border: 0;
		border-radius: 0.5rem;
		background: none;
		color: var(--text);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.pop button:hover {
		background: var(--chip-bg);
	}
	.pop i {
		flex: none;
		width: 1rem;
		height: 1rem;
		border: 2px solid var(--c);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 25%, transparent);
	}
	small {
		color: var(--muted);
	}
	.note {
		width: 9rem;
		min-height: 5rem;
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--note-border);
		border-radius: var(--radius);
		background: color-mix(in srgb, var(--note-border) 16%, var(--surface));
		box-shadow: 0 6px 18px var(--shadow);
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
		gap: 0.8rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.cards li {
		position: relative;
	}
	.saved,
	.mini {
		display: grid;
		gap: 0.3rem;
		width: 100%;
		min-height: 9.6rem;
		padding: 0.7rem;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-weight: 600;
		text-align: center;
	}
	.saved {
		cursor: pointer;
	}
	.saved:hover {
		border-color: var(--accent);
	}
	.saved svg {
		width: 100%;
		max-height: 5.6rem;
	}
	.plus {
		position: absolute !important;
		top: 0.5rem;
		inset-inline-end: 0.5rem;
		width: 36px;
		height: 36px;
		border: 1.5px solid var(--border);
		border-radius: 50%;
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 1.15rem;
		cursor: pointer;
	}
	.plus.in {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-text);
	}
	.mini {
		align-content: space-between;
		background: var(--plane-bg) radial-gradient(var(--dot-soft) 1.2px, transparent 1.7px) 0 0 / 16px 16px;
		border-style: dashed;
	}
	.mini div {
		display: flex;
		justify-content: center;
		gap: 0.2rem;
	}
	.mini span {
		flex: 0 1 5rem;
	}
	.langs {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.langs li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 52px;
		padding: 0 0.9rem;
		border: 2px solid color-mix(in srgb, var(--c) 35%, transparent);
		border-radius: var(--radius);
	}
	.langs .on {
		border-color: var(--c);
		background: color-mix(in srgb, var(--c) 14%, transparent);
	}
	.langs label {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		min-height: 44px;
		border-radius: 0.5rem;
		font-weight: 600;
		cursor: pointer;
	}
	.langs input {
		width: 1.15rem;
		height: 1.15rem;
		accent-color: var(--c);
	}
	.get {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border: 1.5px solid var(--c);
		border-radius: 50%;
		background: none;
		color: var(--text);
		cursor: pointer;
	}
	.bar {
		width: 8rem;
		height: 7px;
		border-radius: 999px;
		background: var(--border);
	}
	.bar i {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: inherit;
		background: var(--c);
	}
	@media (max-width: 720px) {
		.player {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.8rem;
		}
		.pick {
			flex-direction: row;
			flex-wrap: wrap;
		}
		.pick button {
			min-height: 42px;
			padding: 0 0.8rem;
			background: var(--chip-bg);
		}
		.cards {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
