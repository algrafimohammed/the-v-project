<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { fill, t, type Locale } from '#lib/i18n.ts';
	import { PRIVACY, PRIVACY_CONTACT, PRIVACY_DRAFT, PRIVACY_SIGNIN, PRIVACY_UPDATED } from '#lib/i18n-privacy.ts';

	/** What happens to a visitor's data. Text in #lib/i18n-privacy.ts, which must stay true to the code. */
	const base = siteBase();

	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
	const p = $derived(PRIVACY[locale]);
	// With Google sign-in live: its intro, the account section after the device one, and its rights section.
	const intro = $derived(PRIVACY_SIGNIN ? p.signin.intro : p.intro);
	const sections = $derived(
		PRIVACY_SIGNIN
			? p.sections.flatMap((s) => (s.id === 'device' ? [s, p.signin.account] : s.id === 'rights' ? [p.signin.rights] : [s]))
			: p.sections
	);
	const updated = $derived(
		new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR-u-ca-gregory' : locale === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : locale, {
			dateStyle: 'long',
			timeZone: 'UTC'
		}).format(new Date(PRIVACY_UPDATED + 'T00:00:00Z'))
	);
	const [before, after] = $derived(fill(p.contact, { a: '\u0000' }).split('\u0000'));
</script>

<svelte:head>
	<title>{p.title} — {m.titleSuffix}</title>
</svelte:head>

<h1>{p.title}</h1>
{#if PRIVACY_DRAFT}<p class="draft" role="note">{p.draft}</p>{/if}
<p class="small muted">{p.updated}: <time datetime={PRIVACY_UPDATED}>{updated}</time></p>
<p class="lead">{intro}</p>

{#each sections as s (s.id)}
	<section id={s.id} aria-labelledby="{s.id}-title">
		<h2 id="{s.id}-title">{s.title}</h2>
		{#each s.body as para, i (i)}<p>{para}</p>{/each}
	</section>
{/each}

<p>
	{before}{#if PRIVACY_CONTACT}<a href="mailto:{PRIVACY_CONTACT}" dir="ltr">{PRIVACY_CONTACT}</a>{:else}<mark>{p.contactMissing}</mark>{/if}{after}
</p>
<p><a href="{base}/{locale}/about/">{m.creditsBack}</a></p>

<style>
	.draft {
		border: 2px dashed currentColor;
		border-radius: 8px;
		padding: 0.5rem 0.75rem;
		font-weight: 600;
	}
	.lead {
		font-size: 1.05rem;
	}
	section {
		max-width: 46rem;
	}
	mark {
		padding: 0 0.2em;
	}
</style>
