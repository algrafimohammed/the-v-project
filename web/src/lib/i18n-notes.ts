import { num, type Locale } from './i18n';

/** Interface text added with the December 24 stress test notes. */
export interface NotesText {
	listBack: string;
	listDiagram: string;
	listEtymology: string;
	listNotes: string;
	listAcross: string;
	etyHint: string;
	ownPathOnly: string;
	ownPathOnlyHelp: string;
	etyControls: string;
	etyMove: string;
	etySize: string;
	etyMoveHint: string;
	etySizeHint: string;
	addHere: string;
	saveShort: string;
	quickShort: Record<import('./settings.svelte').QuickOption, string>;
	quickRemove: string;
	quickKeys: string;
	quickMoved: string;
	fontOwn: string;
	fontApp: string;
	fontAdd: string;
	fontAddHelp: string;
	fontBad: string;
	fontRemove: string;
	meaningsTotal: (n: number) => string;
	savedMeanings: string;
	savedWordMeanings: string;
	noSavedMeanings: string;
	dropRare: string;
	dropRareHelp: string;
	cardMove: string;
	cardResize: string;
	rootFail: string;
	dlSize: (size: string) => string;
	dlCommonOnly: string;
	addToBoard: string;
	addItemToBoard: string;
	whichBoard: string;
	boardNow: string;
	boardNowEmpty: string;
	boardsSaved: string;
	itemSettings: string;
	itemDiffers: string;
	itemOnly: string;
	covered: string;
	coveredHelp: string;
	showCovered: string;
}

const en: NotesText = {
	listBack: 'Back to the canvas',
	listDiagram: 'Diagram: {a}',
	listEtymology: 'Etymology of {a}',
	listNotes: 'Notes',
	listAcross: '{a} in {b}',
	etyHint: 'The dots hide the steps in between. Press them to see the whole way.',
	ownPathOnly: 'Only the word’s own path in etymologies',
	ownPathOnlyHelp: 'Etymologies leave out the branches to other words.',
	etyControls: 'Controls for the etymology of {w}',
	etyMove: 'Move',
	etySize: 'Resize',
	etyMoveHint: 'Drag the etymology to move it',
	etySizeHint: 'Drag the etymology outward to enlarge it, inward to shrink it',
	addHere: 'Add here',
	saveShort: 'Save',
	quickShort: { ipaUnder: 'IPA', hideOld: 'Hide old', compactEty: 'Compact etymologies', showOriginal: 'Original wording', fullTrees: 'Full etymologies', bubbles: 'Bubbles', hideOffensive: 'Hide offensive', allStepMeanings: 'All step meanings', ownPathOnly: 'Own path only', edgePointers: 'Edge pointers', markHelp: 'Translation note' },
	quickRemove: 'Take “{a}” off the canvas',
	quickKeys: 'Shift and the arrow keys change its place in the row; Delete takes it off the canvas.',
	quickMoved: '“{a}” is now number {n} in the row.',
	fontOwn: 'Added by you',
	fontApp: 'In the app',
	fontAdd: 'Add a font from a file…',
	fontAddHelp: 'TTF, OTF, WOFF or WOFF2. The file stays on this device.',
	fontBad: 'This file could not be read as a font.',
	fontRemove: 'Remove the font {a}',
	meaningsTotal: (n) => `Search ${num('en', n)} meanings`,
	savedMeanings: 'Your saved meanings',
	savedWordMeanings: 'Meanings of {a}',
	noSavedMeanings: 'Meanings and words you save show here.',
	dropRare: 'Hide rare meanings',
	dropRareHelp: 'Leaves out meanings tagged rare, old or dead.',
	cardMove: 'Move the card',
	cardResize: 'Resize the card',
	rootFail: 'The words of this root could not be loaded.',
	dlSize: (size) => `${size} MB`,
	dlCommonOnly: 'common words',
	addToBoard: 'Add to a study board',
	addItemToBoard: 'Add {a} to a study board',
	whichBoard: 'Which study board?',
	boardNow: 'The one you have open now',
	boardNowEmpty: 'The one you have open now (empty)',
	boardsSaved: 'Your saved study boards',
	itemSettings: 'This item opens with the settings it was saved with. A dot marks each one that differs from yours. Yours come back when you leave.',
	itemDiffers: 'not as in your own settings',
	itemOnly: 'This changes only the saved item that is open.',
	covered: 'Hidden',
	coveredHelp: 'Hidden, because a dictionary marks it offensive. Press to show it.',
	showCovered: 'Show hidden words'
};

const ar: NotesText = {
	listBack: 'العودة إلى اللوحة',
	listDiagram: 'المخطط: {a}',
	listEtymology: 'أصل {a}',
	listNotes: 'الملاحظات',
	listAcross: '{a} في {b}',
	etyHint: 'تخفي النقاط الخطوات التي بينهما. اضغطها لترى الطريق كله.',
	ownPathOnly: 'مسار الكلمة وحدها في أصول الكلمات',
	ownPathOnlyHelp: 'تُحذف من أصول الكلمات الفروع المؤدية إلى كلمات أخرى.',
	etyControls: 'أدوات أصل {w}',
	etyMove: 'حرّك',
	etySize: 'غيّر الحجم',
	etyMoveHint: 'اسحب شجرة الأصل لتحريكها',
	etySizeHint: 'اسحب شجرة الأصل إلى الخارج لتكبيرها وإلى الداخل لتصغيرها',
	addHere: 'أضف هنا',
	saveShort: 'احفظ',
	quickShort: { ipaUnder: 'النطق', hideOld: 'إخفاء القديم', compactEty: 'أصول مختصرة', showOriginal: 'الصياغة الأصلية', fullTrees: 'أصول كاملة', bubbles: 'الفقاعات', hideOffensive: 'إخفاء المسيء', allStepMeanings: 'كل معاني الخطوات', ownPathOnly: 'مسارها وحده', edgePointers: 'مؤشرات الحافة', markHelp: 'توضيح الترجمة' },
	quickRemove: 'أزل «{a}» من اللوحة',
	quickKeys: 'ينقله مفتاح Shift مع الأسهم في الصف، ويزيله مفتاح Delete من اللوحة.',
	quickMoved: 'صار «{a}» رقم {n} في الصف.',
	fontOwn: 'خطوط أضفتها',
	fontApp: 'في التطبيق',
	fontAdd: 'أضف خطًّا من ملف…',
	fontAddHelp: 'TTF أو OTF أو WOFF أو WOFF2. يبقى الملف على هذا الجهاز.',
	fontBad: 'تعذرت قراءة هذا الملف كخطّ.',
	fontRemove: 'أزل الخط {a}',
	meaningsTotal: (n) => `ابحث في ${num('ar', n)} معنى`,
	savedMeanings: 'معانيك المحفوظة',
	savedWordMeanings: 'معاني {a}',
	noSavedMeanings: 'تظهر هنا المعاني والكلمات التي تحفظها.',
	dropRare: 'أخفِ المعاني النادرة',
	dropRareHelp: 'يحذف المعاني الموسومة بأنها نادرة أو قديمة أو مهجورة.',
	cardMove: 'حرّك البطاقة',
	cardResize: 'غيّر حجم البطاقة',
	rootFail: 'تعذر تحميل كلمات هذا الجذر.',
	dlSize: (size) => `${size} م.ب`,
	dlCommonOnly: 'الكلمات الشائعة',
	addToBoard: 'أضف إلى لوحة دراسة',
	addItemToBoard: 'أضف {a} إلى لوحة دراسة',
	whichBoard: 'أي لوحة دراسة؟',
	boardNow: 'اللوحة المفتوحة الآن',
	boardNowEmpty: 'اللوحة المفتوحة الآن (فارغة)',
	boardsSaved: 'لوحاتك المحفوظة',
	itemSettings: 'يُفتح هذا العنصر بالإعدادات التي حُفظ بها. النقطة تدل على كل إعداد يختلف عن إعداداتك. تعود إعداداتك حين تخرج منه.',
	itemDiffers: 'يختلف عن إعدادك',
	itemOnly: 'هذا يغيّر العنصر المحفوظ المفتوح وحده.',
	covered: 'مخفي',
	coveredHelp: 'مخفي لأن قاموسًا يصفه بأنه مسيء. اضغط لإظهاره.',
	showCovered: 'أظهر الكلمات المخفية'
};

const it: NotesText = {
	listBack: 'Torna al piano',
	listDiagram: 'Diagramma: {a}',
	listEtymology: 'Etimologia di {a}',
	listNotes: 'Note',
	listAcross: '{a} in {b}',
	etyHint: 'I puntini nascondono i passaggi intermedi. Premili per vedere tutto il percorso.',
	ownPathOnly: 'Solo il percorso della parola nelle etimologie',
	ownPathOnlyHelp: 'Le etimologie non mostrano i rami verso altre parole.',
	etyControls: 'Comandi dell’etimologia di {w}',
	etyMove: 'Sposta',
	etySize: 'Ridimensiona',
	etyMoveHint: 'Trascina l’etimologia per spostarla',
	etySizeHint: 'Trascina l’etimologia verso l’esterno per ingrandirla, verso l’interno per rimpicciolirla',
	addHere: 'Aggiungi qui',
	saveShort: 'Salva',
	quickShort: { ipaUnder: 'IPA', hideOld: 'Nascondi vecchi', compactEty: 'Etimologie compatte', showOriginal: 'Testo originale', fullTrees: 'Etimologie complete', bubbles: 'Bolle', hideOffensive: 'Nascondi offensivi', allStepMeanings: 'Tutti i significati', ownPathOnly: 'Solo il suo percorso', edgePointers: 'Frecce ai bordi', markHelp: 'Nota di traduzione' },
	quickRemove: 'Togli «{a}» dal piano',
	quickKeys: 'Maiusc e le frecce ne cambiano il posto nella fila; Canc lo toglie dal piano.',
	quickMoved: '«{a}» è ora il numero {n} della fila.',
	fontOwn: 'Aggiunti da te',
	fontApp: 'Nell’app',
	fontAdd: 'Aggiungi un font da un file…',
	fontAddHelp: 'TTF, OTF, WOFF o WOFF2. Il file resta su questo dispositivo.',
	fontBad: 'Non è stato possibile leggere questo file come font.',
	fontRemove: 'Rimuovi il font {a}',
	meaningsTotal: (n) => `Cerca tra ${num('it', n)} significati`,
	savedMeanings: 'I tuoi significati salvati',
	savedWordMeanings: 'Significati di {a}',
	noSavedMeanings: 'Qui compaiono i significati e le parole che salvi.',
	dropRare: 'Nascondi i significati rari',
	dropRareHelp: 'Toglie i significati con l’etichetta raro, antico o in disuso.',
	cardMove: 'Sposta la scheda',
	cardResize: 'Ridimensiona la scheda',
	rootFail: 'Non è stato possibile caricare le parole di questa radice.',
	dlSize: (size) => `${size} MB`,
	dlCommonOnly: 'parole comuni',
	addToBoard: 'Aggiungi a una lavagna di studio',
	addItemToBoard: 'Aggiungi {a} a una lavagna di studio',
	whichBoard: 'Quale lavagna di studio?',
	boardNow: 'Quella aperta ora',
	boardNowEmpty: 'Quella aperta ora (vuota)',
	boardsSaved: 'Le tue lavagne salvate',
	itemSettings: 'Questo elemento si apre con le impostazioni con cui è stato salvato. Un punto segna quelle diverse dalle tue. Le tue tornano quando esci.',
	itemDiffers: 'diversa dalla tua impostazione',
	itemOnly: 'Cambia solo l’elemento salvato che è aperto.',
	covered: 'Nascosto',
	coveredHelp: 'Nascosto perché un dizionario lo segna come offensivo. Premi per mostrarlo.',
	showCovered: 'Mostra le parole nascoste'
};

const fa: NotesText = {
	listBack: 'بازگشت به بوم',
	listDiagram: 'نمودار: {a}',
	listEtymology: 'ریشهٔ {a}',
	listNotes: 'یادداشت‌ها',
	listAcross: '{a} در {b}',
	etyHint: 'نقطه‌ها گام‌های میانی را پنهان می‌کنند. بزنیدشان تا همهٔ راه را ببینید.',
	ownPathOnly: 'فقط راه خود واژه در ریشه‌ها',
	ownPathOnlyHelp: 'شاخه‌هایی که به واژه‌های دیگر می‌رسند نشان داده نمی‌شوند.',
	etyControls: 'ابزارهای ریشهٔ {w}',
	etyMove: 'جابه‌جایی',
	etySize: 'تغییر اندازه',
	etyMoveHint: 'ریشه را بکشید تا جابه‌جا شود',
	etySizeHint: 'ریشه را به بیرون بکشید تا بزرگ شود و به درون تا کوچک شود',
	addHere: 'افزودن در اینجا',
	saveShort: 'ذخیره',
	quickShort: { ipaUnder: 'آوانگاری', hideOld: 'پنهان کردن کهنه‌ها', compactEty: 'ریشهٔ فشرده', showOriginal: 'متن اصلی', fullTrees: 'ریشهٔ کامل', bubbles: 'حباب‌ها', hideOffensive: 'پنهان کردن توهین‌آمیز', allStepMeanings: 'همهٔ معنی‌های گام', ownPathOnly: 'فقط راه خودش', edgePointers: 'نشانگرهای لبه', markHelp: 'توضیح ترجمه' },
	quickRemove: 'برداشتن «{a}» از بوم',
	quickKeys: 'Shift و کلیدهای جهت جایش را در ردیف عوض می‌کنند؛ Delete آن را از بوم برمی‌دارد.',
	quickMoved: '«{a}» اکنون شمارهٔ {n} ردیف است.',
	fontOwn: 'افزودهٔ شما',
	fontApp: 'در برنامه',
	fontAdd: 'افزودن قلم از فایل…',
	fontAddHelp: 'TTF، OTF، WOFF یا WOFF2. فایل روی همین دستگاه می‌ماند.',
	fontBad: 'این فایل را نشد به‌عنوان قلم خواند.',
	fontRemove: 'حذف قلم {a}',
	meaningsTotal: (n) => `جستجو در ${num('fa', n)} معنا`,
	savedMeanings: 'معناهای ذخیره‌شدهٔ شما',
	savedWordMeanings: 'معناهای {a}',
	noSavedMeanings: 'معناها و واژه‌هایی که ذخیره کنید اینجا دیده می‌شوند.',
	dropRare: 'پنهان کردن معناهای کم‌کاربرد',
	dropRareHelp: 'معناهایی با برچسب کم‌کاربرد، کهنه یا مهجور کنار می‌روند.',
	cardMove: 'جابه‌جایی کارت',
	cardResize: 'تغییر اندازهٔ کارت',
	rootFail: 'واژه‌های این ریشه بارگیری نشد.',
	dlSize: (size) => `${size} مگابایت`,
	dlCommonOnly: 'واژه‌های پرکاربرد',
	addToBoard: 'افزودن به یک تختهٔ مطالعه',
	addItemToBoard: 'افزودن {a} به یک تختهٔ مطالعه',
	whichBoard: 'کدام تختهٔ مطالعه؟',
	boardNow: 'همان که اکنون باز است',
	boardNowEmpty: 'همان که اکنون باز است (خالی)',
	boardsSaved: 'تخته‌های ذخیره‌شدهٔ شما',
	itemSettings: 'این مورد با همان تنظیماتی باز می‌شود که با آن ذخیره شده است. نقطه، هر تنظیمی را که با تنظیمات شما فرق دارد نشان می‌دهد. وقتی خارج شوید، تنظیمات خودتان برمی‌گردد.',
	itemDiffers: 'با تنظیم شما فرق دارد',
	itemOnly: 'این فقط همان مورد ذخیره‌شده‌ای را که باز است تغییر می‌دهد.',
	covered: 'پنهان',
	coveredHelp: 'پنهان است، چون یک فرهنگ آن را توهین‌آمیز می‌داند. برای دیدنش فشار دهید.',
	showCovered: 'نمایش واژه‌های پنهان'
};

export const NOTES_TEXT: Record<Locale, NotesText> = { ar, en, it, fa };
