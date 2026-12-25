import type { Locale } from './i18n';

/** Interface text added with the Dec 20 review: undo and redo, linking, the saved item screen and more. */
export interface ReviewText {
	redo: string;
	undoLast: string;
	redoLast: string;
	nothingToUndo: string;
	undone: string;
	redone: string;
	sortTags: string;
	listShort: string;
	saved: string;
	savedState: string;
	placeWhere: string;
	moveLabel: string;
	meaningMoved: string;
	meaningMoveRefused: string;
	link: string;
	linkItem: string;
	unlinkItem: string;
	linkStart: string;
	pickItem: string;
	unpickItem: string;
	linkedNote: string;
	unlinkThem: string;
	linkPick: (n: number) => string;
	linkDo: string;
	linked: (n: number) => string;
	unlinked: string;
	saveNote: string;
	kindNote: string;
	kindEtymology: string;
	savedSuggest: string;
	savedBack: string;
	savedOptions: string;
	savedAskTitle: string;
	savedAskText: string;
	savedKeep: string;
	savedDiscard: string;
	savedStay: string;
	addToStudy: string;
	savedOpenFull: string;
	savedEditing: string;
	savedNotFound: string;
	savedGone: string;
	savedBoth: string;
	savedEmptyPreview: string;
	listMeaning: string;
	listTags: string;
	listSharedWith: string;
	listWords: string;
	sourceLink: string;
	noIpa: string;
}

const en: ReviewText = {
	redo: 'Redo',
	undoLast: 'Undo the last change',
	redoLast: 'Redo the change',
	nothingToUndo: 'Nothing to undo.',
	undone: 'Undone.',
	redone: 'Redone.',
	sortTags: 'Sort',
	listShort: 'List',
	saved: 'Saved',
	savedState: 'Saved: no changes since',
	placeWhere: 'Where to add the {a}?',
	moveLabel: 'Hold to move it',
	meaningMoved: 'Moved {a}.',
	meaningMoveRefused: 'A meaning stays in its own part of the diagram.',
	link: 'Link',
	linkItem: 'Link {a} with other things',
	unlinkItem: 'Unlink {a}',
	linkStart: 'Link things',
	pickItem: 'Pick {a} to link',
	unpickItem: 'Unpick {a}',
	linkedNote: 'Linked: moves and resizes with the things linked to it',
	unlinkThem: 'Unlink',
	linkPick: (n) => (n === 0 ? 'Press the move handle of each thing to link.' : n === 1 ? '1 picked. Pick at least one more.' : `${n} picked. Link them so they move and resize together?`),
	linkDo: 'Link them',
	linked: (n) => `${n} things linked: they move and resize together.`,
	unlinked: 'Unlinked.',
	saveNote: 'Save this note',
	kindNote: 'Note',
	kindEtymology: 'Etymology',
	savedSuggest: 'Saved',
	savedBack: 'Back to Saved',
	savedOptions: 'Options',
	savedAskTitle: 'Keep your changes?',
	savedAskText: 'You changed {a}. Save the changes to it, or leave them out?',
	savedKeep: 'Save changes',
	savedDiscard: 'Discard',
	savedStay: 'Keep editing',
	addToStudy: 'Add to the study board',
	savedOpenFull: 'Open on its own screen',
	savedEditing: 'Editing a saved item',
	savedNotFound: 'This saved item isn’t on this device any more.',
	savedGone: '{a} was deleted in another tab. Save it to put it back.',
	savedBoth: '{a} was also changed in another tab, so both versions are kept.',
	savedEmptyPreview: 'Nothing to show',
	listMeaning: 'Meaning',
	listTags: 'Tags',
	listSharedWith: 'Shared with',
	listWords: 'Words',
	sourceLink: 'Open {a} at this meaning',
	noIpa: 'No IPA recorded'
};

const ar: ReviewText = {
	redo: 'إعادة',
	undoLast: 'تراجع عن آخر تغيير',
	redoLast: 'أعد التغيير',
	nothingToUndo: 'لا شيء للتراجع عنه.',
	undone: 'تم التراجع.',
	redone: 'تمت الإعادة.',
	sortTags: 'فرز',
	listShort: 'قائمة',
	saved: 'محفوظ',
	savedState: 'محفوظ: لا تغيير منذ الحفظ',
	placeWhere: 'أين تضيف {a}؟',
	moveLabel: 'اضغط مطولًا لتحريكه',
	meaningMoved: 'نُقل {a}.',
	meaningMoveRefused: 'يبقى المعنى في جزئه من الرسم.',
	link: 'ربط',
	linkItem: 'اربط {a} بعناصر أخرى',
	unlinkItem: 'افصل {a}',
	linkStart: 'اربط عناصر',
	pickItem: 'اختر {a} للربط',
	unpickItem: 'ألغِ اختيار {a}',
	linkedNote: 'مربوط: يتحرك ويتغير حجمه مع ما رُبط به',
	unlinkThem: 'افصلها',
	linkPick: (n) => (n === 0 ? 'اضغط مقبض التحريك لكل عنصر تريد ربطه.' : n === 1 ? 'اخترت واحدًا. اختر واحدًا آخر على الأقل.' : `اخترت ${n}. هل تربطها لتتحرك وتتغير أحجامها معًا؟`),
	linkDo: 'اربطها',
	linked: (n) => `رُبط ${n} عناصر: تتحرك وتتغير أحجامها معًا.`,
	unlinked: 'فُصل.',
	saveNote: 'احفظ هذه الملاحظة',
	kindNote: 'ملاحظة',
	kindEtymology: 'أصل كلمة',
	savedSuggest: 'المحفوظات',
	savedBack: 'عودة إلى المحفوظات',
	savedOptions: 'خيارات',
	savedAskTitle: 'هل تحفظ تغييراتك؟',
	savedAskText: 'غيّرت {a}. هل تحفظ التغييرات أم تتركها؟',
	savedKeep: 'احفظ التغييرات',
	savedDiscard: 'تجاهلها',
	savedStay: 'تابع التعديل',
	addToStudy: 'أضف إلى لوحة الدراسة',
	savedOpenFull: 'افتحه في شاشته',
	savedEditing: 'تعديل عنصر محفوظ',
	savedNotFound: 'لم يعد هذا العنصر المحفوظ على هذا الجهاز.',
	savedGone: 'حُذف {a} في علامة تبويب أخرى. احفظه لإعادته.',
	savedBoth: 'تغيّر {a} في علامة تبويب أخرى أيضًا، فحُفظت النسختان.',
	savedEmptyPreview: 'لا شيء لعرضه',
	listMeaning: 'المعنى',
	listTags: 'الوسوم',
	listSharedWith: 'مشترك مع',
	listWords: 'الكلمات',
	sourceLink: 'افتح {a} عند هذا المعنى',
	noIpa: 'لا نطق مسجل'
};

const it: ReviewText = {
	redo: 'Ripeti',
	undoLast: 'Annulla l’ultima modifica',
	redoLast: 'Ripeti la modifica',
	nothingToUndo: 'Niente da annullare.',
	undone: 'Annullato.',
	redone: 'Ripetuto.',
	sortTags: 'Ordina',
	listShort: 'Elenco',
	saved: 'Salvato',
	savedState: 'Salvato: nessuna modifica da allora',
	placeWhere: 'Dove aggiungere «{a}»?',
	moveLabel: 'Tieni premuto per spostarlo',
	meaningMoved: '{a} spostato.',
	meaningMoveRefused: 'Un significato resta nella sua parte del diagramma.',
	link: 'Collega',
	linkItem: 'Collega {a} ad altri elementi',
	unlinkItem: 'Scollega {a}',
	linkStart: 'Collega elementi',
	pickItem: 'Scegli {a} da collegare',
	unpickItem: 'Togli {a} dalla scelta',
	linkedNote: 'Collegato: si sposta e si ridimensiona con ciò a cui è collegato',
	unlinkThem: 'Scollega',
	linkPick: (n) => (n === 0 ? 'Premi la maniglia di spostamento di ogni elemento da collegare.' : n === 1 ? '1 scelto. Scegline almeno un altro.' : `${n} scelti. Collegarli perché si spostino e ridimensionino insieme?`),
	linkDo: 'Collegali',
	linked: (n) => `${n} elementi collegati: si spostano e si ridimensionano insieme.`,
	unlinked: 'Scollegato.',
	saveNote: 'Salva questa nota',
	kindNote: 'Nota',
	kindEtymology: 'Etimologia',
	savedSuggest: 'Salvati',
	savedBack: 'Torna ai salvati',
	savedOptions: 'Opzioni',
	savedAskTitle: 'Tenere le modifiche?',
	savedAskText: 'Hai modificato {a}. Salvare le modifiche o lasciarle?',
	savedKeep: 'Salva le modifiche',
	savedDiscard: 'Scarta',
	savedStay: 'Continua a modificare',
	addToStudy: 'Aggiungi alla lavagna di studio',
	savedOpenFull: 'Apri nella sua schermata',
	savedEditing: 'Modifica di un elemento salvato',
	savedNotFound: 'Questo elemento salvato non è più su questo dispositivo.',
	savedGone: '{a} è stato eliminato in un’altra scheda. Salvalo per rimetterlo tra i salvati.',
	savedBoth: '{a} è stato modificato anche in un’altra scheda: si conservano entrambe le versioni.',
	savedEmptyPreview: 'Niente da mostrare',
	listMeaning: 'Significato',
	listTags: 'Etichette',
	listSharedWith: 'In comune con',
	listWords: 'Parole',
	sourceLink: 'Apri {a} a questo significato',
	noIpa: 'Nessuna IPA registrata'
};

const fa: ReviewText = {
	redo: 'انجام دوباره',
	undoLast: 'برگرداندن آخرین تغییر',
	redoLast: 'انجام دوبارهٔ تغییر',
	nothingToUndo: 'چیزی برای برگرداندن نیست.',
	undone: 'برگردانده شد.',
	redone: 'دوباره انجام شد.',
	sortTags: 'مرتب‌سازی',
	listShort: 'فهرست',
	saved: 'ذخیره شد',
	savedState: 'ذخیره شده: از آن پس تغییری نیست',
	placeWhere: '{a} را کجا اضافه کنیم؟',
	moveLabel: 'برای جابه‌جایی نگه دارید',
	meaningMoved: '{a} جابه‌جا شد.',
	meaningMoveRefused: 'هر معنا در بخش خودش از نمودار می‌ماند.',
	link: 'پیوند',
	linkItem: 'پیوند دادن {a} به چیزهای دیگر',
	unlinkItem: 'جدا کردن {a}',
	linkStart: 'پیوند دادن چیزها',
	pickItem: 'انتخاب {a} برای پیوند',
	unpickItem: 'لغو انتخاب {a}',
	linkedNote: 'پیوندخورده: با چیزهایی که به آن پیوند خورده‌اند جابه‌جا و بزرگ و کوچک می‌شود',
	unlinkThem: 'جدا کن',
	linkPick: (n) => (n === 0 ? 'دستگیرهٔ جابه‌جایی هر چیزی را که باید پیوند بخورد بزنید.' : n === 1 ? '۱ مورد انتخاب شد. دست‌کم یکی دیگر انتخاب کنید.' : `${n} مورد انتخاب شد. پیوندشان بدهیم تا با هم جابه‌جا و بزرگ و کوچک شوند؟`),
	linkDo: 'پیوندشان بده',
	linked: (n) => `${n} مورد پیوند خوردند: با هم جابه‌جا و بزرگ و کوچک می‌شوند.`,
	unlinked: 'جدا شد.',
	saveNote: 'ذخیرهٔ این یادداشت',
	kindNote: 'یادداشت',
	kindEtymology: 'ریشه‌شناسی',
	savedSuggest: 'ذخیره‌شده‌ها',
	savedBack: 'بازگشت به ذخیره‌شده‌ها',
	savedOptions: 'گزینه‌ها',
	savedAskTitle: 'تغییرها نگه داشته شوند؟',
	savedAskText: '{a} را تغییر دادید. تغییرها ذخیره شوند یا کنار گذاشته شوند؟',
	savedKeep: 'ذخیرهٔ تغییرها',
	savedDiscard: 'کنار گذاشتن',
	savedStay: 'ادامهٔ ویرایش',
	addToStudy: 'افزودن به تختهٔ مطالعه',
	savedOpenFull: 'باز کردن در صفحهٔ خودش',
	savedEditing: 'ویرایش یک مورد ذخیره‌شده',
	savedNotFound: 'این مورد ذخیره‌شده دیگر روی این دستگاه نیست.',
	savedGone: '{a} در زبانهٔ دیگری حذف شد. برای برگرداندنش آن را ذخیره کنید.',
	savedBoth: '{a} در زبانهٔ دیگری هم تغییر کرد؛ هر دو نسخه نگه داشته شد.',
	savedEmptyPreview: 'چیزی برای نمایش نیست',
	listMeaning: 'معنا',
	listTags: 'برچسب‌ها',
	listSharedWith: 'مشترک با',
	listWords: 'واژه‌ها',
	sourceLink: 'باز کردن {a} در همین معنا',
	noIpa: 'آوانگاری ثبت نشده'
};

export const REVIEW_TEXT: Record<Locale, ReviewText> = { ar, en, it, fa };
