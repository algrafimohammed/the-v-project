import type { Locale } from './i18n';
import { NAME_AR } from './name';

/** Interface text for the preview of the contributions page. The page saves and sends nothing yet. */
export type ContributeKind = 'meaning' | 'etymology' | 'form' | 'example';
export type FormName = 'plural' | 'feminine' | 'dual' | 'past' | 'present' | 'participle' | 'masdar' | 'spelling' | 'other';

export interface Contribute {
	title: string;
	link: string;
	linkText: string;
	preview: string;
	intro: string;
	kindLabel: string;
	kinds: Record<ContributeKind, { name: string; about: string }>;
	lang: string;
	word: string;
	// Meaning
	meaning: string;
	meaningHelp: string;
	grammar: string;
	use: string;
	useHelp: string;
	field: string;
	noField: string;
	same: string;
	sameHelp: string;
	// Etymology
	steps: string;
	stepsHelp: string;
	stepForm: string;
	stepLang: string;
	stepHow: string;
	stepUnsure: string;
	stepAdd: string;
	stepRemove: string;
	stepNo: string;
	oldest: string;
	// Word form
	form: string;
	formKind: string;
	forms: Record<FormName, string>;
	ipa: string;
	ipaHelp: string;
	// Example
	ofMeaning: string;
	sentence: string;
	translation: string;
	translationLang: string;
	// Source
	source: string;
	sourceHelp: string;
	sources: { book: string; web: string; own: string };
	sourceTitle: string;
	sourceLink: string;
	note: string;
	// Preview and after
	look: string;
	lookEmpty: string;
	submit: string;
	submitted: string;
	after: string;
	afterSteps: string[];
	mine: string;
	mineNote: string;
	sample: { what: string; state: string }[];
	back: string;
}

const en: Contribute = {
	title: 'Contribute',
	link: 'Contribute',
	linkText: 'Add meanings, etymologies, word forms and example sentences. A preview of the page for now.',
	preview: 'This is a preview of the page. Nothing you write here is saved or sent.',
	intro: 'Help fill the gaps: pick what you want to add, and say where you know it from.',
	kindLabel: 'What do you want to add?',
	kinds: {
		meaning: { name: 'A meaning', about: 'A sense of a word that is missing here.' },
		etymology: { name: 'An etymology', about: 'The steps a word came through.' },
		form: { name: 'A word form', about: 'A plural, a feminine, another spelling.' },
		example: { name: 'An example sentence', about: 'The word in use, with a translation.' }
	},
	lang: 'Language',
	word: 'Word',
	meaning: 'Meaning, in a few words',
	meaningHelp: 'Write it in any of the four languages.',
	grammar: 'Grammar',
	use: 'How it is used',
	useHelp: 'Pick at least one.',
	field: 'Field (optional)',
	noField: 'No special field',
	same: 'The same meaning in other languages (optional)',
	sameHelp: 'Words that carry exactly this meaning.',
	steps: 'Steps, from the word back to its oldest form',
	stepsHelp: 'Each step is the form the one above it came from.',
	stepForm: 'Form',
	stepLang: 'Its language',
	stepHow: 'How it passed on',
	stepUnsure: 'Not certain',
	stepAdd: 'Add an older step',
	stepRemove: 'Remove step {n}',
	stepNo: 'Step {n}',
	oldest: 'oldest',
	form: 'The form',
	formKind: 'What kind of form',
	forms: { plural: 'plural', feminine: 'feminine', dual: 'dual', past: 'past', present: 'present', participle: 'participle', masdar: 'verbal noun', spelling: 'another spelling', other: 'something else' },
	ipa: 'Pronunciation in IPA (optional)',
	ipaHelp: 'For example /kiˈtaːb/.',
	ofMeaning: 'Which meaning it shows',
	sentence: 'Sentence',
	translation: 'Translation (optional)',
	translationLang: 'Language of the translation',
	source: 'Where do you know it from?',
	sourceHelp: 'Etymologies are only added with a book or a page that says so.',
	sources: { book: 'A book', web: 'A web page', own: 'I know it myself' },
	sourceTitle: 'Title and page',
	sourceLink: 'Address of the page',
	note: 'Note to the reviewer (optional)',
	look: 'How it will look',
	lookEmpty: 'Fill in the form to see it here.',
	submit: 'Send for review',
	submitted: 'This is only a preview: nothing was sent.',
	after: 'What happens after you send',
	afterSteps: ['It is checked for spam and for being in the dictionary already.', 'Other users and two AI models review it.', 'Once enough of them agree it shows to everyone, tagged “User input”.'],
	mine: 'Your contributions',
	mineNote: 'Examples, to show how the list will look.',
	sample: [
		{ what: 'سماء · “ceiling”', state: 'In review' },
		{ what: 'testa · etymology, 3 steps', state: 'Accepted' },
		{ what: 'eye · “hole in a needle”', state: 'Already in the dictionary' }
	],
	back: 'Back to About'
};

const ar: Contribute = {
	title: 'ساهم',
	link: 'ساهم',
	linkText: 'أضف معاني وأصول كلمات وصيغًا وجملًا. الصفحة معاينة فقط الآن.',
	preview: 'هذه معاينة للصفحة. لا يُحفظ ولا يُرسل شيء مما تكتبه هنا.',
	intro: 'ساعد في سد النقص: اختر ما تريد إضافته واذكر من أين عرفته.',
	kindLabel: 'ماذا تريد أن تضيف؟',
	kinds: {
		meaning: { name: 'معنى', about: 'معنى لكلمة غير موجود هنا.' },
		etymology: { name: 'أصل كلمة', about: 'الخطوات التي مرت بها الكلمة.' },
		form: { name: 'صيغة كلمة', about: 'جمع أو مؤنث أو رسم آخر.' },
		example: { name: 'جملة', about: 'الكلمة في جملة مع ترجمتها.' }
	},
	lang: 'اللغة',
	word: 'الكلمة',
	meaning: 'المعنى في كلمات قليلة',
	meaningHelp: 'اكتبه بأي من اللغات الأربع.',
	grammar: 'القسم النحوي',
	use: 'كيف يُستعمل',
	useHelp: 'اختر واحدًا على الأقل.',
	field: 'المجال (اختياري)',
	noField: 'بلا مجال خاص',
	same: 'المعنى نفسه في لغات أخرى (اختياري)',
	sameHelp: 'كلمات تحمل هذا المعنى بعينه.',
	steps: 'الخطوات، من الكلمة رجوعًا إلى أقدم صيغة',
	stepsHelp: 'كل خطوة هي الصيغة التي جاءت منها التي فوقها.',
	stepForm: 'الصيغة',
	stepLang: 'لغتها',
	stepHow: 'كيف انتقلت',
	stepUnsure: 'غير مؤكدة',
	stepAdd: 'أضف خطوة أقدم',
	stepRemove: 'احذف الخطوة {n}',
	stepNo: 'الخطوة {n}',
	oldest: 'الأقدم',
	form: 'الصيغة',
	formKind: 'نوع الصيغة',
	forms: { plural: 'جمع', feminine: 'مؤنث', dual: 'مثنى', past: 'ماضٍ', present: 'مضارع', participle: 'اسم فاعل أو مفعول', masdar: 'مصدر', spelling: 'رسم آخر', other: 'شيء آخر' },
	ipa: 'النطق بالأبجدية الصوتية الدولية (اختياري)',
	ipaHelp: 'مثل /kiˈtaːb/.',
	ofMeaning: 'المعنى الذي تبيّنه',
	sentence: 'الجملة',
	translation: 'الترجمة (اختيارية)',
	translationLang: 'لغة الترجمة',
	source: 'من أين عرفته؟',
	sourceHelp: 'لا تُضاف أصول الكلمات إلا بكتاب أو صفحة تذكرها.',
	sources: { book: 'كتاب', web: 'صفحة على الويب', own: 'أعرفه بنفسي' },
	sourceTitle: 'العنوان والصفحة',
	sourceLink: 'رابط الصفحة',
	note: 'ملاحظة للمراجع (اختيارية)',
	look: 'كيف ستظهر',
	lookEmpty: 'املأ النموذج لتراها هنا.',
	submit: 'أرسل للمراجعة',
	submitted: 'هذه معاينة فقط: لم يُرسل شيء.',
	after: 'ماذا يحدث بعد الإرسال',
	afterSteps: ['تُفحص المساهمة من الإزعاج ومن وجودها في المعجم من قبل.', 'يراجعها مستخدمون آخرون ونموذجان من الذكاء الاصطناعي.', 'حين يتفق عدد كافٍ منهم تظهر للجميع بوسم «إدخال مستخدم».'],
	mine: 'مساهماتك',
	mineNote: 'أمثلة تبيّن كيف ستبدو القائمة.',
	sample: [
		{ what: 'سماء · «سقف»', state: 'قيد المراجعة' },
		{ what: 'testa · أصل كلمة، ٣ خطوات', state: 'قُبلت' },
		{ what: 'eye · «ثقب الإبرة»', state: 'موجودة في المعجم' }
	],
	back: `العودة إلى «عن ${NAME_AR}»`
};

const it: Contribute = {
	title: 'Contribuisci',
	link: 'Contribuisci',
	linkText: 'Aggiungi significati, etimologie, forme e frasi di esempio. Per ora è un’anteprima della pagina.',
	preview: 'Questa è un’anteprima della pagina. Nulla di ciò che scrivi qui viene salvato o inviato.',
	intro: 'Aiuta a colmare le lacune: scegli che cosa aggiungere e di’ da dove lo sai.',
	kindLabel: 'Che cosa vuoi aggiungere?',
	kinds: {
		meaning: { name: 'Un significato', about: 'Un senso di una parola che qui manca.' },
		etymology: { name: 'Un’etimologia', about: 'I passi da cui è venuta una parola.' },
		form: { name: 'Una forma', about: 'Un plurale, un femminile, un’altra grafia.' },
		example: { name: 'Una frase di esempio', about: 'La parola in uso, con una traduzione.' }
	},
	lang: 'Lingua',
	word: 'Parola',
	meaning: 'Significato, in poche parole',
	meaningHelp: 'Scrivilo in una delle quattro lingue.',
	grammar: 'Grammatica',
	use: 'Come si usa',
	useHelp: 'Scegline almeno uno.',
	field: 'Ambito (facoltativo)',
	noField: 'Nessun ambito particolare',
	same: 'Lo stesso significato in altre lingue (facoltativo)',
	sameHelp: 'Parole che hanno proprio questo significato.',
	steps: 'Passi, dalla parola indietro fino alla forma più antica',
	stepsHelp: 'Ogni passo è la forma da cui viene quella sopra.',
	stepForm: 'Forma',
	stepLang: 'La sua lingua',
	stepHow: 'Come è passata',
	stepUnsure: 'Non certo',
	stepAdd: 'Aggiungi un passo più antico',
	stepRemove: 'Rimuovi il passo {n}',
	stepNo: 'Passo {n}',
	oldest: 'più antica',
	form: 'La forma',
	formKind: 'Che tipo di forma',
	forms: { plural: 'plurale', feminine: 'femminile', dual: 'duale', past: 'passato', present: 'presente', participle: 'participio', masdar: 'nome verbale', spelling: 'un’altra grafia', other: 'altro' },
	ipa: 'Pronuncia in IPA (facoltativa)',
	ipaHelp: 'Per esempio /kiˈtaːb/.',
	ofMeaning: 'Quale significato mostra',
	sentence: 'Frase',
	translation: 'Traduzione (facoltativa)',
	translationLang: 'Lingua della traduzione',
	source: 'Da dove lo sai?',
	sourceHelp: 'Le etimologie si aggiungono solo con un libro o una pagina che le riporta.',
	sources: { book: 'Un libro', web: 'Una pagina web', own: 'Lo so io' },
	sourceTitle: 'Titolo e pagina',
	sourceLink: 'Indirizzo della pagina',
	note: 'Nota per chi controlla (facoltativa)',
	look: 'Come apparirà',
	lookEmpty: 'Compila il modulo per vederlo qui.',
	submit: 'Invia per la revisione',
	submitted: 'È solo un’anteprima: non è stato inviato nulla.',
	after: 'Che cosa succede dopo l’invio',
	afterSteps: ['Si controlla che non sia spam e che non sia già nel dizionario.', 'Altri utenti e due modelli di IA lo rivedono.', 'Quando abbastanza di loro concordano appare a tutti, con l’etichetta «inserito da un utente».'],
	mine: 'I tuoi contributi',
	mineNote: 'Esempi, per mostrare come sarà l’elenco.',
	sample: [
		{ what: 'سماء · «soffitto»', state: 'In revisione' },
		{ what: 'testa · etimologia, 3 passi', state: 'Accettato' },
		{ what: 'eye · «cruna dell’ago»', state: 'Già nel dizionario' }
	],
	back: 'Torna a Informazioni'
};

const fa: Contribute = {
	title: 'مشارکت',
	link: 'مشارکت',
	linkText: 'معنا، ریشه‌شناسی، صورت واژه و جملهٔ نمونه بیفزایید. فعلاً تنها پیش‌نمایش صفحه است.',
	preview: 'این پیش‌نمایش صفحه است. هیچ‌چیز از آنچه اینجا بنویسید ذخیره یا فرستاده نمی‌شود.',
	intro: 'به پر کردن کمبودها کمک کنید: آنچه می‌خواهید بیفزایید برگزینید و بگویید از کجا می‌دانیدش.',
	kindLabel: 'چه می‌خواهید بیفزایید؟',
	kinds: {
		meaning: { name: 'معنا', about: 'معنایی از یک واژه که اینجا نیست.' },
		etymology: { name: 'ریشه‌شناسی', about: 'گام‌هایی که واژه از آن‌ها گذشته است.' },
		form: { name: 'صورت واژه', about: 'جمع، مؤنث یا املای دیگر.' },
		example: { name: 'جملهٔ نمونه', about: 'واژه در کاربرد، همراه ترجمه.' }
	},
	lang: 'زبان',
	word: 'واژه',
	meaning: 'معنا در چند کلمه',
	meaningHelp: 'به هر یک از چهار زبان بنویسید.',
	grammar: 'نقش دستوری',
	use: 'چگونه به کار می‌رود',
	useHelp: 'دست‌کم یکی را برگزینید.',
	field: 'حوزه (اختیاری)',
	noField: 'بدون حوزهٔ ویژه',
	same: 'همین معنا در زبان‌های دیگر (اختیاری)',
	sameHelp: 'واژه‌هایی که درست همین معنا را دارند.',
	steps: 'گام‌ها، از واژه تا کهن‌ترین صورت',
	stepsHelp: 'هر گام صورتی است که گام بالایی از آن آمده است.',
	stepForm: 'صورت',
	stepLang: 'زبانش',
	stepHow: 'چگونه رسیده است',
	stepUnsure: 'نامطمئن',
	stepAdd: 'افزودن گام کهن‌تر',
	stepRemove: 'حذف گام {n}',
	stepNo: 'گام {n}',
	oldest: 'کهن‌ترین',
	form: 'صورت',
	formKind: 'نوع صورت',
	forms: { plural: 'جمع', feminine: 'مؤنث', dual: 'مثنی', past: 'گذشته', present: 'حال', participle: 'صفت فاعلی یا مفعولی', masdar: 'مصدر', spelling: 'املای دیگر', other: 'چیز دیگر' },
	ipa: 'آوانگاری IPA (اختیاری)',
	ipaHelp: 'برای نمونه /ketɒːb/.',
	ofMeaning: 'کدام معنا را نشان می‌دهد',
	sentence: 'جمله',
	translation: 'ترجمه (اختیاری)',
	translationLang: 'زبان ترجمه',
	source: 'از کجا می‌دانیدش؟',
	sourceHelp: 'ریشه‌شناسی تنها با کتاب یا صفحه‌ای که آن را گفته باشد افزوده می‌شود.',
	sources: { book: 'کتاب', web: 'صفحهٔ وب', own: 'خودم می‌دانم' },
	sourceTitle: 'عنوان و صفحه',
	sourceLink: 'نشانی صفحه',
	note: 'یادداشت برای بازبین (اختیاری)',
	look: 'چگونه دیده خواهد شد',
	lookEmpty: 'فرم را پر کنید تا اینجا ببینید.',
	submit: 'فرستادن برای بازبینی',
	submitted: 'این تنها پیش‌نمایش است: چیزی فرستاده نشد.',
	after: 'پس از فرستادن چه می‌شود',
	afterSteps: ['بررسی می‌شود که هرزنامه نباشد و از پیش در فرهنگ نباشد.', 'کاربران دیگر و دو مدل هوش مصنوعی آن را بازبینی می‌کنند.', 'وقتی شمار کافی هم‌نظر باشند، با برچسب «ورودی کاربر» برای همه دیده می‌شود.'],
	mine: 'مشارکت‌های شما',
	mineNote: 'نمونه‌هایی تا ببینید فهرست چگونه خواهد بود.',
	sample: [
		{ what: 'سماء · «سقف»', state: 'در حال بازبینی' },
		{ what: 'testa · ریشه‌شناسی، ۳ گام', state: 'پذیرفته شد' },
		{ what: 'eye · «سوراخ سوزن»', state: 'از پیش در فرهنگ هست' }
	],
	back: 'بازگشت به درباره'
};

export const CONTRIBUTE: Record<Locale, Contribute> = { ar, en, it, fa };
