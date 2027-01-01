<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { num, t, type Locale } from '#lib/i18n.ts';
	import { CONTRIBUTE } from '#lib/i18n-contribute.ts';
	import { PRIVACY } from '#lib/i18n-privacy.ts';
	import { NAME_AR, NAME_LATIN } from '#lib/name.ts';
	import { CONTACT_EMAIL } from '#lib/contact.ts';
	import type { Manifest } from '#lib/types.ts';

	const base = siteBase();

	/** What the app is, where its words come from and who to write to: a tab of the settings, and a page of its own for links from outside. */
	let {
		locale,
		manifest,
		onleave = () => {}
	}: { locale: Locale; /** The numbers show once it is read. */ manifest: Manifest | null; /** A link to another page was pressed. */ onleave?: () => void } = $props();
	const m = $derived(t(locale));
	const c = $derived(manifest?.counts);

	type Section = { id: string; title: string; body: string[] };
	const N = (n: number) => num(locale, n);

	const content = $derived.by((): Section[] => {
		switch (locale) {
			case 'ar':
				return [
					{ id: 'what', title: 'ما هذا', body: [
						`${NAME_AR} أداة لمقارنة معاني الكلمات بين العربية الفصحى والإنجليزية والإيطالية والفارسية. لكل كلمة عدة معانٍ، وكل معنى مرتبط برمز ثابت مشترك بين اللغات، فنعرف متى تتقاطع كلمتان في معنى ومتى تفترقان.`,
						...(c ? [`فيه الآن ${N(c.entries)} كلمة و${N(c.concepts)} معنى مشتركًا بين اللغات و${N(c.links)} رابطًا بين الكلمات والمعاني. تُنزَّل كل لغة على جهازك أول مرة تستعملها، ثم تعمل دون اتصال.`] : [])
					]},
					{ id: 'review', title: 'المصادر والمراجعة', body: [
						'أغلب المعاني والروابط من المعاجم المفتوحة: ويكاموس (عبر kaikki.org)، وشبكات الكلمات (WordNet) الإنجليزية والعربية والإيطالية والفارسية، وويكي بيانات، وويكاموس الإيطالي. تظهر فورًا وتحمل وسم المصدر «معجم»، ثم يفحصها نموذجان من الذكاء الاصطناعي لاحقًا ويُحذف ما يرفضانه معًا.',
						'المعاني التي لم يربطها معجم بمعنى في لغة أخرى يراجعها نموذجان (Gemini وWorkers AI)، ويظهر الرابط إذا اتفقا، وإن اختلفا حكم بينهما Claude، وهو نموذج ثالث: يختار أحد الجوابين أو معنى آخر أو يترك المعنى بلا رابط، ويراجع إنسان عيّنة من النتائج. أما المعاني التي لم تُربط بعد فتظهر داخل كلمتها وحدها بوسم «لم يُربط بعد». كلمات النموذج الأولي الخمسون ومعانيها اقترحها Claude. والأمثلة من Tatoeba (CC BY 2.0 FR).'
					]},
					{ id: 'sources', title: 'الرخص', body: [
						'البيانات بترخيص المشاع الإبداعي نَسب المُصنَّف – الترخيص بالمثل 4.0 (CC BY-SA 4.0). الخطوط: Noto Naskh Arabic وVazirmatn بترخيص SIL Open Font License.'
					]},
					{ id: 'accessibility', title: 'إتاحة الوصول', body: [
						'نهدف إلى مطابقة المستوى AA من إرشادات WCAG 2.2: يعمل الموقع كله بلوحة المفاتيح، ولكل رسم بديل نصي، والألوان تحقق نسب التباين، والنص العربي والفارسي يُقرأ من اليمين إلى اليسار، وكل كلمة موسومة بلغتها كي تنطقها قارئات الشاشة صحيحًا. نختبر كل صفحة آليًا بأداة axe. إن واجهتك مشكلة فأخبرنا.'
					]}
				];
			case 'fa':
				return [
					{ id: 'what', title: 'این چیست', body: [
						`${NAME_AR} ابزاری برای مقایسهٔ معنای واژه‌ها در عربی فصیح، انگلیسی، ایتالیایی و فارسی است. هر واژه چند معنا دارد و هر معنا شناسه‌ای ثابت و مشترک میان زبان‌ها دارد؛ پس می‌بینیم دو واژه کجا هم‌معنا هستند و کجا از هم جدا می‌شوند.`,
						...(c ? [`اکنون ${N(c.entries)} واژه، ${N(c.concepts)} معنای مشترک میان زبان‌ها و ${N(c.links)} پیوند میان واژه و معنا دارد. هر زبان نخستین بار که آن را به کار ببرید روی دستگاهتان بارگیری می‌شود و پس از آن بدون اینترنت هم کار می‌کند.`] : [])
					]},
					{ id: 'review', title: 'منابع و بازبینی', body: [
						'بیشتر معناها و پیوندها از فرهنگ‌های آزاد آمده‌اند: ویکی‌واژه (از راه kaikki.org)، وردنت‌های انگلیسی، عربی، ایتالیایی و فارسی، ویکی‌داده و ویکی‌واژهٔ ایتالیایی. این‌ها بی‌درنگ نشان داده می‌شوند و برچسب منبع «فرهنگ لغت» دارند؛ سپس دو مدل هوش مصنوعی آن‌ها را بررسی می‌کنند و آنچه هر دو رد کنند حذف می‌شود.',
						'معناهایی که هیچ فرهنگی به زبان دیگر پیوند نداده، به دو مدل (Gemini و Workers AI) سپرده می‌شوند و اگر هر دو هم‌نظر باشند پیوند نشان داده می‌شود؛ اگر نباشند، مدل سومی به نام Claude داوری می‌کند: یکی از دو پاسخ یا معنایی دیگر را برمی‌گزیند یا معنا را بی‌پیوند می‌گذارد. انسان نمونه‌ای از نتیجه‌ها را بررسی می‌کند. معناهایی که هنوز پیوند نخورده‌اند فقط درون واژهٔ خودشان با برچسب «هنوز پیوند نخورده» می‌آیند. پنجاه واژهٔ نمونهٔ اولیه و معناهایشان را Claude پیشنهاد داده است. جمله‌های نمونه از Tatoeba است (CC BY 2.0 FR).'
					]},
					{ id: 'sources', title: 'مجوزها', body: [
						'داده‌ها با مجوز CC BY-SA 4.0 منتشر می‌شوند. قلم‌ها: Noto Naskh Arabic و Vazirmatn با مجوز SIL Open Font License.'
					]},
					{ id: 'accessibility', title: 'دسترس‌پذیری', body: [
						'هدف ما سطح AA در WCAG 2.2 است: همه‌چیز با صفحه‌کلید کار می‌کند، نمودار جایگزین متنی دارد، رنگ‌ها کنتراست کافی دارند، متن عربی و فارسی راست‌به‌چپ است و هر واژه زبانش را اعلام می‌کند تا صفحه‌خوان‌ها درست تلفظ کنند. هر صفحه با ابزار axe آزموده می‌شود.'
					]}
				];
			case 'it':
				return [
					{ id: 'what', title: 'Che cos’è', body: [
						`${NAME_LATIN} confronta i significati delle parole tra arabo standard moderno, inglese, italiano e persiano. Ogni parola ha diversi significati e ogni significato ha un identificativo stabile condiviso tra le lingue: così si vede dove due parole si incontrano e dove si separano.`,
						...(c ? [`Ora contiene ${N(c.entries)} parole, ${N(c.concepts)} significati condivisi tra le lingue e ${N(c.links)} collegamenti tra parole e significati. Ogni lingua si scarica sul tuo dispositivo la prima volta che la usi e poi funziona offline.`] : [])
					]},
					{ id: 'review', title: 'Fonti e revisione', body: [
						'La maggior parte dei significati e dei collegamenti viene da dizionari aperti: Wiktionary (tramite kaikki.org), i WordNet inglese, arabo, italiano e persiano, Wikidata e il Wikizionario. Compaiono subito con l’etichetta di fonte «dizionario»; poi due modelli di IA li controllano e quelli che entrambi rifiutano vengono tolti.',
						'I significati che nessun dizionario collega a un’altra lingua passano a due modelli (Gemini e Workers AI): il collegamento compare se concordano; se non concordano decide Claude, un terzo modello, che sceglie una delle due risposte, un altro significato o nessun collegamento. Una persona controlla un campione dei risultati. I significati non ancora collegati compaiono solo dentro la loro parola, con l’etichetta «non ancora collegato». Le 50 parole del prototipo e i loro significati sono stati proposti da Claude. Le frasi di esempio vengono da Tatoeba (CC BY 2.0 FR).'
					]},
					{ id: 'sources', title: 'Licenze', body: [
						'Dati con licenza CC BY-SA 4.0. Caratteri: Noto Naskh Arabic e Vazirmatn, con licenza SIL Open Font License.'
					]},
					{ id: 'accessibility', title: 'Accessibilità', body: [
						'L’obiettivo è il livello AA delle WCAG 2.2: tutto funziona da tastiera, il diagramma ha un’alternativa testuale, i colori rispettano il contrasto, il testo arabo e persiano va da destra a sinistra e ogni parola dichiara la sua lingua per una corretta pronuncia con i lettori di schermo. Ogni pagina è verificata con axe.'
					]}
				];
			default:
				return [
					{ id: 'what', title: 'What this is', body: [
						`${NAME_LATIN} compares what words mean across Modern Standard Arabic, English, Italian and Persian. Each word has several meanings, and each meaning has a stable ID shared by all languages, so you can see where two words meet and where they part.`,
						...(c ? [`It now holds ${N(c.entries)} words, ${N(c.concepts)} meanings shared across languages and ${N(c.links)} links between words and meanings. Each language downloads to your device the first time you use it, and then works offline.`] : [])
					]},
					{ id: 'review', title: 'Sources and review', body: [
						'Most meanings and links come from open dictionaries: Wiktionary (through kaikki.org), the English, Arabic, Italian and Persian WordNets, Wikidata and the Italian Wiktionary. They show straight away with the Source tag “Dictionary”; two AI models check them later, and any link both reject is removed.',
						'Meanings no dictionary links to another language go to two AI models (Gemini and Workers AI). A link shows when both agree. When they disagree, Claude, a third model, decides: it picks one of the two answers, another meaning, or no link. A person spot-checks a sample of the results. Meanings not linked yet show inside their own word only, tagged “Not linked yet”. The prototype’s 50 words and their meanings were proposed by Claude. Example sentences come from Tatoeba (CC BY 2.0 FR). The details under each meaning show its source, status and confidence.'
					]},
					{ id: 'sources', title: 'Licenses', body: [
						'The word data is under Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0). Fonts: Noto Naskh Arabic and Vazirmatn, under the SIL Open Font License.'
					]},
					{ id: 'accessibility', title: 'Accessibility', body: [
						'We aim for WCAG 2.2 level AA: everything works with a keyboard, the diagram has a full text alternative, colors meet contrast ratios, Arabic and Persian text runs right to left, and every word declares its language so screen readers pronounce it correctly. Every page is checked automatically with axe. If something does not work for you, please tell us.'
					]}
				];
		}
	});

	const LINKS = $derived([
		{ href: 'contribute/', name: CONTRIBUTE[locale].link, text: CONTRIBUTE[locale].linkText },
		{ href: 'words/', name: m.wordsListLink, text: m.wordsListText },
		{ href: 'etymology/', name: m.explainTitle, text: '' },
		{ href: 'credits/', name: m.creditsLink, text: '' },
		{ href: 'privacy/', name: PRIVACY[locale].link, text: '' }
	]);
</script>

<div class="about">
	{#each content as s (s.id)}
		<section aria-labelledby="{s.id}-title">
			<h2 id="{s.id}-title">{s.title}</h2>
			{#each s.body as p, i (i)}<p>{p}</p>{/each}
			{#if s.id === 'what'}
				<ul class="go still">
					{#each LINKS as l (l.href)}
						<li>
							<a class="btn" href="{base}/{locale}/{l.href}" onclick={onleave}>{l.name}</a>
							{#if l.text}<span class="muted">{l.text}</span>{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/each}
	<section aria-labelledby="contact-title">
		<h2 id="contact-title">{m.contactTitle}</h2>
		<p>{m.contactText}</p>
		<p><a class="btn" href="mailto:{CONTACT_EMAIL}"><bdi dir="ltr">{CONTACT_EMAIL}</bdi></a></p>
	</section>
	<p class="small muted">{m.licenseSmall}{#if manifest} · {m.dataVersion}: <code dir="ltr">{manifest.data_version}</code>{/if}</p>
	<p class="small muted copyright">© 2026 {locale === 'ar' || locale === 'fa' ? NAME_AR : NAME_LATIN}</p>
</div>

<style>
	h2 {
		font-size: 1.2rem;
	}
	section {
		margin-block-end: 1.5rem;
	}
	.go {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
		gap: 0.9rem 1rem;
		max-width: 46rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.go li {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.go .btn {
		font-weight: 650;
	}
	.go .muted {
		font-size: 0.88rem;
		line-height: 1.45;
	}
	.small {
		font-size: 0.8rem;
	}
</style>
