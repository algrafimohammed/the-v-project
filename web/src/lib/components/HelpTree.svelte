<script lang="ts">
	import { fill, num, t, type Locale } from '#lib/i18n.ts';
	import { DEMO } from '#lib/i18n-demo.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import { MANUAL } from '#lib/i18n-manual.ts';

	/**
	 * A tree that works: its older steps fold under one button and a branch under three dots, a step says what it is,
	 * and the plus opens the other word's own tree. Numbers stand on its parts. The words are real, a few steps left out.
	 */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const d = $derived(DEMO[locale]);
	const n = (i: number) => num(locale, i);
	let older = $state(true);
	let branch = $state(true);
	let own = $state(false);
	let touched = $state(false);
	/** What was pressed says itself under the tree. */
	let told = $state('');
	const uid = $props.id();
	/** On a phone the tree is wider than its frame: it opens at the word itself, where the first button is. */
	const atWord = (el: HTMLElement) => void (el.scrollLeft = el.scrollWidth);
	/** The tree's parts by number, then the two buttons that fold its older steps. */
	const names = $derived<[string, string][]>([...MANUAL[locale].treeParts, x.foldParts[0], x.foldParts[1]]);

	type What = 'older' | 'branch' | 'own' | 'kind' | `s:${string}`;
	function press(what: What) {
		touched = true;
		told = '';
		if (what === 'branch') branch = !branch;
		else if (what === 'own') own = !own;
		else if (what === 'kind') told = `${m.kinds.inh.label}: ${m.kinds.inh.about}`;
		else if (what === 'older') {
			older = !older;
			if (older) branch = true;
		} else told = what.slice(2);
	}
	const key = (ev: KeyboardEvent, what: What) => {
		if (ev.key !== 'Enter' && ev.key !== ' ') return;
		ev.preventDefault();
		press(what);
	};
	/** Where each number's part is, as things stand; none while it is folded away. */
	const spots = $derived<([x: number, y: number, r: number] | null)[]>([
		[555, 84, 45],
		[434, 84, 36],
		older ? [42, 84, 32] : null,
		[490, 84, 22],
		older ? [91, 84, 18] : null,
		older && !branch ? [236, 184, 24] : null,
		[412, 204, 38],
		[330, 120, 13],
		older ? null : [164, 84, 30]
	]);
	let lit = $state<number | null>(null);
	let off: ReturnType<typeof setTimeout> | undefined;
	function light(i: number) {
		touched = true;
		told = '';
		// A part that is folded away, or only there once something is folded: the tree changes to show it.
		if (i === 8) older = false;
		else if (!spots[i]) older = true;
		if (i === 5) branch = false;
		lit = i;
		clearTimeout(off);
		off = setTimeout(() => (lit = null), 2600);
	}
	$effect(() => () => clearTimeout(off));
	const say = $derived(told || (lit !== null ? `${names[lit][0]}${lit < 7 ? '.' : ''} ${names[lit][1]}` : !older ? x.sayFolded : !branch ? x.sayBranch : x.sayOpen));
</script>

{#snippet step(cx: number, cy: number, r: number, word: string, lang: string, cls = '')}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<g class="st {cls}" role="button" tabindex="0" aria-label="{word}, {lang}" onclick={() => press(`s:${word}: ${lang}`)} onkeydown={(ev) => key(ev, `s:${word}: ${lang}`)}><circle {cx} {cy} {r} /><text class="w" lang="en" x={cx} y={cy + (r > 40 ? 7 : 5)} style="font-size: {r > 40 ? 21 : word.length > 7 ? 12.4 : 15}px">{word}</text><text class="l" aria-hidden="true" x={cx} y={cy - r - 7} lang={locale}>{lang}</text></g>
{/snippet}
{#snippet arrow(path: string, cls = '')}<path class="a {cls}" d={path} marker-end="url(#{uid}-{cls || 'tip'})" />{/snippet}
{#snippet hot(what: What, name: string, body: import('svelte').Snippet)}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<g class="hot" role="button" tabindex="0" aria-label={name} onclick={() => press(what)} onkeydown={(ev) => key(ev, what)}>{@render body()}</g>
{/snippet}

<p>{x.tryTree}</p>
<div class="duo">
	<div>
		<div class="frame"><div class="live" {@attach atWord}>
			<svg class="tree" viewBox="0 0 610 {own ? 372 : 274}" role="group" aria-label={x.tryTree}>
				<defs>
					<marker id="{uid}-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0 0L10 5 0 10z" class="mh" /></marker>
					<marker id="{uid}-u" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5 0 10z" class="mh u" /></marker>
				</defs>
				{@render arrow('M367 84H397')}{@render arrow('M471 84H509')}
				{@render step(330, 84, 36, 'hēafod', x.old[2])}
				{@render step(434, 84, 36, 'heed', x.old[3])}
				{@render step(555, 84, 45, 'head', m.langName.en, 'en word')}
				{#snippet kind()}<rect class="lb" x="455" y="52" width="70" height="19" rx="9.5" /><text class="lt" x="490" y="65.5" lang={locale}>{m.kinds.inh.label}</text>{/snippet}
				{@render hot('kind', m.kinds.inh.label, kind)}
				{#if older}
					{@render arrow('M75 84H105', 'u')}{@render arrow('M171 84H199')}{@render arrow('M263 84H292')}
					{@render step(42, 84, 32, '*kap-', x.old[0], 'root')}
					{@render step(138, 84, 32, '*káput', x.old[0])}
					{@render step(231, 84, 32, '*haubudą', x.old[1])}
					{#if branch}
						{@render arrow('M153 113L184 162')}{@render arrow('M236 192L268 196')}{@render arrow('M338 201L372 203')}
						{@render step(202, 188, 33, 'caput', x.old[4])}
						{@render step(303, 198, 34, '*capus', x.old[5])}
						{#snippet foldBr()}<circle class="btn" cx="396" cy="242" r="12" /><path class="ch" d="M393.5 237l5 5-5 5" />{/snippet}
						{@render hot('branch', x.foldBranch, foldBr)}
					{:else}
						{@render arrow('M153 113L212 170')}{@render arrow('M259 190L371 201')}
						{#snippet dots()}<rect class="pill" x="213" y="170" width="46" height="28" rx="14" /><text class="dots" x="236" y="187">…</text>{/snippet}
						{@render hot('branch', x.unfoldBranch, dots)}
					{/if}
				{:else}
					{@render arrow('M258 84H292')}
					{#snippet stub()}<rect class="pill" x="70" y="69" width="188" height="30" rx="15" /><text class="pt" x="164" y="88.500" lang={locale}>{x.olderSteps}</text>{/snippet}
					{@render hot('older', x.olderSteps, stub)}
				{/if}
				{@render step(412, 204, 38, 'capo', m.langName.it, 'it')}
				{#snippet plus()}<circle class="btn" class:on={own} cx="428" cy="242" r="12" /><path class="ch" class:on={own} d={own ? 'M423 242h10' : 'M423 242h10M428 237v10'} />{/snippet}
				{@render hot('own', names[6][0], plus)}
				{#if own}
					<g class="own">
						<path class="tie" d="M428 256C430 266 434 272 436 280" />
						{@render arrow('M264 326H297')}{@render arrow('M367 326H397')}
						{@render step(231, 326, 32, 'caput', x.old[4], 'root')}
						{@render step(332, 326, 34, '*capus', x.old[5])}
						{@render step(436, 326, 38, 'capo', m.langName.it, 'it glow')}
					</g>
				{/if}
				{#snippet foldOld()}<circle class="btn" class:on={!older} cx="330" cy="120" r="12" /><path class="ch" class:on={!older} d={older ? 'M327.5 115l5 5-5 5' : 'M332.5 115l-5 5 5 5'} />{/snippet}
				{@render hot('older', older ? x.foldOlder : x.unfoldOlder, foldOld)}
				{#if lit !== null && spots[lit]}{@const [cx, cy, r] = spots[lit]!}<circle class="lit" {cx} {cy} r={r + 8} />{/if}
				{#each spots as s, i (i)}
					{#if s}
						{@const a = i === 0 ? [36, -38] : i === 3 ? [0, -46] : i === 4 ? [0, -26] : i === 7 ? [26, 16] : i === 8 ? [0, -34] : i === 5 ? [0, -28] : i === 6 ? [44, -26] : [-s[2] * 0.75, -s[2] * 0.8]}
						<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
						<g class="no" role="button" tabindex="0" aria-label={fill(d.number, { n: n(i + 1), a: names[i][0] })} onclick={() => light(i)} onkeydown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), light(i))}><circle cx={s[0] + a[0]} cy={s[1] + a[1]} r="11.5" /><text x={s[0] + a[0]} y={s[1] + a[1] + 4.5}>{n(i + 1)}</text></g>
					{/if}
				{/each}
			</svg></div>
			{#if !touched}
				<p class="try" lang={locale} dir={locale === 'ar' || locale === 'fa' ? 'rtl' : 'ltr'}>{d.tryIt}</p>
			{/if}
		</div>
		<p class="say" role="status">{say}</p>
	</div>
	<ol class="parts still">
		{#each names as [name, text], i (i)}<li><button type="button" class="nb" aria-label={fill(d.number, { n: n(i + 1), a: name })} onclick={() => light(i)}>{n(i + 1)}</button><span><strong>{name}{i < 7 ? '.' : ''}</strong> {text}</span></li>{/each}
	</ol>
</div>

<style>
	:global([dir='rtl'] .steady) p {
		max-width: none;
	}
	.tree {
		display: block;
		width: 100%;
		direction: ltr;
	}
	.duo {
		display: grid;
		grid-template-columns: minmax(0, 36rem) minmax(15rem, 1fr);
		gap: 1rem 1.6rem;
		align-items: start;
	}
	.frame {
		position: relative;
	}
	.live {
		margin: 0;
		padding: 0.7rem;
		border: 1px solid var(--hairline);
		border-radius: 1rem;
		background: var(--plane-bg) radial-gradient(var(--dot-soft) 1.2px, transparent 1.7px) 0 0 / 26px 26px;
	}
	text {
		fill: var(--text);
		text-anchor: middle;
	}
	.w {
		font-weight: 700;
	}
	.l {
		fill: var(--muted);
		font-size: 11.5px;
	}
	.st circle {
		fill: var(--surface);
		stroke: var(--muted);
		stroke-width: 1.6;
	}
	.root circle {
		fill: var(--ety-root-bg);
		stroke: var(--ety-root);
		stroke-width: 2;
	}
	.en circle {
		stroke: var(--l-en);
		stroke-width: 2.6;
	}
	.it circle {
		stroke: var(--l-it);
		stroke-width: 2.4;
	}
	.word circle {
		filter: drop-shadow(0 0 5px var(--l-en));
	}
	.glow circle {
		filter: drop-shadow(0 0 5px var(--l-it));
	}
	.st {
		cursor: pointer;
		outline: none;
	}
	.st:hover circle {
		fill: var(--chip-bg);
	}
	.st:focus-visible circle {
		stroke-width: 4;
		stroke: var(--focus);
	}
	.a.u {
		stroke: var(--ety-unsure);
		stroke-width: 2.4;
		stroke-dasharray: 5 3;
	}
	.tie {
		fill: none;
		stroke: var(--l-it);
		stroke-width: 1.6;
		stroke-dasharray: 2 5;
		stroke-linecap: round;
	}
	.lb {
		fill: var(--surface);
		stroke: var(--accent);
		stroke-width: 1.5;
	}
	.lt {
		font-size: 11px;
	}
	.a {
		fill: none;
		stroke: var(--muted);
		stroke-width: 1.6;
	}
	.mh {
		fill: var(--muted);
	}
	.mh.u {
		fill: var(--ety-unsure);
	}
	.pill {
		fill: var(--surface-2);
		stroke: var(--border);
		stroke-width: 1.5;
		stroke-dasharray: 4 3;
	}
	.dots {
		font-size: 20px;
		font-weight: 700;
	}
	.pt {
		font-size: 13px;
		font-weight: 600;
	}
	.btn {
		fill: var(--surface);
		stroke: var(--border);
		stroke-width: 1.5;
	}
	.ch {
		fill: none;
		stroke: var(--text);
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.btn.on {
		fill: var(--accent);
		stroke: var(--accent);
	}
	.ch.on {
		stroke: var(--accent-text);
	}
	.hot {
		cursor: pointer;
		outline: none;
	}
	.hot .btn,
	.hot .pill {
		stroke: var(--accent);
		stroke-width: 2;
	}
	.hot:hover .btn:not(.on),
	.hot:hover .pill {
		fill: var(--chip-bg);
	}
	.hot:focus-visible .btn,
	.hot:focus-visible .pill {
		stroke-width: 4;
	}
	.no {
		cursor: pointer;
		outline: none;
	}
	.no:focus-visible circle {
		stroke: var(--focus);
		stroke-width: 4;
	}
	.lit {
		fill: none;
		stroke: var(--accent);
		stroke-width: 4;
		pointer-events: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.lit {
			animation: lit 0.65s ease-in-out infinite alternate;
		}
	}
	@keyframes lit {
		to {
			opacity: 0.25;
		}
	}
	.try {
		position: absolute;
		left: 0.6rem;
		bottom: 0.6rem;
		margin: 0;
		padding: 0.3rem 0.8rem;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-text);
		font-size: 0.9rem;
		font-weight: 650;
		pointer-events: none;
	}
	.no circle {
		fill: var(--accent);
	}
	.no text {
		fill: var(--accent-text);
		font-size: 13px;
		font-weight: 700;
	}
	.parts {
		display: grid;
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.parts li {
		display: flex;
		gap: 0.6rem;
	}
	.nb {
		padding: 0;
		border: 0;
		font: inherit;
		cursor: pointer;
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
	.say {
		min-height: 3.2em;
		margin-block-start: 0.6rem;
	}
	@media (max-width: 820px) {
		.duo {
			grid-template-columns: minmax(0, 1fr);
		}
		/* Wide enough to read and press: it scrolls sideways inside its frame. */
		.live {
			overflow-x: auto;
		}
		.live .tree {
			width: 30rem;
			max-width: none;
		}
	}
</style>
