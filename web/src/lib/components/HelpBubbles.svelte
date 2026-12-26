<script lang="ts">
	import { choices } from '#lib/choices.svelte.ts';
	import { num, t, type Locale } from '#lib/i18n.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';

	/** What the title of a bubble says, on an open bubble and a closed one, drawn as the canvas draws them. */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const n = (i: number) => num(locale, i);
	const rtl = $derived(locale === 'ar' || locale === 'fa');
	/** The titles and meanings of "head" and "clean" the picture uses, in the page's language. */
	const PIC: Record<Locale, { t: string; m: string[]; s: string }> = {
		en: { t: 'The end of a table', m: ['a seat of honor', 'the end of a pool table'], s: 'Free of defects' },
		ar: { t: 'طرف الطاولة', m: ['مقعد الشرف', 'طرف طاولة البلياردو'], s: 'خالٍ من العيوب' },
		it: { t: 'L’estremità di un tavolo', m: ['un posto d’onore', 'il capo del biliardo'], s: 'Privo di difetti' },
		fa: { t: 'سر میز', m: ['جای مهمان گرامی', 'سر میز بیلیارد'], s: 'بی‌عیب' }
	};
	const p = $derived(PIC[locale]);
</script>

<p>{x.bubblesIntro}</p>
<div class="fig">
	<div class="demo b{choices.bubble}" dir="ltr" aria-hidden="true">
		<div class="bub open">
			<span class="ttl" dir={rtl ? 'rtl' : 'ltr'}>{p.t}{#if choices.bubble === 'A'}<i>{n(2)}</i>{/if}</span>
			{#each p.m as g (g)}<span class="g" dir={rtl ? 'rtl' : 'ltr'}>{g}</span>{/each}
			<b class="nb one">{n(1)}</b>
		</div>
		<div class="bub shut">
			<span class="ttl" dir={rtl ? 'rtl' : 'ltr'}>{p.s}</span><span class="cnt" dir={rtl ? 'rtl' : 'ltr'}>{m.meanings(4)}</span>
			<b class="nb two">{n(2)}</b><b class="nb three">{n(3)}</b>
		</div>
	</div>
	<ol class="parts still">
		{#each x.bubbleParts as [name, text], i (i)}<li><span class="nb" aria-hidden="true">{n(i + 1)}</span><span><strong>{name}</strong> {text}</span></li>{/each}
	</ol>
</div>

<style>
	:global([dir='rtl'] .steady) p {
		max-width: none;
	}
	.fig {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
		gap: 1rem 1.5rem;
		align-items: center;
	}
	.demo {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.2rem;
		padding: 1.8rem 0.8rem 1.2rem;
		border: 1px solid var(--hairline);
		border-radius: 1rem;
		background: color-mix(in srgb, var(--l-en) 9%, var(--plane-bg));
	}
	.bub {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		flex: none;
		width: 13rem;
		height: 13rem;
		border: 2.5px dotted var(--bubble);
		border-radius: 50%;
		background: color-mix(in srgb, var(--bubble) 8%, transparent);
		font-size: 0.92rem;
		line-height: 1.35;
		text-align: center;
	}
	.shut {
		width: 8.4rem;
		height: 8.4rem;
	}
	.g {
		margin-block: 0.35rem;
	}
	.ttl {
		max-width: 11rem;
		color: var(--bubble-text);
		font-weight: 700;
	}
	.cnt {
		color: var(--muted);
		font-size: 0.86em;
	}
	.open .ttl {
		position: absolute;
		top: 0;
		translate: 0 -50%;
	}
	.bA .bub,
	.bB .bub,
	.bC .bub {
		border: 2px solid var(--bubble);
	}
	.bA .open .ttl {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		width: max-content;
		max-width: 12.5rem;
		padding: 0.15rem 0.7rem;
		border-radius: 0.8rem;
		background: var(--bubble);
		color: var(--bubble-ink);
	}
	.bA i {
		font-style: normal;
		opacity: 0.75;
	}
	.bA .shut .ttl,
	.bC .shut .ttl {
		color: var(--text);
	}
	.bA .shut .cnt {
		margin-block-start: 0.25rem;
		padding: 0 0.6rem;
		border-radius: 999px;
		background: var(--bubble);
		color: var(--bubble-ink);
		font-weight: 700;
	}
	.bB .open {
		background: linear-gradient(var(--bubble) 0 3.9rem, color-mix(in srgb, var(--bubble) 8%, transparent) 3.9rem);
		padding-block-start: 3rem;
	}
	.bB .open .ttl,
	.bC .open .ttl {
		top: 1.2rem;
		translate: none;
		max-width: 8.5rem;
	}
	.bB .open .ttl {
		color: var(--bubble-ink);
	}
	.bB .shut .ttl,
	.bB .shut .cnt {
		color: var(--text);
	}
	.bB .shut {
		background: color-mix(in srgb, var(--bubble) 36%, var(--plane-bg));
	}
	.bC .open {
		padding-block-start: 3rem;
		background: linear-gradient(transparent 3.9rem, var(--bubble) 3.9rem calc(3.9rem + 2px), transparent calc(3.9rem + 2px)), color-mix(in srgb, var(--bubble) 8%, transparent);
	}
	.bC .open .ttl {
		color: var(--text);
		font-size: 1rem;
	}
	.nb {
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
	.demo .nb {
		position: absolute;
	}
	.one {
		top: 1.1rem;
		left: -0.3rem;
	}
	.two {
		top: calc(50% + 0.2rem);
		right: -0.8rem;
	}
	.three {
		top: -0.6rem;
		left: calc(50% - 0.8rem);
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
	@media (max-width: 720px) {
		.demo {
			flex-direction: column;
		}
	}
</style>
