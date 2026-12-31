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
	allOrders: string;
	allOrdersHelp: string;
}

export const SENTENCE_TEXT: Record<Locale, SentenceText> = {
	en: {
		addKindSentence: 'Sentence',
		sentPick: 'Pick a sentence',
		sentPickNote: 'Ready sentences for now. Typing your own comes later.',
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
		allOrders: 'Every valid word order',
		allOrdersHelp: 'In a sentence, shows every valid word order of a translation, not only the ones people commonly use.'
	},
	ar: {
		addKindSentence: 'جملة',
		sentPick: 'اختر جملة',
		sentPickNote: 'جمل جاهزة الآن، وكتابة جملتك تأتي لاحقًا.',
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
		allOrders: 'كل ترتيب صحيح للكلمات',
		allOrdersHelp: 'يعرض في الجملة كل ترتيب صحيح لكلمات الترجمة، لا الشائع منها فقط.'
	},
	it: {
		addKindSentence: 'Frase',
		sentPick: 'Scegli una frase',
		sentPickNote: 'Per ora frasi già pronte. Scrivere la tua arriverà più avanti.',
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
		allOrders: 'Ogni ordine valido delle parole',
		allOrdersHelp: 'In una frase mostra ogni ordine valido delle parole di una traduzione, non solo quelli che si usano di solito.'
	},
	fa: {
		addKindSentence: 'جمله',
		sentPick: 'یک جمله انتخاب کنید',
		sentPickNote: 'فعلاً جمله‌های آماده. نوشتن جملهٔ خودتان بعداً می‌آید.',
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
		allOrders: 'همهٔ ترتیب‌های درست واژه‌ها',
		allOrdersHelp: 'در جمله، همهٔ ترتیب‌های درست واژه‌های یک ترجمه را نشان می‌دهد، نه فقط آن‌هایی را که رایج‌اند.'
	}
};
