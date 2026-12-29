<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { LOCALES, LOCALE_DIR, num, t, type Locale } from '#lib/i18n.ts';
	import { MANUAL, type ScreenKey, type SymbolKey } from '#lib/i18n-manual.ts';
	import { MARKER_LETTER } from '#lib/markers.ts';

	const base = siteBase();

	/**
	 * The manual on the About page: the goal, two pictures with numbered parts, each screen step by step,
	 * and every symbol of the app drawn as it is on its button, with what it means.
	 */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const x = $derived(MANUAL[locale]);
	const dir = $derived(LOCALE_DIR[locale]);
	const n = (i: number) => num(locale, i + 1);

	/** Words on the first picture: a meaning both have, one of the first word only, one of the second only, a group. */
	const PIC: Record<Locale, [string, string, string, string]> = {
		en: ['top of the body', 'beginning', 'leader', '7 meanings'],
		ar: ['أعلى الجسد', 'بداية', 'قائد', '٧ معانٍ'],
		it: ['cima del corpo', 'inizio', 'capo', '7 significati'],
		fa: ['بالای بدن', 'آغاز', 'رهبر', '۷ معنا']
	};
	const pic = $derived(PIC[locale]);

	const SCREENS = $derived<[ScreenKey, string, string][]>([
		['compare', m.navCompare, `/${locale}/`],
		['across', m.navAcross, `/${locale}/across/`],
		['canvas', m.navCanvas, `/${locale}/canvas/`],
		['saved', m.navSaved, `/${locale}/saved/`],
		['languages', m.navLanguages, `/${locale}/languages/`]
	]);
</script>

{#snippet num1(i: number, cx: number, cy: number)}
	<g class="n"><circle {cx} {cy} r="11" /><text x={cx} y={cy + 4.5}>{n(i)}</text></g>
{/snippet}

{#snippet symbol(k: SymbolKey)}
	{#if k === 'add'}
		<span class="s-add">+</span>
	{:else if k === 'mark'}
		<span class="s-mark">{MARKER_LETTER.mt[locale]}</span>
	{:else if k === 'analyzer'}
		<span class="s-dash">{m.analyzerMark}</span>
	{:else}
		<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
			{#if k === 'link' || k === 'chain'}<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
			{:else if k === 'undo'}<path d="M9 5L5 9l4 4M5 9h10a5 5 0 0 1 0 10h-3" />
			{:else if k === 'redo'}<path d="M15 5l4 4-4 4M19 9H9a5 5 0 0 0 0 10h3" />
			{:else if k === 'save'}<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" />
			{:else if k === 'trash'}<path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v5.5M14 10.5v5.5" />
			{:else if k === 'list'}<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" />
			{:else if k === 'sort'}<path d="M4 6h16l-6 7v5l-4 2v-7z" />
			{:else if k === 'zoom'}<path d="M2.5 12h7M14.5 12h7M18 8.5v7" />
			{:else if k === 'recenter'}<circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><path d="M12 2.5v3.5M12 18v3.5M2.5 12h3.5M18 12h3.5" />
			{:else if k === 'pointer'}<path d="M5 12h12M12 6l6 6-6 6" />
			{:else if k === 'move'}<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
			{:else if k === 'grip'}<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3.4" />
			{:else if k === 'corner'}<path d="M20 6L6 20M20 13l-7 7" />
			{:else if k === 'close'}<path d="M6 6l12 12M18 6L6 18" />
			{:else if k === 'mic'}<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
			{:else if k === 'speaker'}<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
			{:else if k === 'download'}<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
			{:else if k === 'rename'}<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
			{:else if k === 'toBoard'}<rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M12 8.5v7M8.5 12h7" />
			{:else if k === 'heading'}<circle cx="12" cy="14" r="8" stroke-dasharray="2.6 2.6" /><rect x="4.5" y="2.5" width="15" height="6" rx="3" fill="var(--surface)" /><path d="M8 5.5h8" />
			{:else if k === 'fold'}<circle cx="12" cy="10" r="7.5" /><circle cx="12" cy="18.5" r="4" fill="var(--surface)" /><path d="M13 16.9l-1.7 1.6 1.7 1.6" stroke-width="1.7" />
			{:else if k === 'folded'}<circle cx="4" cy="12" r="3" fill="var(--ety-root-bg)" /><circle cx="20" cy="12" r="3" /><path d="M9.5 12h.01M12 12h.01M14.5 12h.01" stroke-width="2.6" />
			{:else if k === 'turn'}<path d="M8 6l-6 6 6 6M16 6l6 6-6 6" />{/if}
		</svg>
	{/if}
{/snippet}

{#snippet partsList(parts: [string, string][])}
	<ol class="parts still">
		{#each parts as [name, text], i (i)}
			<li><span class="no" aria-hidden="true">{n(i)}</span><span><strong>{name}.</strong> {text}</span></li>
		{/each}
	</ol>
{/snippet}

<p class="goal">{x.goal}</p>

<h3>{x.board}</h3>
<div class="figure">
	<svg class="pic" viewBox="0 0 460 270" role="img" aria-label={x.boardAlt} style="direction: {dir}">
		<circle class="ca" cx="170" cy="140" r="118" />
		<circle class="cb" cx="312" cy="140" r="106" />
		<text class="w" x="130" y="136">head</text>
		<text class="w" x="345" y="136" lang="ar">رأس</text>
		<text class="t" x="118" y="95">{pic[1]}</text>
		<text class="t" x="247" y="150">{pic[0]}</text>
		<text class="t" x="350" y="190">{pic[2]}</text>
		<circle class="gr" cx="130" cy="198" r="32" />
		<text class="t" x="130" y="202">{pic[3]}</text>
		<g class="tag"><rect x="8" y="126" width="74" height="26" rx="13" /><path d="M22 133v12M16 139h12" /><path d="M67 135l7 8M74 135l-7 8" /></g>
		<text class="t small" x="47" y="143">EN</text>
		<circle class="dot" cx="253.400" cy="56.600" r="6" />
		{@render num1(0, 130, 156)}
		{@render num1(1, 118, 72)}
		{@render num1(2, 247, 128)}
		{@render num1(3, 172, 222)}
		{@render num1(4, 47, 112)}
		{@render num1(5, 272, 42)}
	</svg>
	{@render partsList(x.parts)}
</div>

<h3>{x.screens}</h3>
<div class="screens">
	{#each SCREENS as [k, name, href] (k)}
		<section aria-labelledby="man-{k}">
			<h4 id="man-{k}"><a href="{base}{href}">{name}</a></h4>
			<ol>
				{#each x.steps[k] as s, i (i)}<li>{s}</li>{/each}
			</ol>
		</section>
	{/each}
</div>

<h3>{x.tree}</h3>
<p>{x.treeIntro}</p>
<div class="figure">
	<svg class="pic" viewBox="0 0 460 230" role="img" aria-label={x.treeAlt}>
		<defs>
			<marker id="man-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="mh" /></marker>
			<marker id="man-head-u" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="mh u" /></marker>
		</defs>
		<path class="a u" d="M78 90H112" marker-end="url(#man-head-u)" />
		<path class="a" d="M151 90h26M207 90h31" />
		<path class="a" d="M303 90h72" marker-end="url(#man-head)" />
		<path class="a" d="M290 118L345 165" marker-end="url(#man-head)" />
		<circle class="st old" cx="48" cy="90" r="30" />
		<circle class="st" cx="132" cy="90" r="19" />
		<rect class="skip" x="177" y="80" width="30" height="20" rx="10" />
		<text class="t" x="192" y="93">…</text>
		<circle class="st" cx="270" cy="90" r="32" />
		<circle class="st word" cx="412" cy="90" r="36" />
		<circle class="st kin" cx="372" cy="188" r="30" />
		<text class="t" x="48" y="94">*kap-</text>
		<text class="t" x="270" y="94">heafod</text>
		<text class="w" x="412" y="96">head</text>
		<text class="t" x="372" y="191">heady</text>
		<g class="plus"><circle cx="372" cy="218" r="8" /><path d="M368 218h8M372 214v8" /></g>
		<rect class="lb" x="308" y="80" width="58" height="19" rx="9.500" />
		<text class="t small" x="337" y="93" lang={locale}>{m.kinds.inh.label}</text>
		{@render num1(0, 412, 40)}
		{@render num1(1, 270, 44)}
		{@render num1(2, 48, 46)}
		{@render num1(3, 337, 66)}
		{@render num1(4, 95, 72)}
		{@render num1(5, 192, 64)}
		{@render num1(6, 416, 200)}
	</svg>
	{@render partsList(x.treeParts)}
</div>
<ul class="colors still">
	{#each LOCALES as l (l)}<li><span class="ring" style="--c: var(--l-{l})" aria-hidden="true"></span>{m.langName[l]}</li>{/each}
</ul>
<p><a href="{base}/{locale}/etymology/">{x.treeMore}</a></p>

<h3>{x.symbols}</h3>
{#each x.groups as g, i (i)}
	<h4 class="gh">{g.title}</h4>
	<dl class="symbols still">
		{#each g.keys as k (k)}
			<div>
				<dt><span class="sym">{@render symbol(k)}</span><span class="nm">{x.symbol[k][0]}</span></dt>
				<dd>{x.symbol[k][1]}</dd>
			</div>
		{/each}
	</dl>
{/each}

<h3>{x.moves}</h3>
<dl class="symbols keys still">
	{#each x.keys as [press, does] (press)}
		<div><dt><span class="nm">{press}</span></dt><dd>{does}</dd></div>
	{/each}
</dl>

<style>
	h3 {
		margin: 1.8rem 0 0.6rem;
		font-size: 1.15rem;
	}
	h4 {
		margin: 0 0 0.3rem;
		font-size: 1rem;
	}
	.gh {
		margin-block: 1.1rem 0.3rem;
		color: var(--muted);
		font-size: 0.92rem;
	}
	.goal {
		font-size: 1.1rem;
		font-weight: 600;
	}
	.figure {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
		gap: 1rem 1.5rem;
		align-items: start;
	}
	.pic {
		width: 100%;
		border: 1px solid var(--hairline);
		border-radius: calc(var(--radius) * 1.5);
		background: var(--bg);
	}
	.pic text {
		fill: var(--text);
		text-anchor: middle;
	}
	.pic .w {
		font-size: 19px;
		font-weight: 700;
	}
	.pic .t {
		font-size: 11.5px;
	}
	.pic .small {
		font-size: 10px;
	}
	.ca,
	.cb {
		stroke-width: 1.6;
	}
	.ca {
		fill: color-mix(in srgb, var(--a) 12%, transparent);
		stroke: var(--a);
	}
	.cb {
		fill: color-mix(in srgb, var(--b) 12%, transparent);
		stroke: var(--b);
	}
	.gr {
		fill: color-mix(in srgb, var(--both) 14%, transparent);
		stroke: color-mix(in srgb, var(--both) 60%, transparent);
	}
	.tag rect {
		fill: var(--surface);
		stroke: var(--a);
		stroke-width: 1.6;
	}
	.tag path {
		stroke: var(--text);
		stroke-width: 1.7;
		stroke-linecap: round;
	}
	.dot {
		fill: var(--bg);
		stroke: var(--a);
		stroke-width: 2;
	}
	.n circle {
		fill: var(--accent);
	}
	.pic .n text {
		fill: var(--accent-text);
		font-size: 13px;
		font-weight: 700;
	}
	.a {
		fill: none;
		stroke: var(--muted);
		stroke-width: 1.6;
	}
	.a.u {
		stroke: var(--ety-unsure);
		stroke-width: 2.4;
		stroke-dasharray: 5 3;
	}
	.mh {
		fill: var(--muted);
	}
	.mh.u {
		fill: var(--ety-unsure);
	}
	.st {
		fill: var(--surface);
		stroke: var(--muted);
		stroke-width: 1.6;
	}
	.st.old {
		fill: var(--ety-root-bg);
		stroke: var(--ety-root);
		stroke-width: 2;
	}
	.st.word {
		stroke: var(--l-en);
		stroke-width: 3;
		filter: drop-shadow(0 0 5px var(--l-en));
	}
	.st.kin {
		stroke: var(--l-en);
		stroke-width: 2;
	}
	.skip,
	.lb,
	.plus circle {
		fill: var(--surface);
		stroke: var(--border);
	}
	.plus path {
		stroke: var(--text);
		stroke-width: 1.6;
	}
	.parts {
		display: grid;
		gap: 0.55rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.parts li {
		display: flex;
		gap: 0.6rem;
	}
	.no {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: var(--accent);
		color: var(--accent-text);
		font-size: 0.85rem;
		font-weight: 700;
	}
	.screens {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
		gap: 0.75rem;
	}
	.screens section {
		padding: 0.75rem 1rem;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.screens ol {
		margin: 0;
		padding-inline-start: 1.2rem;
	}
	.screens li + li {
		margin-block-start: 0.35rem;
	}
	.colors {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.2rem;
		margin: 0.8rem 0;
		padding: 0;
		list-style: none;
	}
	.colors li {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.ring {
		width: 1rem;
		height: 1rem;
		border: 2.5px solid var(--c);
		border-radius: 50%;
	}
	.symbols {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		gap: 0 1.5rem;
		margin: 0;
	}
	.symbols > div {
		padding-block: 0.55rem;
		border-block-end: 1px solid var(--hairline);
	}
	.symbols dt {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-weight: 650;
	}
	.symbols dd {
		margin: 0.15rem 0 0;
		color: var(--muted);
	}
	.symbols:not(.keys) dd {
		margin-inline-start: 3.1rem;
	}
	.sym {
		flex: none;
		display: grid;
		place-items: center;
		min-width: 2.5rem;
		height: 2.5rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
	}
	.sym:has(.s-dash) {
		border: 0;
		background: none;
	}
	.s-add {
		font-size: 1.3rem;
		font-weight: 700;
	}
	.s-mark {
		display: grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
		border: 1px solid currentColor;
		border-radius: 50%;
		font-size: 0.8rem;
	}
	.s-dash {
		padding: 0 0.45rem;
		border: 1px dashed var(--border);
		border-radius: 999px;
		font-size: 0.8rem;
		font-weight: 500;
	}
</style>
