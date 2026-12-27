import type { Lang, Locale } from './i18n';

/** Interface text added with the canvas rework: settings, languages page, cards and the new compare canvas. */
export interface Extra {
	settings: string;
	darkMode: string;
	siteLanguage: string;
	keepCanvas: string;
	keepCanvasOn: string;
	keepCanvasOff: string;
	navLanguages: string;
	languagesTitle: string;
	languagesIntro: string;
	languagesNone: string;
	languagesSaved: (n: number) => string;
	clearSaved: string;
	savedMark: string;
	otherLangs: string;
	wordsListLink: string;
	wordsListText: string;
	licenseSmall: string;
	suggestTitle: string;
	suggestIntro: string;
	suggestLang: string;
	suggestWord: string;
	suggestMeaning: string;
	suggestNote: string;
	suggestSubmit: string;
	suggestQueued: (n: number) => string;
	suggestRemove: string;
	suggestDone: string;
	suggestNeedWord: string;
	suggestNotKept: string;
	addPlus: string;
	addWordShort: string;
	compareHint: string;
	compareHintTry: string;
	dismissHint: string;
	moveWord: string;
	resizeWord: string;
	maxThree: string;
	noOverlap: string;
	noCover: string;
	addMeaningPlus: string;
	mergedWith: string;
	separated: string;
	onCanvas: (n: number) => string;
	onlyInWord: string;
	sharedBy: string;
	recenter: string;
	zoomLabel: string;
	planeHelp2: string;
	filterBy: string;
	wordsForThisMeaning: string;
	dictionaryCredit: string;
	addToCanvas: string;
	openMeaning: string;
	root: string;
	origin: string;
	ipa: string;
	dialect: string;
	otherForms: string;
	formOf: string;
	howMeaning: string;
	listenForvo: string;
	noFacts: string;
	addedToCompare: string;
	targetLang: string;
	pocketEmpty: string;
	pocketLine: (meanings: number, words: number) => string;
	acrossHelp2: string;
	sameLangNote: string;
	newTab: string;
}

const enCount = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const arWords = (n: number) => (n === 1 ? 'كلمة واحدة' : n === 2 ? 'كلمتان' : n <= 10 ? `${n} كلمات` : `${n} كلمة`);
const arMeanings = (n: number) => (n === 1 ? 'معنى واحد' : n === 2 ? 'معنيان' : n <= 10 ? `${n} معانٍ` : `${n} معنى`);
const arLangs = (n: number) => (n === 1 ? 'لغة واحدة' : n === 2 ? 'لغتان' : `${n} لغات`);

const en: Extra = {
	settings: 'Settings',
	darkMode: 'Dark mode',
	siteLanguage: 'Site language',
	keepCanvas: 'Use one canvas on every screen',
	keepCanvasOn: 'On: the same canvas on all three screens',
	keepCanvasOff: 'Off: each screen keeps its own canvas',
	navLanguages: 'Languages',
	languagesTitle: 'Your languages',
	languagesIntro:
		'Save the languages you use. They come first in every list, Words for a meaning shows only them, and the site language menu lists only them. With none saved, everything shows.',
	languagesNone: 'None saved, so every language shows.',
	languagesSaved: (n) => `${enCount(n, 'language', 'languages')} saved.`,
	clearSaved: 'Clear all',
	savedMark: 'Saved',
	otherLangs: 'Other languages',
	wordsListLink: 'Every word in the data',
	wordsListText: 'Browse the full word list, or suggest a word that is missing.',
	licenseSmall: 'Data CC BY-SA 4.0 · Fonts SIL OFL',
	suggestTitle: 'Suggest a word',
	suggestIntro:
		'In this prototype your suggestions stay on this device. Later they will go to review and then to everyone.',
	suggestLang: 'Language',
	suggestWord: 'Word',
	suggestMeaning: 'Meaning, in a few words',
	suggestNote: 'Note (optional)',
	suggestSubmit: 'Add to my suggestions',
	suggestQueued: (n) => `Your suggestions on this device: ${n}`,
	suggestRemove: 'Remove',
	suggestDone: 'Added to your suggestions on this device.',
	suggestNeedWord: 'Write the word and its meaning first.',
	suggestNotKept: 'It couldn’t be kept on this device, so it wasn’t added. What you wrote is still here.',
	addPlus: 'Add +',
	addWordShort: 'Add a word',
	compareHint: 'Try comparing two words to discover their meanings',
	compareHintTry: 'for example',
	dismissHint: 'Hide this tip',
	moveWord: 'Move {a}',
	resizeWord: 'Size of the circle for {a}',
	maxThree: 'A diagram holds up to three words, so that circle stopped where it fits.',
	noOverlap: 'Only word circles can overlap, so that circle stopped where it fits.',
	noCover: 'Each circle keeps a part of its own, so one can’t cover another. That circle stopped where it fits.',
	addMeaningPlus: 'Add meaning +',
	mergedWith: '{a} now overlaps {b}.',
	separated: '{a} stands on its own.',
	onCanvas: (n) => `${enCount(n, 'word', 'words')} on the canvas.`,
	onlyInWord: 'Only in {a}',
	sharedBy: 'Shared by {a}',
	recenter: 'Recenter',
	zoomLabel: 'Zoom',
	planeHelp2:
		'Drag to move the canvas, scroll or pinch to zoom. Double-click an empty spot to add a word there. Drag a word by its head to move it; drop it on another circle to overlap them, or away to separate. Drag a circle’s edge to resize it.',
	filterBy: 'Show only meanings with these tags',
	wordsForThisMeaning: 'Words for this meaning in every language',
	dictionaryCredit: 'From {a}',
	addToCanvas: 'Add {a} to the compare canvas',
	openMeaning: 'Open {a} on Words for a meaning',
	root: 'Root',
	origin: 'Origin',
	ipa: 'Pronunciation (IPA)',
	dialect: 'Dialect',
	otherForms: 'Other forms',
	formOf: 'A form of',
	howMeaning: 'How it got this meaning',
	listenForvo: 'Hear it from a native',
	noFacts: 'No origin or root recorded yet.',
	addedToCompare: '{a} is on the compare canvas.',
	targetLang: 'Words in',
	pocketEmpty: 'No word yet',
	pocketLine: (m, w) => `${enCount(m, 'meaning', 'meanings')}, ${enCount(w, 'word', 'words')} in the chosen language.`,
	acrossHelp2: 'Choose a word and a language to translate its meanings.',
	sameLangNote: 'Pick a language other than the word’s own.',
	newTab: 'opens in a new tab'
};

const ar: Extra = {
	settings: 'الإعدادات',
	darkMode: 'الوضع الداكن',
	siteLanguage: 'لغة الموقع',
	keepCanvas: 'مخطط واحد في كل الشاشات',
	keepCanvasOn: 'مفعّل: المخطط نفسه في الشاشات الثلاث',
	keepCanvasOff: 'معطّل: لكل شاشة مخططها الخاص',
	navLanguages: 'اللغات',
	languagesTitle: 'لغاتك',
	languagesIntro:
		'احفظ اللغات التي تستعملها. تظهر أولًا في كل قائمة، وتعرض صفحة «كلمات لمعنى» هذه اللغات وحدها، وكذلك قائمة لغة الموقع. إن لم تحفظ شيئًا ظهرت كل اللغات.',
	languagesNone: 'لم تحفظ لغة بعد، فكل اللغات ظاهرة.',
	languagesSaved: (n) => `حفظت ${arLangs(n)}.`,
	clearSaved: 'امسح الكل',
	savedMark: 'محفوظة',
	otherLangs: 'لغات أخرى',
	wordsListLink: 'كل كلمات البيانات',
	wordsListText: 'تصفّح قائمة الكلمات كاملة، أو اقترح كلمة ناقصة.',
	licenseSmall: 'البيانات CC BY-SA 4.0 · الخطوط SIL OFL',
	suggestTitle: 'اقترح كلمة',
	suggestIntro: 'في هذا النموذج تبقى اقتراحاتك على هذا الجهاز. لاحقًا تذهب إلى المراجعة ثم إلى الجميع.',
	suggestLang: 'اللغة',
	suggestWord: 'الكلمة',
	suggestMeaning: 'المعنى في كلمات قليلة',
	suggestNote: 'ملاحظة (اختيارية)',
	suggestSubmit: 'أضفها إلى اقتراحاتي',
	suggestQueued: (n) => `اقتراحاتك على هذا الجهاز: ${n}`,
	suggestRemove: 'احذف',
	suggestDone: 'أُضيفت إلى اقتراحاتك على هذا الجهاز.',
	suggestNeedWord: 'اكتب الكلمة ومعناها أولًا.',
	suggestNotKept: 'تعذّر حفظها على هذا الجهاز، فلم تُضف. ما كتبته باقٍ هنا.',
	addPlus: 'أضف +',
	addWordShort: 'أضف كلمة',
	compareHint: 'جرّب مقارنة كلمتين لتكتشف معانيهما',
	compareHintTry: 'مثلًا',
	dismissHint: 'أخفِ هذه النصيحة',
	moveWord: 'حرّك {a}',
	resizeWord: 'حجم دائرة {a}',
	maxThree: 'المخطط الواحد يتسع لثلاث كلمات فقط، فتوقفت الدائرة حيث تتسع.',
	noOverlap: 'دوائر الكلمات وحدها يمكن أن تتداخل، فتوقفت الدائرة حيث تتسع.',
	noCover: 'لكل دائرة جزء خاص بها، فلا تغطي دائرةٌ أخرى. توقفت الدائرة حيث تتسع.',
	addMeaningPlus: 'أضف معنى +',
	mergedWith: 'صارت {a} متداخلة مع {b}.',
	separated: 'صارت {a} وحدها.',
	onCanvas: (n) => `على المخطط ${arWords(n)}.`,
	onlyInWord: 'في {a} وحدها',
	sharedBy: 'مشترك بين {a}',
	recenter: 'توسيط',
	zoomLabel: 'التكبير',
	planeHelp2:
		'اسحب لتحريك المخطط، ومرّر أو اقرص للتكبير. انقر مرتين على مكان فارغ لتضيف كلمة فيه. اسحب الكلمة من رأسها لتحريكها؛ أفلتها على دائرة أخرى لتتداخلا، أو بعيدًا لتنفصلا. اسحب حافة الدائرة لتغيير حجمها.',
	filterBy: 'اعرض فقط المعاني التي لها هذه الوسوم',
	wordsForThisMeaning: 'كلمات هذا المعنى في كل اللغات',
	dictionaryCredit: 'من {a}',
	addToCanvas: 'أضف {a} إلى مخطط المقارنة',
	openMeaning: 'افتح {a} في «كلمات لمعنى»',
	root: 'الجذر',
	origin: 'الأصل',
	ipa: 'النطق (IPA)',
	dialect: 'اللهجة',
	otherForms: 'صيغ أخرى',
	formOf: 'صيغة من',
	howMeaning: 'كيف اكتسبت هذا المعنى',
	listenForvo: 'استمع إليها من متحدث أصلي',
	noFacts: 'لم يُسجَّل لها أصل أو جذر بعد.',
	addedToCompare: 'صارت {a} على مخطط المقارنة.',
	targetLang: 'الكلمات بـ',
	pocketEmpty: 'لا كلمة بعد',
	pocketLine: (m, w) => `${arMeanings(m)}، و${arWords(w)} باللغة المختارة.`,
	acrossHelp2: 'اختر كلمة ولغة لترجمة معانيها.',
	sameLangNote: 'اختر لغة غير لغة الكلمة.',
	newTab: 'تُفتح في تبويب جديد'
};

const it: Extra = {
	settings: 'Impostazioni',
	darkMode: 'Tema scuro',
	siteLanguage: 'Lingua del sito',
	keepCanvas: 'Un solo diagramma in tutte le schermate',
	keepCanvasOn: 'Attivo: lo stesso diagramma in tutte e tre le schermate',
	keepCanvasOff: 'Disattivo: ogni schermata ha il suo diagramma',
	navLanguages: 'Lingue',
	languagesTitle: 'Le tue lingue',
	languagesIntro:
		'Salva le lingue che usi. Compaiono per prime in ogni elenco, Parole per un significato mostra solo quelle e così il menu della lingua del sito. Se non ne salvi nessuna, compaiono tutte.',
	languagesNone: 'Nessuna salvata, quindi compaiono tutte le lingue.',
	languagesSaved: (n) => `${n === 1 ? '1 lingua salvata' : `${n} lingue salvate`}.`,
	clearSaved: 'Togli tutte',
	savedMark: 'Salvata',
	otherLangs: 'Altre lingue',
	wordsListLink: 'Tutte le parole dei dati',
	wordsListText: 'Sfoglia l’elenco completo o suggerisci una parola mancante.',
	licenseSmall: 'Dati CC BY-SA 4.0 · Caratteri SIL OFL',
	suggestTitle: 'Suggerisci una parola',
	suggestIntro:
		'In questo prototipo i suggerimenti restano su questo dispositivo. Più avanti passeranno alla revisione e poi a tutti.',
	suggestLang: 'Lingua',
	suggestWord: 'Parola',
	suggestMeaning: 'Significato, in poche parole',
	suggestNote: 'Nota (facoltativa)',
	suggestSubmit: 'Aggiungi ai miei suggerimenti',
	suggestQueued: (n) => `I tuoi suggerimenti su questo dispositivo: ${n}`,
	suggestRemove: 'Rimuovi',
	suggestDone: 'Aggiunto ai tuoi suggerimenti su questo dispositivo.',
	suggestNeedWord: 'Scrivi prima la parola e il significato.',
	suggestNotKept: 'Non è stato possibile salvarla su questo dispositivo, quindi non è stata aggiunta. Quello che hai scritto è ancora qui.',
	addPlus: 'Aggiungi +',
	addWordShort: 'Aggiungi una parola',
	compareHint: 'Prova a confrontare due parole per scoprirne i significati',
	compareHintTry: 'per esempio',
	dismissHint: 'Nascondi il suggerimento',
	moveWord: 'Sposta {a}',
	resizeWord: 'Dimensione del cerchio di {a}',
	maxThree: 'Un diagramma contiene al massimo tre parole, quindi il cerchio si è fermato dove c’è posto.',
	noOverlap: 'Solo i cerchi delle parole possono sovrapporsi, quindi il cerchio si è fermato dove c’è posto.',
	noCover: 'Ogni cerchio conserva una parte propria, quindi uno non può coprirne un altro. Il cerchio si è fermato dove c’è posto.',
	addMeaningPlus: 'Aggiungi significato +',
	mergedWith: '{a} ora si sovrappone a {b}.',
	separated: '{a} ora è da sola.',
	onCanvas: (n) => `${n === 1 ? '1 parola' : `${n} parole`} nel diagramma.`,
	onlyInWord: 'Solo in {a}',
	sharedBy: 'In comune tra {a}',
	recenter: 'Ricentra',
	zoomLabel: 'Zoom',
	planeHelp2:
		'Trascina per spostare il piano, scorri o pizzica per lo zoom. Fai doppio clic in un punto vuoto per aggiungere lì una parola. Trascina una parola dalla testa per spostarla; lasciala su un altro cerchio per sovrapporli, o lontano per separarli. Trascina il bordo di un cerchio per ridimensionarlo.',
	filterBy: 'Mostra solo i significati con queste etichette',
	wordsForThisMeaning: 'Parole per questo significato in ogni lingua',
	dictionaryCredit: 'Da {a}',
	addToCanvas: 'Aggiungi {a} al diagramma di confronto',
	openMeaning: 'Apri {a} in Parole per un significato',
	root: 'Radice',
	origin: 'Origine',
	ipa: 'Pronuncia (IPA)',
	dialect: 'Dialetto',
	otherForms: 'Altre forme',
	formOf: 'Forma di',
	howMeaning: 'Come ha preso questo significato',
	listenForvo: 'Ascoltala da un madrelingua',
	noFacts: 'Origine e radice non ancora registrate.',
	addedToCompare: '{a} è nel diagramma di confronto.',
	targetLang: 'Parole in',
	pocketEmpty: 'Ancora nessuna parola',
	pocketLine: (m, w) =>
		`${m === 1 ? '1 significato' : `${m} significati`}, ${w === 1 ? '1 parola' : `${w} parole`} nella lingua scelta.`,
	acrossHelp2: 'Scegli una parola e una lingua per tradurne i significati.',
	sameLangNote: 'Scegli una lingua diversa da quella della parola.',
	newTab: 'si apre in una nuova scheda'
};

const fa: Extra = {
	settings: 'تنظیمات',
	darkMode: 'حالت تیره',
	siteLanguage: 'زبان سایت',
	keepCanvas: 'یک نمودار در همهٔ صفحه‌ها',
	keepCanvasOn: 'روشن: همان نمودار در هر سه صفحه',
	keepCanvasOff: 'خاموش: هر صفحه نمودار خودش را دارد',
	navLanguages: 'زبان‌ها',
	languagesTitle: 'زبان‌های شما',
	languagesIntro:
		'زبان‌هایی را که به کار می‌برید ذخیره کنید. در هر فهرست اول می‌آیند، صفحهٔ «واژه‌های یک معنا» و فهرست زبان سایت فقط همین‌ها را نشان می‌دهند. اگر چیزی ذخیره نکنید همه نشان داده می‌شوند.',
	languagesNone: 'زبانی ذخیره نشده، پس همهٔ زبان‌ها نشان داده می‌شوند.',
	languagesSaved: (n) => `${n} زبان ذخیره شده.`,
	clearSaved: 'پاک کردن همه',
	savedMark: 'ذخیره‌شده',
	otherLangs: 'زبان‌های دیگر',
	wordsListLink: 'همهٔ واژه‌های داده‌ها',
	wordsListText: 'فهرست کامل واژه‌ها را ببینید یا واژه‌ای را که نیست پیشنهاد کنید.',
	licenseSmall: 'داده‌ها CC BY-SA 4.0 · قلم‌ها SIL OFL',
	suggestTitle: 'پیشنهاد واژه',
	suggestIntro: 'در این نمونه پیشنهادهای شما روی همین دستگاه می‌مانند. بعدها به بازبینی و سپس به همه می‌رسند.',
	suggestLang: 'زبان',
	suggestWord: 'واژه',
	suggestMeaning: 'معنا در چند کلمه',
	suggestNote: 'یادداشت (اختیاری)',
	suggestSubmit: 'افزودن به پیشنهادهایم',
	suggestQueued: (n) => `پیشنهادهای شما روی این دستگاه: ${n}`,
	suggestRemove: 'حذف',
	suggestDone: 'به پیشنهادهای شما روی این دستگاه افزوده شد.',
	suggestNeedWord: 'اول واژه و معنایش را بنویسید.',
	suggestNotKept: 'نشد آن را روی این دستگاه نگه داشت، پس افزوده نشد. آنچه نوشته‌اید همین‌جا مانده است.',
	addPlus: 'افزودن +',
	addWordShort: 'افزودن واژه',
	compareHint: 'دو واژه را مقایسه کنید تا معناهایشان را کشف کنید',
	compareHintTry: 'مثلاً',
	dismissHint: 'پنهان کردن این راهنما',
	moveWord: 'جابه‌جا کردن {a}',
	resizeWord: 'اندازهٔ دایرهٔ {a}',
	maxThree: 'هر نمودار حداکثر سه واژه دارد، پس دایره همان‌جا که جا داشت ایستاد.',
	noOverlap: 'فقط دایره‌های واژه می‌توانند روی هم بروند، پس دایره همان‌جا که جا داشت ایستاد.',
	noCover: 'هر دایره بخشی از خودش را نگه می‌دارد، پس یک دایره نمی‌تواند دیگری را بپوشاند. دایره همان‌جا که جا داشت ایستاد.',
	addMeaningPlus: 'افزودن معنا +',
	mergedWith: '{a} اکنون با {b} هم‌پوشانی دارد.',
	separated: '{a} اکنون تنهاست.',
	onCanvas: (n) => `${n} واژه روی نمودار.`,
	onlyInWord: 'فقط در {a}',
	sharedBy: 'مشترک میان {a}',
	recenter: 'وسط‌چینی',
	zoomLabel: 'بزرگ‌نمایی',
	planeHelp2:
		'برای جابه‌جایی صفحه بکشید و برای بزرگ‌نمایی بچرخانید یا دو انگشتی کنید. روی جای خالی دوبار کلیک کنید تا واژه‌ای همان‌جا افزوده شود. واژه را از سرش بکشید تا جابه‌جا شود؛ روی دایرهٔ دیگری رها کنید تا هم‌پوشانی کنند، یا دور تا جدا شوند. لبهٔ دایره را بکشید تا اندازه‌اش عوض شود.',
	filterBy: 'فقط معناهایی با این برچسب‌ها نشان داده شوند',
	wordsForThisMeaning: 'واژه‌های این معنا در همهٔ زبان‌ها',
	dictionaryCredit: 'از {a}',
	addToCanvas: 'افزودن {a} به نمودار مقایسه',
	openMeaning: 'باز کردن {a} در «واژه‌های یک معنا»',
	root: 'ریشه',
	origin: 'خاستگاه',
	ipa: 'تلفظ (IPA)',
	dialect: 'گویش',
	otherForms: 'صورت‌های دیگر',
	formOf: 'صورتی از',
	howMeaning: 'چگونه این معنا را یافت',
	listenForvo: 'شنیدن از یک گویشور بومی',
	noFacts: 'هنوز خاستگاه یا ریشه‌ای ثبت نشده.',
	addedToCompare: '{a} روی نمودار مقایسه است.',
	targetLang: 'واژه‌ها به',
	pocketEmpty: 'هنوز واژه‌ای نیست',
	pocketLine: (m, w) => `${m} معنا، ${w} واژه در زبان انتخاب‌شده.`,
	acrossHelp2: 'یک واژه و یک زبان انتخاب کنید تا معناهایش ترجمه شود.',
	sameLangNote: 'زبانی جز زبان خود واژه انتخاب کنید.',
	newTab: 'در زبانهٔ تازه باز می‌شود'
};

export const EXTRA: Record<Locale, Extra> = { ar, en, it, fa };
export type { Lang };
