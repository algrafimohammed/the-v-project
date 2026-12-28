import type { Lang, Locale } from './i18n';

/** The words and meanings of the small working canvases on the help page: real ones, only a few of each word's. */
export type DemoMeaning = 'body' | 'leader' | 'mind' | 'foam' | 'cape' | 'begin' | 'lead' | 'table' | 'pool' | 'dive' | 'source';
export const DEMO_WORDS: { uid: Lang; text: string; own: DemoMeaning[] }[] = [
	{ uid: 'en', text: 'head', own: ['body', 'leader', 'mind', 'foam'] },
	{ uid: 'ar', text: 'رأس', own: ['body', 'leader', 'cape', 'begin'] },
	{ uid: 'it', text: 'testa', own: ['body', 'mind', 'lead'] }
];
/** What "head" is in the other languages, for each of its meanings. */
export const DEMO_ACROSS: Record<'ar' | 'it' | 'fa', [DemoMeaning, string][]> = {
	ar: [['body', 'رأس'], ['leader', 'رئيس'], ['mind', 'عقل'], ['foam', 'رغوة']],
	it: [['body', 'testa'], ['leader', 'capo'], ['mind', 'mente'], ['foam', 'schiuma']],
	fa: [['body', 'سر'], ['leader', 'رئیس'], ['mind', 'ذهن'], ['foam', 'کف']]
};

export interface DemoText {
	means: Record<DemoMeaning, string>;
	/** The headings of two bubbles of "head". */
	ends: string;
	places: string;
	/** Said on a picture nobody has touched yet. */
	tryIt: string;
	/** A step done, and what comes after the last. */
	done: string;
	again: string;
	/** What the numbers are for. */
	press: string;
	sharedWith: string;
	both: string;
	added: string;
	boardOf: string;
	onDevice: string;
	openIt: string;
	get: string;
	yours: [string, string, string];
	noteText: string;
	number: string;
}
const en: DemoText = {
	means: { body: 'top of the body', leader: 'leader', mind: 'mind', foam: 'foam on a drink', cape: 'headland', begin: 'beginning', lead: 'first place', table: 'top of a table', pool: 'end of a pool table', dive: 'top of a pier', source: 'source of a river' },
	ends: 'The end of something',
	places: 'A high place',
	tryIt: 'This works: press or drag',
	done: 'Done',
	again: 'Start over',
	press: 'Press a number to see its part.',
	sharedWith: 'Said with',
	both: 'Linked. Drag one and the other follows.',
	added: 'On your study board',
	boardOf: 'Study board',
	onDevice: 'Works offline',
	openIt: 'Open',
	get: 'Download',
	yours: ['head and رأس', 'head and testa', 'Origin of head'],
	noteText: 'Ask about this one',
	number: 'Show part {n}: {a}'
};
const ar: DemoText = {
	means: { body: 'أعلى الجسد', leader: 'قائد', mind: 'عقل', foam: 'رغوة على المشروب', cape: 'أرض ممتدة في البحر', begin: 'بداية', lead: 'المركز الأول', table: 'صدر المائدة', pool: 'طرف طاولة البلياردو', dive: 'طرف الرصيف', source: 'منبع النهر' },
	ends: 'طرف شيء',
	places: 'موضع عالٍ',
	tryIt: 'هذه تعمل: اضغط أو اسحب',
	done: 'تمّ',
	again: 'من البداية',
	press: 'اضغط رقمًا لترى جزأه.',
	sharedWith: 'تقوله',
	both: 'مرتبطان. اسحب أحدهما يتبعه الآخر.',
	added: 'على لوحة دراستك',
	boardOf: 'لوحة الدراسة',
	onDevice: 'تعمل دون إنترنت',
	openIt: 'افتح',
	get: 'نزّل',
	yours: ['head ورأس', 'head و testa', 'أصل head'],
	noteText: 'اسأل عن هذه',
	number: 'أظهر الجزء {n}: {a}'
};
const it: DemoText = {
	means: { body: 'cima del corpo', leader: 'capo, guida', mind: 'mente', foam: 'schiuma di una bibita', cape: 'promontorio', begin: 'inizio', lead: 'primo posto', table: 'capotavola', pool: 'capo del biliardo', dive: 'punta del molo', source: 'sorgente di un fiume' },
	ends: 'L’estremità di qualcosa',
	places: 'Un posto alto',
	tryIt: 'Funziona: premi o trascina',
	done: 'Fatto',
	again: 'Ricomincia',
	press: 'Premi un numero per vedere la sua parte.',
	sharedWith: 'Si dice con',
	both: 'Collegati: trascinane uno e l’altro lo segue.',
	added: 'Sulla tua lavagna',
	boardOf: 'Lavagna',
	onDevice: 'Funziona offline',
	openIt: 'Apri',
	get: 'Scarica',
	yours: ['head e رأس', 'head e testa', 'Origine di head'],
	noteText: 'Da chiedere',
	number: 'Mostra la parte {n}: {a}'
};
const fa: DemoText = {
	means: { body: 'بالای بدن', leader: 'رهبر', mind: 'ذهن', foam: 'کفِ نوشیدنی', cape: 'دماغه', begin: 'آغاز', lead: 'جای نخست', table: 'بالای میز', pool: 'سر میز بیلیارد', dive: 'سر اسکله', source: 'سرچشمهٔ رود' },
	ends: 'سرِ چیزی',
	places: 'جای بلند',
	tryIt: 'این کار می‌کند: بزنید یا بکشید',
	done: 'انجام شد',
	again: 'از نو',
	press: 'شماره‌ای را بزنید تا بخشش را ببینید.',
	sharedWith: 'با این گفته می‌شود',
	both: 'پیوند خوردند: یکی را بکشید، دیگری هم می‌آید.',
	added: 'روی تختهٔ مطالعهٔ شما',
	boardOf: 'تختهٔ مطالعه',
	onDevice: 'بدون اینترنت کار می‌کند',
	openIt: 'باز کن',
	get: 'بارگیری کن',
	yours: ['head و رأس', 'head و testa', 'ریشهٔ head'],
	noteText: 'دربارهٔ این بپرس',
	number: 'بخش {n} را نشان بده: {a}'
};
export const DEMO: Record<Locale, DemoText> = { en, ar, it, fa };
