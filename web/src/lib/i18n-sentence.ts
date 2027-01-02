import type { Locale } from './i18n';

/** Words of the sentences on the study board. */
export interface SentenceText {
	addKindSentence: string;
	sentPick: string;
	sentPickNote: string;
	sentChange: string;
	sentChangeShort: string;
	sentHint: string;
	sentWay: string;
	sentPrev: string;
	sentNext: string;
	sentFirst: string;
	sentMove: string;
	sentMoved: string;
	sentRare: string;
	sentRareHelp: string;
	sentOrder: string;
	sentWhere: string;
	sentUses: string;
	sentGrammar: string;
	sentOnly: string;
	sentNotIn: string;
	sentNoSource: string;
	sentNoOrder: string;
	sentNoUse: string;
	sentSource: string;
	sentNotes: string;
	sentShort: string;
	sentAi: string;
	sentTatoeba: string;
	sentEdited: string;
	sentSame: string;
	sentLoading: string;
	sentFailed: string;
	sentType: string;
	sentTypeIn: string;
	sentGo: string;
	sentStop: string;
	sentAgain: string;
	sentFirstTime: string;
	sentOnDevice: string;
	sentTypeOff: string;
	sentYours: string;
	sentGetting: string;
	sentDoing: string;
	sentOrdering: string;
	sentDone: string;
	sentBroke: string;
	sentUnfinished: string;
	sentByDevice: string;
	sentGuess: string;
	sentOneOrder: string;
	sentHidden: string;
	allOrders: string;
	allOrdersHelp: string;
}

export const SENTENCE_TEXT: Record<Locale, SentenceText> = {
	en: {
		addKindSentence: 'Sentence',
		sentPick: 'Pick a sentence',
		sentPickNote: 'Or pick a ready one:',
		sentChange: 'Change the sentence',
		sentChangeShort: 'Change',
		sentHint: 'Point at a translation, or tap it, to see where each part went.',
		sentWay: 'Translation {a} of {n}',
		sentPrev: 'Previous translation',
		sentNext: 'Next translation',
		sentFirst: 'Put first: {a}',
		sentMove: 'Move: {a}. Drag it, or use the up and down arrow keys.',
		sentMoved: '“{a}” is now number {n}.',
		sentRare: 'unusual',
		sentRareHelp: 'Correct, but people seldom say it this way.',
		sentOrder: 'This word order',
		sentWhere: 'Where it is used',
		sentUses: 'What it is used for',
		sentGrammar: 'How the grammar differs',
		sentOnly: 'Only in {a}',
		sentNotIn: 'Not said in {a}',
		sentNoSource: 'No free source explains this yet.',
		sentNoOrder: 'No free source describes this order yet.',
		sentNoUse: 'No free source says when people use it yet.',
		sentSource: 'Source',
		sentNotes: 'Explanation: {a}',
		sentShort: 'Shortened from the sources by an AI model, not checked by a person yet.',
		sentAi: 'Written by an AI model, not checked yet',
		sentTatoeba: 'From Tatoeba',
		sentEdited: 'spelling corrected',
		sentSame: '{a}: {b}',
		sentLoading: 'Loading the sentences…',
		sentFailed: 'The sentences could not be loaded.',
		sentType: 'Write a sentence',
		sentTypeIn: 'Language of the sentence',
		sentGo: 'Translate',
		sentStop: 'Stop',
		sentAgain: 'Try again',
		sentFirstTime: 'The first time, it downloads {n} MB to this device: Firefox’s translator and the files that link the words. After that it works without a connection, and what you write is never sent.',
		sentOnDevice: 'Translated on this device by Firefox’s translator. What you write is never sent.',
		sentTypeOff: 'The translator can’t be reached now, so only the ready sentences work.',
		sentYours: 'Your sentence',
		sentGetting: 'Downloading: {a} of {n} MB',
		sentDoing: 'Translating into {a}…',
		sentOrdering: 'Working out the word orders…',
		sentDone: 'The translations are ready.',
		sentBroke: 'It could not be translated. The first time, it needs a connection to download the translator.',
		sentUnfinished: 'Some translations are missing.',
		sentByDevice: 'Translated by Firefox’s translator, not checked',
		sentGuess: 'The app itself linked the words and worked out the word orders, and it can be wrong.',
		sentOneOrder: 'The app found no other order it is sure of for this sentence.',
		sentHidden: 'Less common orders not shown: {n}. To see them, switch on “{a}” in the settings.',
		allOrders: 'Every valid word order',
		allOrdersHelp: 'In a sentence, shows every valid word order of a translation, not only the ones people commonly use.'
	},
	ar: {
		addKindSentence: 'جملة',
		sentPick: 'اختر جملة',
		sentPickNote: 'أو اختر جملة جاهزة:',
		sentChange: 'غيّرها إلى جملة أخرى',
		sentChangeShort: 'غيّرها',
		sentHint: 'أشر إلى ترجمة أو اضغطها لترى أين ذهب كل جزء.',
		sentWay: 'الترجمة {a} من {n}',
		sentPrev: 'الترجمة السابقة',
		sentNext: 'الترجمة التالية',
		sentFirst: 'اجعله الأول: {a}',
		sentMove: 'انقل: {a}. اسحبه، أو استعمل سهمي الأعلى والأسفل.',
		sentMoved: 'صار «{a}» رقم {n}.',
		sentRare: 'غير شائع',
		sentRareHelp: 'صحيح، لكن قلّما يقوله الناس هكذا.',
		sentOrder: 'هذا الترتيب',
		sentWhere: 'أين يُستعمل',
		sentUses: 'فيمَ يُستعمل',
		sentGrammar: 'كيف تختلف القواعد',
		sentOnly: 'في {a} فقط',
		sentNotIn: 'لا يُقال في {a}',
		sentNoSource: 'لا يشرح هذا أي مصدر مفتوح بعد.',
		sentNoOrder: 'لا يصف هذا الترتيب أي مصدر مفتوح بعد.',
		sentNoUse: 'لا يذكر أي مصدر مفتوح بعد متى يُستعمل.',
		sentSource: 'المصدر',
		sentNotes: 'الشرح: {a}',
		sentShort: 'اختصره نموذج ذكاء اصطناعي من المصادر، ولم يراجعه إنسان بعد.',
		sentAi: 'كتبه نموذج ذكاء اصطناعي ولم يُراجَع بعد',
		sentTatoeba: 'من Tatoeba',
		sentEdited: 'صُحّح الإملاء',
		sentSame: '{a}: {b}',
		sentLoading: 'يجري تحميل الجمل…',
		sentFailed: 'تعذّر تحميل الجمل.',
		sentType: 'اكتب جملة',
		sentTypeIn: 'لغة الجملة',
		sentGo: 'ترجم',
		sentStop: 'أوقف',
		sentAgain: 'أعد المحاولة',
		sentFirstTime: 'في المرة الأولى يُنزّل {n} م.ب على هذا الجهاز: مترجم Firefox والملفات التي تربط الكلمات. بعد ذلك يعمل دون اتصال، ولا يُرسَل ما تكتبه أبدًا.',
		sentOnDevice: 'يُترجَم على هذا الجهاز بمترجم Firefox، ولا يُرسَل ما تكتبه أبدًا.',
		sentTypeOff: 'تعذّر الوصول إلى المترجم الآن، فلا تعمل إلا الجمل الجاهزة.',
		sentYours: 'جملتك',
		sentGetting: 'يجري التنزيل: {a} من {n} م.ب',
		sentDoing: 'تجري الترجمة إلى {a}…',
		sentOrdering: 'يجري استخراج ترتيبات الكلمات…',
		sentDone: 'الترجمات جاهزة.',
		sentBroke: 'تعذّرت الترجمة. في المرة الأولى يحتاج إلى اتصال لتنزيل المترجم.',
		sentUnfinished: 'بعض الترجمات ناقصة.',
		sentByDevice: 'ترجمه مترجم Firefox ولم يُراجَع',
		sentGuess: 'ربط التطبيق نفسه الكلمات واستخرج ترتيباتها، وقد يخطئ.',
		sentOneOrder: 'لم يجد التطبيق لهذه الجملة ترتيبًا آخر يثق به.',
		sentHidden: 'ترتيبات أقل شيوعًا غير معروضة: {n}. لرؤيتها شغّل «{a}» في الإعدادات.',
		allOrders: 'كل ترتيب صحيح للكلمات',
		allOrdersHelp: 'يعرض في الجملة كل ترتيب صحيح لكلمات الترجمة، لا الشائع منها فقط.'
	},
	it: {
		addKindSentence: 'Frase',
		sentPick: 'Scegli una frase',
		sentPickNote: 'Oppure scegline una pronta:',
		sentChange: 'Cambia frase',
		sentChangeShort: 'Cambia',
		sentHint: 'Punta una traduzione, o toccala, per vedere dove è andata ogni parte.',
		sentWay: 'Traduzione {a} di {n}',
		sentPrev: 'Traduzione precedente',
		sentNext: 'Traduzione successiva',
		sentFirst: 'Metti per primo: {a}',
		sentMove: 'Sposta: {a}. Trascina, o usa le frecce su e giù.',
		sentMoved: '«{a}» è ora il numero {n}.',
		sentRare: 'insolito',
		sentRareHelp: 'Corretto, ma si dice di rado così.',
		sentOrder: 'Questo ordine delle parole',
		sentWhere: 'Dove si usa',
		sentUses: 'A che cosa serve',
		sentGrammar: 'Come cambia la grammatica',
		sentOnly: 'Solo in {a}',
		sentNotIn: 'Non si dice in {a}',
		sentNoSource: 'Nessuna fonte aperta lo spiega ancora.',
		sentNoOrder: 'Nessuna fonte aperta descrive ancora questo ordine.',
		sentNoUse: 'Nessuna fonte aperta dice ancora quando si usa.',
		sentSource: 'Fonte',
		sentNotes: 'Spiegazione: {a}',
		sentShort: 'Riassunto dalle fonti da un modello di IA, non ancora controllato da una persona.',
		sentAi: 'Scritto da un modello di IA, non ancora controllato',
		sentTatoeba: 'Da Tatoeba',
		sentEdited: 'ortografia corretta',
		sentSame: '{a}: {b}',
		sentLoading: 'Caricamento delle frasi…',
		sentFailed: 'Impossibile caricare le frasi.',
		sentType: 'Scrivi una frase',
		sentTypeIn: 'Lingua della frase',
		sentGo: 'Traduci',
		sentStop: 'Ferma',
		sentAgain: 'Riprova',
		sentFirstTime: 'La prima volta scarica {n} MB su questo dispositivo: il traduttore di Firefox e i file che collegano le parole. Poi funziona senza connessione, e ciò che scrivi non viene mai inviato.',
		sentOnDevice: 'Tradotta su questo dispositivo dal traduttore di Firefox. Ciò che scrivi non viene mai inviato.',
		sentTypeOff: 'Il traduttore non è raggiungibile ora: funzionano solo le frasi pronte.',
		sentYours: 'La tua frase',
		sentGetting: 'Scaricamento: {a} di {n} MB',
		sentDoing: 'Traduzione in {a}…',
		sentOrdering: 'Ricerca degli ordini delle parole…',
		sentDone: 'Le traduzioni sono pronte.',
		sentBroke: 'Non è stato possibile tradurla. La prima volta serve una connessione per scaricare il traduttore.',
		sentUnfinished: 'Mancano alcune traduzioni.',
		sentByDevice: 'Tradotta dal traduttore di Firefox, non controllata',
		sentGuess: 'È l’app stessa a collegare le parole e a trovarne gli ordini, e può sbagliare.',
		sentOneOrder: 'L’app non ha trovato per questa frase un altro ordine di cui sia sicura.',
		sentHidden: 'Ordini meno comuni nascosti: {n}. Per vederli, attiva «{a}» nelle impostazioni.',
		allOrders: 'Ogni ordine valido delle parole',
		allOrdersHelp: 'In una frase mostra ogni ordine valido delle parole di una traduzione, non solo quelli che si usano di solito.'
	},
	fa: {
		addKindSentence: 'جمله',
		sentPick: 'یک جمله انتخاب کنید',
		sentPickNote: 'یا یکی از جمله‌های آماده را انتخاب کنید:',
		sentChange: 'تغییر جمله',
		sentChangeShort: 'تغییر',
		sentHint: 'روی یک ترجمه بروید یا آن را لمس کنید تا ببینید هر بخش کجا رفته است.',
		sentWay: 'ترجمهٔ {a} از {n}',
		sentPrev: 'ترجمهٔ پیشین',
		sentNext: 'ترجمهٔ بعدی',
		sentFirst: 'اول بگذار: {a}',
		sentMove: 'جابه‌جا کردن: {a}. بکشید، یا از کلیدهای بالا و پایین استفاده کنید.',
		sentMoved: '«{a}» اکنون شمارهٔ {n} است.',
		sentRare: 'نامعمول',
		sentRareHelp: 'درست است، اما کمتر این‌گونه گفته می‌شود.',
		sentOrder: 'این ترتیب واژه‌ها',
		sentWhere: 'کجا به کار می‌رود',
		sentUses: 'برای چه به کار می‌رود',
		sentGrammar: 'دستور زبان چه فرقی دارد',
		sentOnly: 'فقط در {a}',
		sentNotIn: 'در {a} گفته نمی‌شود',
		sentNoSource: 'هنوز هیچ منبع آزادی این را توضیح نمی‌دهد.',
		sentNoOrder: 'هنوز هیچ منبع آزادی این ترتیب را توصیف نمی‌کند.',
		sentNoUse: 'هنوز هیچ منبع آزادی نمی‌گوید کی به کار می‌رود.',
		sentSource: 'منبع',
		sentNotes: 'توضیح: {a}',
		sentShort: 'یک مدل هوش مصنوعی آن را از منابع خلاصه کرده و هنوز کسی بررسی نکرده است.',
		sentAi: 'نوشتهٔ یک مدل هوش مصنوعی، هنوز بررسی نشده',
		sentTatoeba: 'از Tatoeba',
		sentEdited: 'املا اصلاح شده',
		sentSame: '{a}: {b}',
		sentLoading: 'جمله‌ها بار می‌شوند…',
		sentFailed: 'جمله‌ها بار نشدند.',
		sentType: 'یک جمله بنویسید',
		sentTypeIn: 'زبان جمله',
		sentGo: 'ترجمه کن',
		sentStop: 'توقف',
		sentAgain: 'دوباره تلاش کنید',
		sentFirstTime: 'بار نخست {n} مگابایت روی این دستگاه بار می‌شود: مترجم Firefox و پرونده‌هایی که واژه‌ها را به هم پیوند می‌دهند. پس از آن بدون اتصال کار می‌کند و نوشتهٔ شما هرگز فرستاده نمی‌شود.',
		sentOnDevice: 'با مترجم Firefox روی همین دستگاه ترجمه می‌شود. نوشتهٔ شما هرگز فرستاده نمی‌شود.',
		sentTypeOff: 'اکنون به مترجم دسترسی نیست، پس فقط جمله‌های آماده کار می‌کنند.',
		sentYours: 'جملهٔ شما',
		sentGetting: 'در حال بارگیری: {a} از {n} مگابایت',
		sentDoing: 'در حال ترجمه به {a}…',
		sentOrdering: 'در حال یافتن ترتیب‌های واژه‌ها…',
		sentDone: 'ترجمه‌ها آماده‌اند.',
		sentBroke: 'ترجمه نشد. بار نخست برای بارگیری مترجم به اتصال نیاز دارد.',
		sentUnfinished: 'برخی ترجمه‌ها نیستند.',
		sentByDevice: 'ترجمهٔ مترجم Firefox، بررسی نشده',
		sentGuess: 'خود برنامه واژه‌ها را پیوند داده و ترتیب‌ها را یافته است و ممکن است اشتباه کند.',
		sentOneOrder: 'برنامه برای این جمله ترتیب دیگری که از آن مطمئن باشد نیافت.',
		sentHidden: 'ترتیب‌های کم‌کاربردترِ پنهان: {n}. برای دیدنشان «{a}» را در تنظیمات روشن کنید.',
		allOrders: 'همهٔ ترتیب‌های درست واژه‌ها',
		allOrdersHelp: 'در جمله، همهٔ ترتیب‌های درست واژه‌های یک ترجمه را نشان می‌دهد، نه فقط آن‌هایی را که رایج‌اند.'
	}
};
