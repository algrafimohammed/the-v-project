/**
 * Interface text in the four site languages.
 * Templates use {a} and {b} for headwords; the Fmt component renders those
 * inside <bdi lang="…"> so mixed-direction sentences read correctly.
 */
export const LOCALES = ['ar', 'en', 'it', 'fa'] as const;
export type Locale = (typeof LOCALES)[number];
export type Lang = Locale;
export const DEFAULT_LOCALE: Locale = 'ar';
/** The site's language for a first visit: the first of the device's languages the site has, or English when it has none of them. */
export function deviceLocale(languages: readonly string[]): Locale {
	return languages.map((l) => l.toLowerCase().split(/[-_]/)[0]).find(isLocale) ?? 'en';
}
export const LOCALE_DIR: Record<Locale, 'rtl' | 'ltr'> = {
	ar: 'rtl',
	en: 'ltr',
	it: 'ltr',
	fa: 'rtl'
};
export const AUTONYM: Record<Locale, string> = {
	ar: 'العربية',
	en: 'English',
	it: 'Italiano',
	fa: 'فارسی'
};

export function isLocale(x: unknown): x is Locale {
	return typeof x === 'string' && (LOCALES as readonly string[]).includes(x);
}

/** Making one is slow, and a canvas writes many numbers. */
const NUMBERS = new Map<Locale, Intl.NumberFormat>();
export function num(locale: Locale, n: number): string {
	let f = NUMBERS.get(locale);
	if (!f) NUMBERS.set(locale, (f = new Intl.NumberFormat(locale)));
	return f.format(n);
}

export function date(locale: Locale, iso: string): string {
	const d = new Date(iso + 'T00:00:00Z');
	return new Intl.DateTimeFormat(locale, {
		dateStyle: 'medium',
		timeZone: 'UTC'
	}).format(d);
}

export function percent(locale: Locale, x: number): string {
	return new Intl.NumberFormat(locale, { style: 'percent' }).format(x);
}

import { EXTRA, type Extra } from './i18n-extra';
import { DATA_TEXT, type DataText } from './i18n-data';
import { WORKSPACE, type Workspace } from './i18n-workspace';
import { ETYMOLOGY_TEXT, type EtymologyText } from './i18n-etymology';
import { REVIEW_TEXT, type ReviewText } from './i18n-review';
import { NOTES_TEXT, type NotesText } from './i18n-notes';
import { NAME_AR, NAME_LATIN } from './name';

type PosKey = 'noun' | 'verb' | 'adjective' | 'adverb' | 'preposition' | 'particle' | 'interjection' | 'phrase';

export interface Messages {
	siteName: string;
	tagline: string;
	skip: string;
	navLabel: string;
	navCompare: string;
	navWords: string;
	navAbout: string;
	langSwitch: string;
	titleSuffix: string;
	langName: Record<Lang, string>;
	/** "Arabic"/"Persian" as an adjective before "word", in this language's grammar. */
	langAdj: Record<Lang, string>;
	pos: Record<PosKey, string>;
	meanings: (n: number) => string;
	words: (n: number) => string;

	compareTitle: string;
	compareIntro: string;
	firstWord: string;
	secondWord: string;
	searchHint: string;
	comboHelp: string;
	clear: (label: string) => string;
	swap: string;
	results: (n: number) => string;
	noResults: string;
	didYouMean: string;
	loading: string;
	loadError: string;
	retry: string;
	missingWord: string;

	aiBanner: string;
	aiBannerLink: string;
	tryTitle: string;
	tryIntro: string;
	pairLink: string;
	oneWordPrompt: string;
	meaningsOf: string;
	/** Closes a bubble of meanings opened by hand. */
	openBubble: string;
	vennTitle: string;
	/** Summary with {a} and {b}; counts are already in the text. */
	shareLine: (both: number, onlyA: number, onlyB: number) => string;
	onlyIn: string;
	inBoth: string;
	none: string;
	filterLegend: string;
	hidden: (n: number) => string;
	showAll: string;
	equivalentsIn: (lang: Lang) => string;
	noEquivalent: (lang: Lang) => string;
	sameLangEquivalents: (lang: Lang) => string;
	useBadge: string;
	useExplain: string;
	details: string;
	source: string;
	sourceAi: (name: string, when: string) => string;
	sourceDictionary: (name: string) => string;
	sourceHuman: (name: string) => string;
	status: string;
	statusProposed: string;
	statusApproved: string;
	statusRejected: string;
	confidence: string;
	meaningId: string;
	sideLabel: string;

	/* Diagram plane and its controls */
	expandNav: string;
	collapseNav: string;
	menu: string;
	planeLabel: string;
	planeHelp: string;
	controlsLabel: string;
	addWord: string;
	addWordTitle: string;
	chooseLanguage: string;
	searchIn: (lang: Lang) => string;
	back: string;
	close: string;
	twoWordsMax: string;
	removeWord: string;
	clearPlane: string;
	cleared: string;
	undo: string;
	zoomIn: string;
	zoomOut: string;
	fitView: string;
	zoomLevel: (pct: string) => string;
	filterTags: string;
	listView: string;
	darkTheme: string;
	suggested: (w: string) => string;
	gotIt: string;
	navAcross: string;
	navMeaning: string;
	acrossTitle: string;
	meaningTitle: string;
	chooseWord: string;
	chooseWordTitle: string;
	chooseMeaning: string;
	chooseMeaningTitle: string;
	meaningSearch: string;
	noMeaningFound: string;
	acrossHelpTitle: string;
	acrossHelpText: string;
	meaningHelpTitle: string;
	meaningHelpText: string;
	acrossLine: (n: number) => string;
	meaningLine: (n: number) => string;
	noneYet: string;
	sharedMeanings: string;
	compareWith: string;
	showAcross: string;
	wordsForMeaning: string;
	thisMeaning: string;
	aboutWord: string;
	orTryOne: string;
	emptyTitle: string;
	emptyText: string;
	orTry: string;
	aiShort: string;
	moreInfo: string;
	tagsLabel: string;
	wordAdded: string;
	wordRemoved: string;
	searchHintOne: string;
	oneWordLine: (n: number) => string;

	wordFacts: string;
	language: string;
	partOfSpeech: string;
	vocalized: string;
	translit: string;
	forms: string;
	variety: string;
	otherLanguages: string;
	compareLink: string;
	noOtherWords: string;

	wordsTitle: string;
	wordsIntro: (n: number) => string;
	filterWords: string;
	filterWordsHint: string;
	wordsShown: (n: number) => string;
	tableCaption: string;
	rowHeader: string;

	aboutTitle: string;
	dataVersion: string;
}

const enPos = {
	noun: 'noun',
	verb: 'verb',
	adjective: 'adjective',
	adverb: 'adverb',
	preposition: 'preposition',
	particle: 'particle',
	interjection: 'interjection',
	phrase: 'phrase'
};

function arCount(n: number, forms: { one: string; two: string; few: string; many: string; zero: string }): string {
	const rule = new Intl.PluralRules('ar').select(n);
	const d = num('ar', n);
	if (n === 0) return forms.zero;
	if (rule === 'one') return forms.one;
	if (rule === 'two') return forms.two;
	if (rule === 'few') return `${d} ${forms.few}`;
	return `${d} ${forms.many}`;
}

const arMeanings = (n: number) =>
	arCount(n, {
		zero: 'لا معاني',
		one: 'معنى واحد',
		two: 'معنيان',
		few: 'معانٍ',
		many: 'معنًى'
	});

const ar: Messages = {
	siteName: NAME_AR,
	tagline: 'قارن معاني الكلمات بين العربية والإنجليزية والإيطالية والفارسية.',
	skip: 'انتقل إلى المحتوى',
	navLabel: 'الرئيسية',
	navCompare: 'قارن بين الكلمات',
	navWords: 'الكلمات',
	navAbout: 'عن الموقع',
	langSwitch: 'لغة الموقع',
	titleSuffix: NAME_AR,
	langName: {
		ar: 'العربية',
		en: 'الإنجليزية',
		it: 'الإيطالية',
		fa: 'الفارسية'
	},
	langAdj: { ar: 'عربية', en: 'إنجليزية', it: 'إيطالية', fa: 'فارسية' },
	pos: {
		noun: 'اسم',
		verb: 'فعل',
		adjective: 'صفة',
		adverb: 'ظرف',
		preposition: 'حرف جر',
		particle: 'حرف',
		interjection: 'تعجب',
		phrase: 'عبارة'
	},
	meanings: arMeanings,
	words: (n) =>
		arCount(n, {
			zero: 'لا كلمات',
			one: 'كلمة واحدة',
			two: 'كلمتان',
			few: 'كلمات',
			many: 'كلمة'
		}),

	compareTitle: 'قارن بين الكلمات',
	compareIntro:
		'اختر كلمتين من أي لغة من اللغات الأربع. يبيّن الرسم المعاني المشتركة بينهما والمعاني الخاصة بكل واحدة.',
	firstWord: 'الكلمة الأولى',
	secondWord: 'الكلمة الثانية',
	searchHint: 'اكتب بالعربية أو الإنجليزية أو الإيطالية أو الفارسية. لا بأس بالتشكيل أو اختلاف الإملاء.',
	comboHelp: 'استخدم السهمين للأعلى والأسفل للتنقل بين النتائج، ثم Enter للاختيار، وEscape للإغلاق.',
	clear: (label) => `امسح ${label}`,
	swap: 'بدّل الكلمتين',
	results: (n) =>
		n === 0
			? 'لا نتائج'
			: arCount(n, {
					zero: '',
					one: 'نتيجة واحدة',
					two: 'نتيجتان',
					few: 'نتائج',
					many: 'نتيجة'
				}),
	noResults: 'لا توجد كلمة مطابقة. تحقق من الإملاء أو جرّب لغة أخرى.',
	didYouMean: 'هل تقصد',
	loading: 'جارٍ تحميل الكلمات…',
	loadError: 'تعذّر تحميل قائمة الكلمات. تحقق من الاتصال ثم أعد المحاولة.',
	retry: 'أعد المحاولة',
	missingWord: 'لم نجد إحدى الكلمات الموجودة في الرابط. اخترها من جديد.',

	aiBanner: 'كل المعاني والروابط هنا اقترحها الذكاء الاصطناعي ولم تُراجَع بعد، فتعامل معها على أنها مسودة.',
	aiBannerLink: 'كيف تتم المراجعة',
	tryTitle: 'جرّب زوجًا',
	tryIntro: 'لا تعرف من أين تبدأ؟ في هذه الأزواج تداخلات لافتة:',
	pairLink: '{a} و{b}',
	oneWordPrompt: 'اختر الآن كلمة ثانية لترى ما تشترك فيه الكلمتان.',
	meaningsOf: 'معاني {a}',
	openBubble: 'قرِّب لترى معانيها',
	vennTitle: 'كيف تتداخل المعاني',
	shareLine: (both, onlyA, onlyB) => {
		const shared =
			both === 0
				? 'لا يشترك {a} و{b} في أي معنى في بياناتنا.'
				: `${arCount(both, { zero: '', one: 'معنى واحد مشترك', two: 'معنيان مشتركان', few: 'معانٍ مشتركة', many: 'معنًى مشتركًا' })} بين {a} و{b}.`;
		const part = (n: number, tok: string) => (n === 0 ? `لا معنى خاصًّا بـ${tok}` : `${arMeanings(n)} في ${tok} فقط`);
		return `${shared} ${part(onlyA, '{a}')}، و${part(onlyB, '{b}')}.`;
	},
	onlyIn: 'في {a} فقط',
	inBoth: 'في الكلمتين',
	none: 'لا شيء',
	filterLegend: 'أخفِ المعاني الموسومة بـ',
	hidden: (n) => `المخفي: ${num('ar', n)}`,
	showAll: 'أظهر الكل',
	equivalentsIn: (l) => `بال${ar.langAdj[l]}:`,
	noEquivalent: (l) => `لا توجد بعدُ كلمة ${ar.langAdj[l]} لهذا المعنى في بياناتنا.`,
	sameLangEquivalents: () => 'كلمات أخرى بهذا المعنى:',
	useBadge: 'استعمال',
	useExplain: 'استعمال ثابت أو عبارة متداولة، لا معنى معجمي.',
	details: 'التفاصيل',
	source: 'المصدر',
	sourceAi: (name, when) => `اقتراح ذكاء اصطناعي (${name}، ${when})`,
	sourceDictionary: (name) => `معجم: ${name}`,
	sourceHuman: (name) => `إدخال بشري: ${name}`,
	status: 'حالة المراجعة',
	statusProposed: 'مقترح، لم يُراجَع بعد',
	statusApproved: 'معتمد',
	statusRejected: 'مرفوض',
	confidence: 'ثقة الذكاء الاصطناعي',
	meaningId: 'رمز المعنى',
	sideLabel: '{a}:',

	expandNav: 'وسّع القائمة',
	collapseNav: 'صغّر القائمة',
	menu: 'القائمة',
	planeLabel: 'مخطط المعاني',
	planeHelp:
		'اسحب لتحريك المخطط، واستخدم عجلة الفأرة أو قرّب بإصبعين للتكبير. عند التركيز على المخطط: الأسهم للتحريك، و+ و- للتكبير والتصغير، و0 لملاءمة الشاشة. Tab ينقلك بين المعاني.',
	controlsLabel: 'أدوات المخطط',
	addWord: 'أضف كلمة',
	addWordTitle: 'أضف كلمة إلى المخطط',
	chooseLanguage: 'اختر اللغة أولًا',
	searchIn: (l) => `ابحث في ${ar.langName[l]}`,
	back: 'رجوع',
	close: 'إغلاق',
	twoWordsMax: 'يتسع المخطط لكلمتين. احذف إحداهما لتضيف غيرها.',
	removeWord: 'احذف {a}',
	clearPlane: 'امسح المخطط',
	cleared: 'مُسح المخطط.',
	undo: 'تراجع',
	zoomIn: 'كبّر',
	zoomOut: 'صغّر',
	fitView: 'لائم الشاشة',
	zoomLevel: (pct) => `التكبير ${pct}`,
	filterTags: 'تصفية الوسوم',
	listView: 'اعرض كقائمة',
	darkTheme: 'الوضع الداكن',
	suggested: (w) => `أفضل تطابق: ${w}. اضغط Enter لاختياره أو اكتب كلمة أخرى.`,
	gotIt: 'فهمت',
	navAcross: 'ترجم كلمة',
	navMeaning: 'كلمات لمعنى واحد',
	acrossTitle: 'ترجم كلمة',
	meaningTitle: 'كلمات لمعنى واحد',
	chooseWord: 'اختر كلمة',
	chooseWordTitle: 'اختر كلمة لعرضها في كل اللغات',
	chooseMeaning: 'اختر معنى',
	chooseMeaningTitle: 'اختر معنى',
	meaningSearch: 'ابحث في المعاني',
	noMeaningFound: 'لا يوجد معنى يطابق بحثك.',
	acrossHelpTitle: 'شاهد كلمة واحدة في كل اللغات',
	acrossHelpText:
		'اختر كلمة: تظهر معانيها في الوسط، ولكل لغة أخرى دائرة فيها الكلمات التي تشاركها هذه المعاني، وتصل الخطوط كل معنى بكلماته.',
	meaningHelpTitle: 'اعثر على كلمات معنى واحد',
	meaningHelpText: 'اختر معنى: لكل لغة دائرة فيها كلماتها لهذا المعنى.',
	acrossLine: (n) => `تشارك {a} معانيها مع ${ar.words(n)} في اللغات الأخرى.`,
	meaningLine: (n) => `لهذا المعنى ${ar.words(n)} في بياناتنا.`,
	noneYet: 'لا شيء في بياناتنا بعد',
	sharedMeanings: 'المعاني المشتركة',
	compareWith: 'قارنها مع {a}',
	showAcross: 'اعرض {a} في كل اللغات',
	wordsForMeaning: 'كلمات هذا المعنى في كل اللغات',
	thisMeaning: 'المعنى',
	aboutWord: 'عن هذه الكلمة',
	orTryOne: 'أو جرّب واحدًا من هذه:',
	emptyTitle: 'ابدأ بإضافة كلمة',
	emptyText: 'أضف كلمة لترى معانيها، أو كلمتين لترى المعاني المشتركة بينهما.',
	orTry: 'أو جرّب زوجًا:',
	aiShort: 'مسودة من الذكاء الاصطناعي، لم تُراجَع',
	moreInfo: 'معلومات المعنى',
	tagsLabel: 'الوسوم',
	wordAdded: 'أُضيفت {a} إلى المخطط.',
	wordRemoved: 'حُذفت {a} من المخطط.',

	searchHintOne: 'لا بأس بالتشكيل واختلاف الإملاء والصيغ المصرّفة.',
	oneWordLine: (n) => `لـ{a} ${arMeanings(n)} في بياناتنا.`,
	wordFacts: 'عن الكلمة',
	language: 'اللغة',
	partOfSpeech: 'نوع الكلمة',
	vocalized: 'بالتشكيل',
	translit: 'النطق بالحروف اللاتينية',
	forms: 'صيغ أخرى',
	variety: 'الضرب',
	otherLanguages: 'الكلمات التي تحمل هذا المعنى',
	compareLink: 'قارن {a} مع {b}',
	noOtherWords: 'لا توجد كلمات أخرى بهذا المعنى في بياناتنا بعد.',

	wordsTitle: 'كل الكلمات',
	wordsIntro: (n) => `${num('ar', n)} كلمة في قواميس التطبيق. ابحث عن أي كلمة منها بأي من اللغات الأربع.`,
	filterWords: 'ابحث في الكلمات',
	filterWordsHint: 'يطابق أي صيغة من الكلمة في أي لغة.',
	wordsShown: (n) => `المعروض: ${num('ar', n)}`,
	tableCaption: 'الكلمات حسب المجموعة واللغة',
	rowHeader: 'المجموعة',

	aboutTitle: `عن ${NAME_AR}`,
	dataVersion: 'إصدار البيانات'
};

const en: Messages = {
	siteName: NAME_LATIN,
	tagline: 'Compare what words mean across Arabic, English, Italian and Persian.',
	skip: 'Skip to main content',
	navLabel: 'Main',
	navCompare: 'Compare words',
	navWords: 'Words',
	navAbout: 'About',
	langSwitch: 'Site language',
	titleSuffix: NAME_LATIN,
	langName: { ar: 'Arabic', en: 'English', it: 'Italian', fa: 'Persian' },
	langAdj: { ar: 'Arabic', en: 'English', it: 'Italian', fa: 'Persian' },
	pos: enPos,
	meanings: (n) => (n === 0 ? 'no meanings' : n === 1 ? '1 meaning' : `${num('en', n)} meanings`),
	words: (n) => (n === 1 ? '1 word' : `${num('en', n)} words`),

	compareTitle: 'Compare words',
	compareIntro:
		'Pick two words in any of the four languages. The diagram shows which meanings they share and which belong to only one of them.',
	firstWord: 'First word',
	secondWord: 'Second word',
	searchHint: 'Type in Arabic, English, Italian or Persian. Diacritics and spelling variants are fine.',
	comboHelp: 'Use the up and down arrows to move through results, Enter to choose, Escape to close.',
	clear: (label) => `Clear ${label.toLowerCase()}`,
	swap: 'Swap words',
	results: (n) => (n === 0 ? 'No results' : n === 1 ? '1 result' : `${num('en', n)} results`),
	noResults: 'No word matches. Check the spelling or try another language.',
	didYouMean: 'Did you mean',
	loading: 'Loading words…',
	loadError: 'The word list could not load. Check your connection and try again.',
	retry: 'Try again',
	missingWord: 'One of the words in this link was not found. Please pick it again.',

	aiBanner: 'Every meaning and link here was proposed by AI and has not been reviewed yet, so treat it as a draft.',
	aiBannerLink: 'How review works',
	tryTitle: 'Try a pair',
	tryIntro: 'Not sure where to start? These pairs overlap in interesting ways:',
	pairLink: '{a} and {b}',
	oneWordPrompt: 'Now pick a second word to see what the two share.',
	meaningsOf: 'Meanings of {a}',
	openBubble: 'Zoom in to see them',
	vennTitle: 'How the meanings overlap',
	shareLine: (both, onlyA, onlyB) => {
		const shared =
			both === 0 ? '{a} and {b} share no meanings in our data.' : `{a} and {b} share ${en.meanings(both)}.`;
		const part = (n: number, tok: string) => `${en.meanings(n)} only in ${tok}`;
		const p1 = part(onlyA, '{a}');
		return `${shared} ${p1[0].toUpperCase()}${p1.slice(1)}; ${part(onlyB, '{b}')}.`;
	},
	onlyIn: 'Only in {a}',
	inBoth: 'In both',
	none: 'None',
	filterLegend: 'Hide meanings tagged',
	hidden: (n) => `Hidden: ${num('en', n)}`,
	showAll: 'Show all',
	equivalentsIn: (l) => `In ${en.langName[l]}:`,
	noEquivalent: (l) => `No ${en.langAdj[l]} word for this in our data yet.`,
	sameLangEquivalents: () => 'Other words with this meaning:',
	useBadge: 'Use',
	useExplain: 'A set use or formula, not a dictionary meaning.',
	details: 'Details',
	source: 'Source',
	sourceAi: (name, when) => `AI proposal (${name}, ${when})`,
	sourceDictionary: (name) => `Dictionary: ${name}`,
	sourceHuman: (name) => `Human entry: ${name}`,
	status: 'Review status',
	statusProposed: 'Proposed, not reviewed yet',
	statusApproved: 'Approved',
	statusRejected: 'Rejected',
	confidence: 'AI confidence',
	meaningId: 'Meaning ID',
	sideLabel: '{a}:',

	expandNav: 'Expand menu',
	collapseNav: 'Collapse menu',
	menu: 'Menu',
	planeLabel: 'Meaning diagram',
	planeHelp:
		'Drag to move the diagram; scroll or pinch to zoom. With the diagram focused: arrow keys move it, + and − zoom, 0 fits it to the screen. Tab goes through the meanings.',
	controlsLabel: 'Diagram controls',
	addWord: 'Add word',
	addWordTitle: 'Add a word to the diagram',
	chooseLanguage: 'First choose the language',
	searchIn: (l) => `Search in ${en.langName[l]}`,
	back: 'Back',
	close: 'Close',
	twoWordsMax: 'The diagram holds two words. Remove one to add another.',
	removeWord: 'Remove {a}',
	clearPlane: 'Clear the diagram',
	cleared: 'Diagram cleared.',
	undo: 'Undo',
	zoomIn: 'Zoom in',
	zoomOut: 'Zoom out',
	fitView: 'Fit to screen',
	zoomLevel: (pct) => `Zoom ${pct}`,
	filterTags: 'Filter tags',
	listView: 'Show as list',
	darkTheme: 'Dark theme',
	suggested: (w) => `Best match: ${w}. Press Enter to choose it, or type another word.`,
	gotIt: 'Got it',
	navAcross: 'Translate a word',
	navMeaning: 'Words for a meaning',
	acrossTitle: 'Translate a word',
	meaningTitle: 'Words for one meaning',
	chooseWord: 'Choose word',
	chooseWordTitle: 'Choose a word to see in every language',
	chooseMeaning: 'Choose meaning',
	chooseMeaningTitle: 'Choose a meaning',
	meaningSearch: 'Search meanings',
	noMeaningFound: 'No meaning matches that.',
	acrossHelpTitle: 'See one word in every language',
	acrossHelpText:
		'Choose a word. Its meanings sit in the middle, each other language gets a circle with the words that share them, and lines join each meaning to its words.',
	meaningHelpTitle: 'Find the words for one meaning',
	meaningHelpText: 'Choose a meaning. Each language gets a circle with its words for it.',
	acrossLine: (n) => `{a} shares meanings with ${en.words(n)} in other languages.`,
	meaningLine: (n) => `This meaning has ${en.words(n)} in our data.`,
	noneYet: 'None in our data yet',
	sharedMeanings: 'Shared meanings',
	compareWith: 'Compare with {a}',
	showAcross: 'Show {a} in every language',
	wordsForMeaning: 'Words for this meaning in every language',
	thisMeaning: 'Meaning',
	aboutWord: 'About this word',
	orTryOne: 'Or try one:',
	emptyTitle: 'Start by adding a word',
	emptyText: 'Add one word to see its meanings, or two to see which meanings they share.',
	orTry: 'Or try a pair:',
	aiShort: 'AI draft, not reviewed yet',
	moreInfo: 'About this meaning',
	tagsLabel: 'Tags',
	wordAdded: '{a} added to the diagram.',
	wordRemoved: '{a} removed from the diagram.',

	searchHintOne: 'Diacritics, spelling variants and inflected forms are fine.',
	oneWordLine: (n) => `{a} has ${en.meanings(n)} in our data.`,
	wordFacts: 'About this word',
	language: 'Language',
	partOfSpeech: 'Part of speech',
	vocalized: 'With vowel marks',
	translit: 'Transliteration',
	forms: 'Other forms',
	variety: 'Variety',
	otherLanguages: 'Words with this meaning',
	compareLink: 'Compare {a} with {b}',
	noOtherWords: 'No other words with this meaning in our data yet.',

	wordsTitle: 'All words',
	wordsIntro: (n) => `The ${num('en', n)} words in the app’s dictionaries. Search any of them in any of the four languages.`,
	filterWords: 'Search words',
	filterWordsHint: 'Matches any form of a word in any language.',
	wordsShown: (n) => `Showing ${num('en', n)}`,
	tableCaption: 'Words by group and language',
	rowHeader: 'Group',

	aboutTitle: `About ${NAME_LATIN}`,
	dataVersion: 'Data version'
};

const it: Messages = {
	siteName: NAME_LATIN,
	tagline: 'Confronta i significati delle parole tra arabo, inglese, italiano e persiano.',
	skip: 'Vai al contenuto principale',
	navLabel: 'Principale',
	navCompare: 'Confronta parole',
	navWords: 'Parole',
	navAbout: 'Informazioni',
	langSwitch: 'Lingua del sito',
	titleSuffix: NAME_LATIN,
	langName: { ar: 'arabo', en: 'inglese', it: 'italiano', fa: 'persiano' },
	langAdj: { ar: 'araba', en: 'inglese', it: 'italiana', fa: 'persiana' },
	pos: {
		noun: 'nome',
		verb: 'verbo',
		adjective: 'aggettivo',
		adverb: 'avverbio',
		preposition: 'preposizione',
		particle: 'particella',
		interjection: 'interiezione',
		phrase: 'locuzione'
	},
	meanings: (n) => (n === 0 ? 'nessun significato' : n === 1 ? '1 significato' : `${num('it', n)} significati`),
	words: (n) => (n === 1 ? '1 parola' : `${num('it', n)} parole`),

	compareTitle: 'Confronta parole',
	compareIntro:
		'Scegli due parole in una qualsiasi delle quattro lingue. Il diagramma mostra quali significati hanno in comune e quali appartengono a una sola.',
	firstWord: 'Prima parola',
	secondWord: 'Seconda parola',
	searchHint: 'Scrivi in arabo, inglese, italiano o persiano. Accenti e varianti di grafia vanno bene.',
	comboHelp: 'Usa le frecce su e giù per scorrere i risultati, Invio per scegliere, Esc per chiudere.',
	clear: (label) => `Cancella ${label.toLowerCase()}`,
	swap: 'Scambia le parole',
	results: (n) => (n === 0 ? 'Nessun risultato' : n === 1 ? '1 risultato' : `${num('it', n)} risultati`),
	noResults: 'Nessuna parola corrisponde. Controlla la grafia o prova un’altra lingua.',
	didYouMean: 'Forse cercavi',
	loading: 'Caricamento delle parole…',
	loadError: 'Non è stato possibile caricare l’elenco delle parole. Controlla la connessione e riprova.',
	retry: 'Riprova',
	missingWord: 'Una delle parole di questo link non è stata trovata. Sceglila di nuovo.',

	aiBanner:
		'Tutti i significati e i collegamenti qui sono stati proposti dall’IA e non sono ancora stati revisionati: consideralo una bozza.',
	aiBannerLink: 'Come funziona la revisione',
	tryTitle: 'Prova una coppia',
	tryIntro: 'Non sai da dove cominciare? Queste coppie si sovrappongono in modi interessanti:',
	pairLink: '{a} e {b}',
	oneWordPrompt: 'Ora scegli una seconda parola per vedere cosa hanno in comune.',
	meaningsOf: 'Significati di {a}',
	openBubble: 'Avvicina per vederli',
	vennTitle: 'Come si sovrappongono i significati',
	shareLine: (both, onlyA, onlyB) => {
		const shared =
			both === 0
				? '{a} e {b} non hanno significati in comune nei nostri dati.'
				: `{a} e {b} hanno in comune ${it.meanings(both)}.`;
		const part = (n: number, tok: string) => `${it.meanings(n)} solo in ${tok}`;
		const p1 = part(onlyA, '{a}');
		return `${shared} ${p1[0].toUpperCase()}${p1.slice(1)}; ${part(onlyB, '{b}')}.`;
	},
	onlyIn: 'Solo in {a}',
	inBoth: 'In entrambe',
	none: 'Nessuno',
	filterLegend: 'Nascondi i significati con etichetta',
	hidden: (n) => `Nascosti: ${num('it', n)}`,
	showAll: 'Mostra tutto',
	equivalentsIn: (l) => `In ${it.langName[l]}:`,
	noEquivalent: (l) => `Nei nostri dati non c’è ancora una parola ${it.langAdj[l]} con questo significato.`,
	sameLangEquivalents: () => 'Altre parole con questo significato:',
	useBadge: 'Uso',
	useExplain: 'Un uso fisso o una formula, non un significato da dizionario.',
	details: 'Dettagli',
	source: 'Fonte',
	sourceAi: (name, when) => `Proposta dell’IA (${name}, ${when})`,
	sourceDictionary: (name) => `Dizionario: ${name}`,
	sourceHuman: (name) => `Inserimento umano: ${name}`,
	status: 'Stato della revisione',
	statusProposed: 'Proposto, non ancora revisionato',
	statusApproved: 'Approvato',
	statusRejected: 'Respinto',
	confidence: 'Fiducia dell’IA',
	meaningId: 'ID del significato',
	sideLabel: '{a}:',

	expandNav: 'Espandi il menu',
	collapseNav: 'Comprimi il menu',
	menu: 'Menu',
	planeLabel: 'Diagramma dei significati',
	planeHelp:
		'Trascina per spostare il diagramma; usa la rotella o due dita per lo zoom. Con il diagramma selezionato: le frecce lo spostano, + e − fanno lo zoom, 0 lo adatta allo schermo. Tab passa da un significato all’altro.',
	controlsLabel: 'Comandi del diagramma',
	addWord: 'Aggiungi parola',
	addWordTitle: 'Aggiungi una parola al diagramma',
	chooseLanguage: 'Prima scegli la lingua',
	searchIn: (l) => `Cerca in ${it.langName[l].toLowerCase()}`,
	back: 'Indietro',
	close: 'Chiudi',
	twoWordsMax: 'Il diagramma contiene due parole. Togline una per aggiungerne un’altra.',
	removeWord: 'Togli {a}',
	clearPlane: 'Svuota il diagramma',
	cleared: 'Diagramma svuotato.',
	undo: 'Annulla',
	zoomIn: 'Ingrandisci',
	zoomOut: 'Riduci',
	fitView: 'Adatta allo schermo',
	zoomLevel: (pct) => `Zoom ${pct}`,
	filterTags: 'Filtra le etichette',
	listView: 'Mostra come elenco',
	darkTheme: 'Tema scuro',
	suggested: (w) => `Corrispondenza migliore: ${w}. Premi Invio per sceglierla o scrivi un'altra parola.`,
	gotIt: 'Ho capito',
	navAcross: 'Traduci una parola',
	navMeaning: 'Parole per un significato',
	acrossTitle: 'Traduci una parola',
	meaningTitle: 'Parole per un significato',
	chooseWord: 'Scegli parola',
	chooseWordTitle: 'Scegli una parola da vedere in ogni lingua',
	chooseMeaning: 'Scegli significato',
	chooseMeaningTitle: 'Scegli un significato',
	meaningSearch: 'Cerca tra i significati',
	noMeaningFound: 'Nessun significato corrisponde.',
	acrossHelpTitle: 'Una parola in tutte le lingue',
	acrossHelpText:
		'Scegli una parola. I suoi significati stanno al centro, ogni altra lingua ha un cerchio con le parole che li condividono e le linee uniscono ogni significato alle sue parole.',
	meaningHelpTitle: 'Trova le parole per un significato',
	meaningHelpText: 'Scegli un significato. Ogni lingua ha un cerchio con le sue parole per esso.',
	acrossLine: (n) => `{a} condivide significati con ${it.words(n)} in altre lingue.`,
	meaningLine: (n) => `Questo significato ha ${it.words(n)} nei nostri dati.`,
	noneYet: 'Nessuna nei nostri dati per ora',
	sharedMeanings: 'Significati in comune',
	compareWith: 'Confronta con {a}',
	showAcross: 'Mostra {a} in ogni lingua',
	wordsForMeaning: 'Parole per questo significato in ogni lingua',
	thisMeaning: 'Significato',
	aboutWord: 'Su questa parola',
	orTryOne: 'Oppure provane uno:',
	emptyTitle: 'Inizia aggiungendo una parola',
	emptyText: 'Aggiungi una parola per vederne i significati, o due per vedere quali hanno in comune.',
	orTry: 'Oppure prova una coppia:',
	aiShort: 'Bozza dell’IA, non ancora rivista',
	moreInfo: 'Su questo significato',
	tagsLabel: 'Etichette',
	wordAdded: '{a} aggiunta al diagramma.',
	wordRemoved: '{a} tolta dal diagramma.',

	searchHintOne: 'Vanno bene accenti, varianti di grafia e forme flesse.',
	oneWordLine: (n) => `{a} ha ${it.meanings(n)} nei nostri dati.`,
	wordFacts: 'Informazioni sulla parola',
	language: 'Lingua',
	partOfSpeech: 'Parte del discorso',
	vocalized: 'Con le vocali',
	translit: 'Traslitterazione',
	forms: 'Altre forme',
	variety: 'Varietà',
	otherLanguages: 'Parole con questo significato',
	compareLink: 'Confronta {a} con {b}',
	noOtherWords: 'Nei nostri dati non ci sono ancora altre parole con questo significato.',

	wordsTitle: 'Tutte le parole',
	wordsIntro: (n) => `Le ${num('it', n)} parole dei dizionari dell’app. Cercane una in una qualsiasi delle quattro lingue.`,
	filterWords: 'Cerca parole',
	filterWordsHint: 'Trova qualsiasi forma di una parola in qualsiasi lingua.',
	wordsShown: (n) => `Mostrate: ${num('it', n)}`,
	tableCaption: 'Parole per gruppo e lingua',
	rowHeader: 'Gruppo',

	aboutTitle: `Informazioni su ${NAME_LATIN}`,
	dataVersion: 'Versione dei dati'
};

const fa: Messages = {
	siteName: NAME_AR,
	tagline: 'معنای واژه‌ها را در عربی، انگلیسی، ایتالیایی و فارسی مقایسه کنید.',
	skip: 'رفتن به محتوای اصلی',
	navLabel: 'اصلی',
	navCompare: 'مقایسهٔ واژه‌ها',
	navWords: 'واژه‌ها',
	navAbout: 'درباره',
	langSwitch: 'زبان سایت',
	titleSuffix: NAME_AR,
	langName: { ar: 'عربی', en: 'انگلیسی', it: 'ایتالیایی', fa: 'فارسی' },
	langAdj: { ar: 'عربی', en: 'انگلیسی', it: 'ایتالیایی', fa: 'فارسی' },
	pos: {
		noun: 'اسم',
		verb: 'فعل',
		adjective: 'صفت',
		adverb: 'قید',
		preposition: 'حرف اضافه',
		particle: 'حرف',
		interjection: 'صوت',
		phrase: 'عبارت'
	},
	meanings: (n) => (n === 0 ? 'هیچ معنایی' : `${num('fa', n)} معنا`),
	words: (n) => `${num('fa', n)} واژه`,

	compareTitle: 'واژه‌ها را مقایسه کنید',
	compareIntro:
		'دو واژه از هر یک از چهار زبان انتخاب کنید. نمودار نشان می‌دهد کدام معناها مشترک‌اند و کدام فقط مال یکی از آن‌هاست.',
	firstWord: 'واژهٔ اول',
	secondWord: 'واژهٔ دوم',
	searchHint: 'به عربی، انگلیسی، ایتالیایی یا فارسی بنویسید. اعراب و املاهای گوناگون اشکالی ندارد.',
	comboHelp: 'با کلیدهای جهت بالا و پایین میان نتیجه‌ها بروید، با Enter انتخاب کنید و با Escape ببندید.',
	clear: (label) => `پاک کردن ${label}`,
	swap: 'جابه‌جا کردن واژه‌ها',
	results: (n) => (n === 0 ? 'نتیجه‌ای نیست' : `${num('fa', n)} نتیجه`),
	noResults: 'واژه‌ای پیدا نشد. املا را بررسی کنید یا زبان دیگری را امتحان کنید.',
	didYouMean: 'منظورتان این بود؟',
	loading: 'در حال بارگذاری واژه‌ها…',
	loadError: 'فهرست واژه‌ها بارگذاری نشد. اتصال را بررسی کنید و دوباره تلاش کنید.',
	retry: 'تلاش دوباره',
	missingWord: 'یکی از واژه‌های این پیوند پیدا نشد. لطفاً دوباره انتخابش کنید.',

	aiBanner:
		'همهٔ معناها و پیوندهای اینجا را هوش مصنوعی پیشنهاد داده و هنوز بازبینی نشده‌اند؛ آن‌ها را پیش‌نویس بدانید.',
	aiBannerLink: 'بازبینی چطور انجام می‌شود',
	tryTitle: 'یک جفت را امتحان کنید',
	tryIntro: 'نمی‌دانید از کجا شروع کنید؟ این جفت‌ها همپوشانی جالبی دارند:',
	pairLink: '{a} و {b}',
	oneWordPrompt: 'حالا واژهٔ دوم را انتخاب کنید تا ببینید در چه چیزی مشترک‌اند.',
	meaningsOf: 'معناهای {a}',
	openBubble: 'برای دیدنشان نزدیک شو',
	vennTitle: 'معناها چطور روی هم می‌افتند',
	shareLine: (both, onlyA, onlyB) => {
		const shared =
			both === 0
				? '{a} و {b} در داده‌های ما هیچ معنای مشترکی ندارند.'
				: `{a} و {b} ${num('fa', both)} معنای مشترک دارند.`;
		const part = (n: number, tok: string) =>
			n === 0 ? `هیچ معنایی فقط مال ${tok} نیست` : `${num('fa', n)} معنا فقط در ${tok} است`;
		return `${shared} ${part(onlyA, '{a}')} و ${part(onlyB, '{b}')}.`;
	},
	onlyIn: 'فقط در {a}',
	inBoth: 'در هر دو',
	none: 'هیچ',
	filterLegend: 'پنهان کردن معناهای دارای برچسب',
	hidden: (n) => `پنهان: ${num('fa', n)}`,
	showAll: 'نمایش همه',
	equivalentsIn: (l) => `در ${fa.langName[l]}:`,
	noEquivalent: (l) => `هنوز در داده‌های ما واژهٔ ${fa.langAdj[l]} برای این معنا نیست.`,
	sameLangEquivalents: () => 'واژه‌های دیگر با این معنا:',
	useBadge: 'کاربرد',
	useExplain: 'کاربردی ثابت یا عبارتی رایج، نه معنای فرهنگ‌لغتی.',
	details: 'جزئیات',
	source: 'منبع',
	sourceAi: (name, when) => `پیشنهاد هوش مصنوعی (${name}، ${when})`,
	sourceDictionary: (name) => `فرهنگ لغت: ${name}`,
	sourceHuman: (name) => `ورودی انسانی: ${name}`,
	status: 'وضعیت بازبینی',
	statusProposed: 'پیشنهادی، هنوز بازبینی نشده',
	statusApproved: 'تأییدشده',
	statusRejected: 'ردشده',
	confidence: 'اطمینان هوش مصنوعی',
	meaningId: 'شناسهٔ معنا',
	sideLabel: '{a}:',

	expandNav: 'باز کردن منو',
	collapseNav: 'جمع کردن منو',
	menu: 'منو',
	planeLabel: 'نمودار معناها',
	planeHelp:
		'برای جابه‌جا کردن نمودار بکشید و برای بزرگ‌نمایی از چرخ موس یا دو انگشت استفاده کنید. وقتی نمودار انتخاب شده: کلیدهای جهت آن را جابه‌جا می‌کنند، + و − بزرگ و کوچک می‌کنند و 0 آن را اندازهٔ صفحه می‌کند. Tab بین معناها می‌رود.',
	controlsLabel: 'ابزارهای نمودار',
	addWord: 'افزودن واژه',
	addWordTitle: 'افزودن واژه به نمودار',
	chooseLanguage: 'اول زبان را انتخاب کنید',
	searchIn: (l) => `جست‌وجو در ${fa.langName[l]}`,
	back: 'بازگشت',
	close: 'بستن',
	twoWordsMax: 'نمودار دو واژه جا دارد. برای افزودن واژهٔ دیگر، یکی را حذف کنید.',
	removeWord: 'حذف {a}',
	clearPlane: 'پاک کردن نمودار',
	cleared: 'نمودار پاک شد.',
	undo: 'برگرداندن',
	zoomIn: 'بزرگ‌نمایی',
	zoomOut: 'کوچک‌نمایی',
	fitView: 'اندازهٔ صفحه',
	zoomLevel: (pct) => `بزرگ‌نمایی ${pct}`,
	filterTags: 'پالایش برچسب‌ها',
	listView: 'نمایش به‌صورت فهرست',
	darkTheme: 'حالت تیره',
	suggested: (w) => `بهترین تطابق: ${w}. برای انتخاب Enter را بزنید یا واژهٔ دیگری بنویسید.`,
	gotIt: 'متوجه شدم',
	navAcross: 'ترجمهٔ یک واژه',
	navMeaning: 'واژه‌های یک معنا',
	acrossTitle: 'ترجمهٔ یک واژه',
	meaningTitle: 'واژه‌های یک معنا',
	chooseWord: 'انتخاب واژه',
	chooseWordTitle: 'واژه‌ای برای دیدن در همهٔ زبان‌ها انتخاب کنید',
	chooseMeaning: 'انتخاب معنا',
	chooseMeaningTitle: 'یک معنا انتخاب کنید',
	meaningSearch: 'جستجوی معناها',
	noMeaningFound: 'هیچ معنایی پیدا نشد.',
	acrossHelpTitle: 'یک واژه را در همهٔ زبان‌ها ببینید',
	acrossHelpText:
		'یک واژه انتخاب کنید. معناهایش در وسط می‌آیند، هر زبان دیگر دایره‌ای با واژه‌هایی دارد که در این معناها شریک‌اند و خط‌ها هر معنا را به واژه‌هایش وصل می‌کنند.',
	meaningHelpTitle: 'واژه‌های یک معنا را پیدا کنید',
	meaningHelpText: 'یک معنا انتخاب کنید. هر زبان دایره‌ای با واژه‌هایش برای آن معنا دارد.',
	acrossLine: (n) => `{a} با ${fa.words(n)} در زبان‌های دیگر هم‌معناست.`,
	meaningLine: (n) => `این معنا در داده‌های ما ${fa.words(n)} دارد.`,
	noneYet: 'هنوز در داده‌های ما نیست',
	sharedMeanings: 'معناهای مشترک',
	compareWith: 'مقایسه با {a}',
	showAcross: 'نمایش {a} در همهٔ زبان‌ها',
	wordsForMeaning: 'واژه‌های این معنا در همهٔ زبان‌ها',
	thisMeaning: 'معنا',
	aboutWord: 'دربارهٔ این واژه',
	orTryOne: 'یا یکی از این‌ها را امتحان کنید:',
	emptyTitle: 'با افزودن یک واژه شروع کنید',
	emptyText: 'یک واژه اضافه کنید تا معناهایش را ببینید، یا دو واژه تا معناهای مشترکشان را ببینید.',
	orTry: 'یا یک جفت را امتحان کنید:',
	aiShort: 'پیش‌نویس هوش مصنوعی، هنوز بازبینی نشده',
	moreInfo: 'دربارهٔ این معنا',
	tagsLabel: 'برچسب‌ها',
	wordAdded: '{a} به نمودار اضافه شد.',
	wordRemoved: '{a} از نمودار حذف شد.',

	searchHintOne: 'اعراب، املای دیگر و صورت‌های صرفی اشکالی ندارد.',
	oneWordLine: (n) => `{a} در داده‌های ما ${fa.meanings(n)} دارد.`,
	wordFacts: 'دربارهٔ این واژه',
	language: 'زبان',
	partOfSpeech: 'نوع واژه',
	vocalized: 'با اعراب',
	translit: 'آوانویسی',
	forms: 'صورت‌های دیگر',
	variety: 'گونه',
	otherLanguages: 'واژه‌های دارای این معنا',
	compareLink: 'مقایسهٔ {a} با {b}',
	noOtherWords: 'هنوز در داده‌های ما واژهٔ دیگری با این معنا نیست.',

	wordsTitle: 'همهٔ واژه‌ها',
	wordsIntro: (n) => `${num('fa', n)} واژه در فرهنگ‌های برنامه. هر کدام را به هر یک از چهار زبان جست‌وجو کنید.`,
	filterWords: 'جستجوی واژه‌ها',
	filterWordsHint: 'هر صورتی از واژه را در هر زبانی پیدا می‌کند.',
	wordsShown: (n) => `نمایش: ${num('fa', n)}`,
	tableCaption: 'واژه‌ها بر اساس گروه و زبان',
	rowHeader: 'گروه',

	aboutTitle: `دربارهٔ ${NAME_AR}`,
	dataVersion: 'نسخهٔ داده‌ها'
};

export type AllMessages = Messages & Extra & DataText & Workspace & EtymologyText & ReviewText & NotesText;
export const MESSAGES: Record<Locale, AllMessages> = {
	ar: { ...ar, ...EXTRA.ar, ...DATA_TEXT.ar, ...WORKSPACE.ar, ...ETYMOLOGY_TEXT.ar, ...REVIEW_TEXT.ar, ...NOTES_TEXT.ar },
	en: { ...en, ...EXTRA.en, ...DATA_TEXT.en, ...WORKSPACE.en, ...ETYMOLOGY_TEXT.en, ...REVIEW_TEXT.en, ...NOTES_TEXT.en },
	it: { ...it, ...EXTRA.it, ...DATA_TEXT.it, ...WORKSPACE.it, ...ETYMOLOGY_TEXT.it, ...REVIEW_TEXT.it, ...NOTES_TEXT.it },
	fa: { ...fa, ...EXTRA.fa, ...DATA_TEXT.fa, ...WORKSPACE.fa, ...ETYMOLOGY_TEXT.fa, ...REVIEW_TEXT.fa, ...NOTES_TEXT.fa }
};

export function t(locale: Locale): AllMessages {
	return MESSAGES[locale];
}

export type Part = { text: string } | { token: string };

/** Splits "Only in {a}" into text and token parts. */
export function parts(template: string): Part[] {
	const out: Part[] = [];
	const re = /\{(\w+)\}/g;
	let last = 0;
	for (let m = re.exec(template); m; m = re.exec(template)) {
		if (m.index > last) out.push({ text: template.slice(last, m.index) });
		out.push({ token: m[1] });
		last = m.index + m[0].length;
	}
	if (last < template.length) out.push({ text: template.slice(last) });
	return out;
}

/** Plain-text version of a template, for <title> and aria-label. */
export function fill(template: string, values: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');
}
