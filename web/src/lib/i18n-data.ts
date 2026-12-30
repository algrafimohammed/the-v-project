import type { Locale } from './i18n';

/** Interface text for the per-language downloads: download status, examples and loading states. */
export interface DataText {
	notFound: string;
	searching: string;
	loadingWord: string;
	unlinkedNote: string;
	stillDownloading: (names: string[]) => string;
	showExamples: string;
	loadingExamples: string;
	examples: string;
	examplesFrom: string;
	noExamples: string;
	examplesFailed: string;
	downloadsTitle: string;
	downloadsIntro: string;
	dlNone: string;
	dlCore: (words: string) => string;
	dlFull: (words: string) => string;
	dlMemory: string;
	dlStale: string;
	dlProgress: (part: string, done: string, total: string) => string;
	dlCorePart: string;
	dlFullPart: string;
	dlError: (msg: string) => string;
	dlGetFull: (size: string) => string;
	dlGetCore: (size: string) => string;
	dlUpdate: string;
	dlRemove: string;
	dlRemoved: (lang: string) => string;
	dlNotRemoved: (lang: string) => string;
	dlOnData: string;
	dlOnDataHelp: string;
	dlUsage: (used: string) => string;
	dlNoStorage: string;
	mb: (n: number) => string;
}

const list = (names: string[], and: string, sep = ', ') =>
	names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(sep)}${and}${names[names.length - 1]}`;
/** Megabytes, with one decimal under 10 of them. */
export const mbIn = (locale: string) => (n: number) =>
	`${new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : locale === 'ar' ? 'ar-EG' : locale, { maximumFractionDigits: n < 10_000_000 ? 1 : 0 }).format(n / 1_000_000)}`;

const en: DataText = {
	notFound: 'That word or meaning isn’t in the downloaded data yet.',
	searching: 'Searching…',
	loadingWord: 'Loading this word…',
	unlinkedNote: 'No other word is linked to this meaning yet, so it shows inside this word only.',
	stillDownloading: (names) => `The ${list(names, ' and ')} dictionary is still downloading, so more words may appear soon.`,
	showExamples: 'Show example sentences',
	loadingExamples: 'Loading examples…',
	examples: 'Example sentences',
	examplesFrom: 'Sentences from',
	noExamples: 'No example sentences for this word yet.',
	examplesFailed: 'The example sentences didn’t load. Check your connection and try again.',
	downloadsTitle: 'Dictionaries on this device',
	downloadsIntro:
		'Each language downloads the first time you use it: first its most common words, then the whole dictionary in the background (not on mobile data, unless you allow it below). Once downloaded, it works offline.',
	dlNone: 'Not downloaded yet.',
	dlCore: (words) => `Most common words (${words}) on this device; the rest load one word at a time.`,
	dlFull: (words) => `All ${words} words on this device.`,
	dlMemory: 'This browser can’t keep it, so it downloads again on your next visit.',
	dlStale: 'A newer version is available.',
	dlProgress: (part, done, total) => `Downloading ${part}: ${done} of ${total} MB`,
	dlCorePart: 'the most common words',
	dlFullPart: 'the whole dictionary',
	dlError: (msg) => `The download stopped (${msg}).`,
	dlGetFull: (size) => `Download all words (${size} MB)`,
	dlGetCore: (size) => `Download common words (${size} MB)`,
	dlUpdate: 'Update',
	dlRemove: 'Remove from this device',
	dlRemoved: (lang) => `${lang} removed from this device.`,
	dlNotRemoved: (lang) => `${lang} couldn’t be removed from this device. Try again.`,
	dlOnData: 'Download whole dictionaries on mobile data too',
	dlOnDataHelp: 'Off by default, so whole dictionaries download only on Wi-Fi when your device says which it is using.',
	dlUsage: (used) => `This site uses ${used} MB on this device.`,
	dlNoStorage: 'This browser can’t keep dictionaries on the device, so words load as you need them.',
	mb: mbIn('en')
};

const ar: DataText = {
	notFound: 'هذه الكلمة أو هذا المعنى ليس في البيانات المنزَّلة بعد.',
	searching: 'جارٍ البحث…',
	loadingWord: 'جارٍ تحميل الكلمة…',
	unlinkedNote: 'لم تُربط بهذا المعنى كلمة أخرى بعد، فيظهر داخل هذه الكلمة وحدها.',
	stillDownloading: (names) => `ما زال معجم ${list(names, ' و')} يُنزَّل، فقد تظهر كلمات أخرى بعد قليل.`,
	showExamples: 'اعرض أمثلة',
	loadingExamples: 'جارٍ تحميل الأمثلة…',
	examples: 'أمثلة',
	examplesFrom: 'الجمل من',
	noExamples: 'لا أمثلة لهذه الكلمة بعد.',
	examplesFailed: 'لم تُحمَّل الأمثلة. تحقق من الاتصال ثم أعد المحاولة.',
	downloadsTitle: 'المعاجم على هذا الجهاز',
	downloadsIntro:
		'تُنزَّل كل لغة أول مرة تستعملها: أكثر كلماتها شيوعًا أولًا، ثم المعجم كله في الخلفية (لا على بيانات الجوّال إلا إن سمحت بذلك أدناه). بعد التنزيل يعمل دون اتصال.',
	dlNone: 'لم يُنزَّل بعد.',
	dlCore: (words) => `أكثر الكلمات شيوعًا (${words}) على هذا الجهاز، والبقية تُحمَّل كلمةً كلمة.`,
	dlFull: (words) => `كل الكلمات (${words}) على هذا الجهاز.`,
	dlMemory: 'هذا المتصفح لا يحتفظ به، فيُنزَّل من جديد في زيارتك القادمة.',
	dlStale: 'تتوفر نسخة أحدث.',
	dlProgress: (part, done, total) => `جارٍ تنزيل ${part}: ${done} من ${total} م.ب`,
	dlCorePart: 'أكثر الكلمات شيوعًا',
	dlFullPart: 'المعجم كله',
	dlError: (msg) => `توقف التنزيل (${msg}).`,
	dlGetFull: (size) => `نزِّل كل الكلمات (${size} م.ب)`,
	dlGetCore: (size) => `نزِّل الكلمات الشائعة (${size} م.ب)`,
	dlUpdate: 'حدِّث',
	dlRemove: 'احذفه من هذا الجهاز',
	dlRemoved: (lang) => `حُذفت ${lang} من هذا الجهاز.`,
	dlNotRemoved: (lang) => `تعذّر حذف ${lang} من هذا الجهاز. حاول مرة أخرى.`,
	dlOnData: 'نزِّل المعاجم كاملة على بيانات الجوّال أيضًا',
	dlOnDataHelp: 'مُطفأ في الأصل، فتُنزَّل المعاجم كاملة عبر Wi-Fi فقط حين يُخبر جهازك بنوع اتصاله.',
	dlUsage: (used) => `يستعمل هذا الموقع ${used} م.ب على هذا الجهاز.`,
	dlNoStorage: 'هذا المتصفح لا يحتفظ بالمعاجم على الجهاز، فتُحمَّل الكلمات عند الحاجة.',
	mb: mbIn('ar')
};

const it: DataText = {
	notFound: 'Questa parola o questo significato non è ancora nei dati scaricati.',
	searching: 'Ricerca in corso…',
	loadingWord: 'Caricamento della parola…',
	unlinkedNote: 'Nessun’altra parola è ancora collegata a questo significato, quindi compare solo dentro questa parola.',
	stillDownloading: (names) => `Il dizionario di ${list(names, ' e ')} si sta ancora scaricando: tra poco potrebbero comparire altre parole.`,
	showExamples: 'Mostra frasi di esempio',
	loadingExamples: 'Caricamento degli esempi…',
	examples: 'Frasi di esempio',
	examplesFrom: 'Frasi da',
	noExamples: 'Ancora nessuna frase di esempio per questa parola.',
	examplesFailed: 'Le frasi di esempio non sono state caricate. Controlla la connessione e riprova.',
	downloadsTitle: 'Dizionari su questo dispositivo',
	downloadsIntro:
		'Ogni lingua si scarica la prima volta che la usi: prima le parole più comuni, poi l’intero dizionario in background (non con i dati mobili, a meno che tu non lo consenta qui sotto). Una volta scaricata, funziona offline.',
	dlNone: 'Non ancora scaricato.',
	dlCore: (words) => `Le parole più comuni (${words}) sono su questo dispositivo; le altre si caricano una alla volta.`,
	dlFull: (words) => `Tutte le ${words} parole sono su questo dispositivo.`,
	dlMemory: 'Questo browser non può conservarlo, quindi si scarica di nuovo alla prossima visita.',
	dlStale: 'È disponibile una versione più recente.',
	dlProgress: (part, done, total) => `Download di ${part}: ${done} di ${total} MB`,
	dlCorePart: 'parole più comuni',
	dlFullPart: 'intero dizionario',
	dlError: (msg) => `Il download si è interrotto (${msg}).`,
	dlGetFull: (size) => `Scarica tutte le parole (${size} MB)`,
	dlGetCore: (size) => `Scarica le parole comuni (${size} MB)`,
	dlUpdate: 'Aggiorna',
	dlRemove: 'Rimuovi da questo dispositivo',
	dlRemoved: (lang) => `${lang}: rimosso da questo dispositivo.`,
	dlNotRemoved: (lang) => `${lang}: non è stato possibile rimuoverlo da questo dispositivo. Riprova.`,
	dlOnData: 'Scarica i dizionari completi anche con i dati mobili',
	dlOnDataHelp: 'Disattivato di base: i dizionari completi si scaricano solo con il Wi-Fi, quando il dispositivo dice quale connessione usa.',
	dlUsage: (used) => `Questo sito occupa ${used} MB su questo dispositivo.`,
	dlNoStorage: 'Questo browser non può conservare i dizionari sul dispositivo, quindi le parole si caricano quando servono.',
	mb: mbIn('it')
};

const fa: DataText = {
	notFound: 'این واژه یا این معنا هنوز در داده‌های بارگیری‌شده نیست.',
	searching: 'در حال جستجو…',
	loadingWord: 'در حال بارگذاری واژه…',
	unlinkedNote: 'هنوز واژهٔ دیگری به این معنا پیوند نخورده، پس فقط درون همین واژه نشان داده می‌شود.',
	stillDownloading: (names) => `فرهنگ ${list(names, ' و ', '، ')} هنوز در حال بارگیری است، پس شاید به‌زودی واژه‌های بیشتری بیاید.`,
	showExamples: 'نمایش جمله‌های نمونه',
	loadingExamples: 'در حال بارگذاری نمونه‌ها…',
	examples: 'جمله‌های نمونه',
	examplesFrom: 'جمله‌ها از',
	noExamples: 'هنوز جملهٔ نمونه‌ای برای این واژه نیست.',
	examplesFailed: 'جمله‌های نمونه بارگذاری نشدند. اتصال را بررسی کنید و دوباره تلاش کنید.',
	downloadsTitle: 'فرهنگ‌های روی این دستگاه',
	downloadsIntro:
		'هر زبان نخستین بار که آن را به کار ببرید بارگیری می‌شود: اول پرکاربردترین واژه‌ها، سپس کل فرهنگ در پس‌زمینه (نه با دادهٔ همراه، مگر آنکه پایین اجازه دهید). پس از بارگیری بدون اینترنت هم کار می‌کند.',
	dlNone: 'هنوز بارگیری نشده.',
	dlCore: (words) => `پرکاربردترین واژه‌ها (${words}) روی این دستگاه است؛ بقیه یکی‌یکی بارگذاری می‌شوند.`,
	dlFull: (words) => `همهٔ ${words} واژه روی این دستگاه است.`,
	dlMemory: 'این مرورگر نمی‌تواند آن را نگه دارد، پس در بازدید بعدی دوباره بارگیری می‌شود.',
	dlStale: 'نسخهٔ تازه‌تری هست.',
	dlProgress: (part, done, total) => `در حال بارگیری ${part}: ${done} از ${total} مگابایت`,
	dlCorePart: 'پرکاربردترین واژه‌ها',
	dlFullPart: 'کل فرهنگ',
	dlError: (msg) => `بارگیری متوقف شد (${msg}).`,
	dlGetFull: (size) => `بارگیری همهٔ واژه‌ها (${size} مگابایت)`,
	dlGetCore: (size) => `بارگیری واژه‌های پرکاربرد (${size} مگابایت)`,
	dlUpdate: 'به‌روزرسانی',
	dlRemove: 'حذف از این دستگاه',
	dlRemoved: (lang) => `${lang} از این دستگاه حذف شد.`,
	dlNotRemoved: (lang) => `${lang} از این دستگاه حذف نشد. دوباره امتحان کنید.`,
	dlOnData: 'فرهنگ‌های کامل را با دادهٔ همراه هم بارگیری کن',
	dlOnDataHelp: 'به‌طور پیش‌فرض خاموش است، پس فرهنگ‌های کامل فقط با Wi-Fi بارگیری می‌شوند، وقتی دستگاه نوع اتصال را بگوید.',
	dlUsage: (used) => `این سایت ${used} مگابایت از این دستگاه را به کار می‌برد.`,
	dlNoStorage: 'این مرورگر نمی‌تواند فرهنگ‌ها را روی دستگاه نگه دارد، پس واژه‌ها هنگام نیاز بارگذاری می‌شوند.',
	mb: mbIn('fa')
};

export const DATA_TEXT: Record<Locale, DataText> = { ar, en, it, fa };
