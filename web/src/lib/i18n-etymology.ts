/** Words for the etymology tree on the Canvas screen and its explainer page. */
import type { Locale } from './i18n';
import type { StepKind } from './etymology';

export interface KindText {
	/** The label on an arrow. */
	label: string;
	/** One or two sentences for the explainer page. */
	about: string;
	/** An example, as plain text. */
	example: string;
}

export interface EtymologyText {
	addKindEty: string;
	etyTitle: string;
	etyPick: string;
	etyLoading: string;
	etyNone: string;
	/** The etymology couldn't be downloaded, which is not having none. */
	etyFailed: string;
	etyNoData: string;
	etyOf: string;
	etyMore: string;
	/** The "…" in a branch: shows the steps that lead to a word. */
	etySkip: string;
	etyShowTree: string;
	etyFold: string;
	etyUnfold: string;
	etyUncertain: string;
	etyArrow: string;
	etyArrowHelp: string;
	etyDetached: string;
	etyJoined: string;
	etyDeleteArrow: string;
	etyArrowDeleted: string;
	etyReset: string;
	etyResetDone: string;
	etyResize: string;
	etySave: string;
	etyRoot: string;
	etyWhich: string;
	etyFrom: string;
	etyNoMeaning: string;
	etyMoreMeanings: (n: number) => string;
	etyCameFrom: string;
	etyWentTo: string;
	etySourceEntry: string;
	etySourceEarlier: string;
	etyLicense: string;
	etyOpenWikt: string;
	etyCloseCard: string;
	etyOpenCard: string;
	etyUnfoldAt: string;
	etyMovedHere: string;
	explainTitle: string;
	explainIntro: string;
	explainUncertain: string;
	explainFolded: string;
	explainRoot: string;
	explainSource: string;
	kinds: Record<StepKind, KindText>;
}

const en: EtymologyText = {
	addKindEty: 'Etymology',
	etyTitle: 'Etymology of {w}',
	etyPick: 'Which word’s etymology?',
	etyLoading: 'Reading the etymology…',
	etyNone: 'The dictionary records no earlier forms of {w}.',
	etyFailed: 'The etymology didn’t load. Press again to retry.',
	etyNoData: 'Etymologies aren’t in this copy of the data yet.',
	etyOf: '{w} ({l})',
	etyMore: '{n} more in your languages',
	etySkip: 'Show the {n} steps to {w}',
	etyShowTree: 'Show the etymology of {w}',
	etyFold: 'Fold the steps before {w}',
	etyUnfold: 'Show {n} earlier steps',
	etyUncertain: 'uncertain',
	etyArrow: 'Arrow from {a} to {b}',
	etyArrowHelp: 'Drag the arrow’s end to pull it off, then drop it on another form to join it. Arrow keys move it, Enter joins it to the nearest form, Delete removes it.',
	etyDetached: 'Arrow pulled off. Drop it on a form to join it again.',
	etyJoined: 'Arrow joined to {w}.',
	etyDeleteArrow: 'Delete this arrow',
	etyArrowDeleted: 'Arrow deleted.',
	etyReset: 'Put the arrows back',
	etyResetDone: 'Arrows put back as the dictionary has them.',
	etyResize: 'Resize the etymology of {w}',
	etySave: 'Save this etymology',
	etyRoot: 'oldest known form',
	etyWhich: 'Etymology {n} of {m}',
	etyFrom: 'Source: Wiktionary, read through kaikki.org. Only steps the dictionary records are shown.',
	etyNoMeaning: 'No meaning found',
	etyMoreMeanings: (n) => (n === 1 ? '+1 more meaning' : `+${n} more meanings`),
	etyCameFrom: 'Came from',
	etyWentTo: 'Went on to',
	etySourceEntry: 'Wiktionary, the entry for {w} ({l}).',
	etySourceEarlier: 'The steps before it come from that form’s own entry.',
	etyLicense: 'CC BY-SA 4.0',
	etyOpenWikt: 'Open on Wiktionary',
	etyCloseCard: 'Close the card',
	etyOpenCard: 'Details of {w}',
	etyUnfoldAt: 'Show the steps before {w}',
	etyMovedHere: 'Source',
	explainTitle: 'How words pass between steps',
	explainIntro: 'Each arrow in an etymology tree says how a word came from the form before it. The tree shows only what the dictionary records; where its record ends, the tree ends.',
	explainUncertain: 'A yellow arrow with dashed ends is a step the dictionary marks as uncertain.',
	explainFolded: 'A dotted line stands for steps that are folded, or for other words of your languages that share a form. Open it to see them.',
	explainRoot: 'The form with a shadow at the top is the oldest one the dictionary records.',
	explainSource: 'Etymologies come from Wiktionary (CC BY-SA), read through kaikki.org. Italian words without one there can take it from Ottorino Pianigiani’s dictionary of 1907 (public domain), marked “Pianigiani, 1907”.',
	kinds: {
		inh: { label: 'inherited', about: 'Passed down within the same line of a language, generation to generation, changing slowly as it was spoken.', example: 'Persian میوه (fruit), inherited from Middle Persian myʿk.' },
		bor: { label: 'borrowed', about: 'Taken from another language as it was being spoken, usually with its sound fitted to the new language.', example: 'Persian کتاب (book), borrowed from Arabic كِتَاب.' },
		lbor: { label: 'learned borrowing', about: 'Taken on purpose from a classical or written language, such as Latin or Classical Arabic, often by scholars.', example: 'English “dental”, a learned borrowing from Latin.' },
		calque: { label: 'calque', about: 'Translated part by part from a word in another language, so the meaning came across but not the sound.', example: 'English “skyscraper” gave French “gratte-ciel” (scrape-sky).' },
		formed: { label: 'formed', about: 'Made inside the language from other words or parts: a prefix, a suffix or two words joined.', example: 'Arabic شَجَرَة (a tree), formed from شَجَر (trees) and the ending ـَة.' },
		short: { label: 'shortened or blended', about: 'Cut down from a longer word, worked back from one, or made by blending two words.', example: 'English “brunch”, a blend of breakfast and lunch.' },
		der: { label: 'derived', about: 'Comes from this form; the dictionary doesn’t say more precisely how.', example: 'Arabic خَلِيفَة (successor), derived from the verb خَلَفَ.' },
		root: { label: 'root', about: 'The consonants that a family of Arabic words is built on. Patterns of vowels around them make each word.', example: 'كِتَاب, كَاتِب and مَكْتَب all come from the root ك ت ب.' },
		infl: { label: 'influenced by', about: 'Shaped by this form in its sound or meaning, without coming from it directly.', example: 'A word whose spelling changed to look like a related word.' },
		form: { label: 'a form of', about: 'The dictionary lists this word among the forms of the next one: its feminine, its plural, another spelling.', example: 'Arabic رَئِيسَة, a form of رَئِيس.' }
	}
};

const ar: EtymologyText = {
	addKindEty: 'أصل الكلمة',
	etyTitle: 'أصل {w}',
	etyPick: 'أصل أي كلمة؟',
	etyLoading: 'جارٍ قراءة الأصل…',
	etyNone: 'لا يسجل المعجم صيغًا أقدم لـ {w}.',
	etyFailed: 'لم يُحمَّل أصل الكلمة. اضغط مرة أخرى لإعادة المحاولة.',
	etyNoData: 'أصول الكلمات ليست في هذه النسخة من البيانات بعد.',
	etyOf: '{w} ({l})',
	etyMore: '{n} أخرى في لغاتك',
	etySkip: 'اعرض الخطوات ({n}) الموصلة إلى {w}',
	etyShowTree: 'اعرض أصل {w}',
	etyFold: 'اطوِ الخطوات التي قبل {w}',
	etyUnfold: 'اعرض الخطوات الأقدم ({n})',
	etyUncertain: 'غير مؤكد',
	etyArrow: 'سهم من {a} إلى {b}',
	etyArrowHelp: 'اسحب طرف السهم لفصله، ثم أفلته على صيغة أخرى لوصله بها. تحركه مفاتيح الأسهم، ويصله Enter بأقرب صيغة، ويحذفه Delete.',
	etyDetached: 'فُصل السهم. أفلته على صيغة لتصله من جديد.',
	etyJoined: 'وُصل السهم بـ {w}.',
	etyDeleteArrow: 'احذف هذا السهم',
	etyArrowDeleted: 'حُذف السهم.',
	etyReset: 'أعد الأسهم',
	etyResetDone: 'أُعيدت الأسهم كما في المعجم.',
	etyResize: 'غيّر حجم أصل {w}',
	etySave: 'احفظ هذا الأصل',
	etyRoot: 'أقدم صيغة معروفة',
	etyWhich: 'الأصل {n} من {m}',
	etyFrom: 'المصدر: ويكاموس الإنجليزي عبر kaikki.org. لا تظهر إلا الخطوات التي يسجلها المعجم.',
	etyNoMeaning: 'لم يُعثر على معنى',
	etyMoreMeanings: (n) => (n === 1 ? '+ معنى آخر' : n === 2 ? '+ معنيان آخران' : n <= 10 ? `+${n} معانٍ أخرى` : `+${n} معنى آخر`),
	etyCameFrom: 'جاءت من',
	etyWentTo: 'انتقلت إلى',
	etySourceEntry: 'ويكاموس، مدخل {w} ({l}).',
	etySourceEarlier: 'الخطوات التي قبلها مأخوذة من مدخل تلك الصيغة نفسها.',
	etyLicense: 'CC BY-SA 4.0',
	etyOpenWikt: 'افتحه في ويكاموس',
	etyCloseCard: 'أغلق البطاقة',
	etyOpenCard: 'تفاصيل {w}',
	etyUnfoldAt: 'اعرض الخطوات التي قبل {w}',
	etyMovedHere: 'المصدر',
	explainTitle: 'كيف تنتقل الكلمة بين الخطوات',
	explainIntro: 'كل سهم في شجرة الأصل يبيّن كيف جاءت الكلمة من الصيغة التي قبلها. لا تعرض الشجرة إلا ما يسجله المعجم، وحيث ينتهي سجله تنتهي الشجرة.',
	explainUncertain: 'السهم الأصفر ذو الطرفين المتقطعين خطوة يصفها المعجم بأنها غير مؤكدة.',
	explainFolded: 'الخط المنقط يدل على خطوات مطوية، أو على كلمات أخرى من لغاتك تشترك في صيغة. افتحه لتراها.',
	explainRoot: 'الصيغة ذات الظل في الأعلى هي أقدم ما يسجله المعجم.',
	explainSource: 'الأصول من ويكاموس الإنجليزي (CC BY-SA) عبر kaikki.org. وقد تأخذ كلمة إيطالية لا أصل لها هناك أصلها من معجم أوتورينو بيانيجاني لعام 1907 (ملكية عامة)، وعليها علامة «Pianigiani, 1907».',
	kinds: {
		inh: { label: 'موروث', about: 'انتقل داخل السلسلة نفسها من اللغة جيلًا بعد جيل، وتغيّر ببطء مع الكلام.', example: 'الفارسية میوه (فاكهة) موروثة من الفارسية الوسطى myʿk.' },
		bor: { label: 'مقترض', about: 'أُخذ من لغة أخرى أثناء الكلام بها، وعادة ما يُكيَّف صوته مع اللغة الجديدة.', example: 'الفارسية کتاب مقترضة من العربية كِتَاب.' },
		lbor: { label: 'اقتراض علمي', about: 'أُخذ عمدًا من لغة كلاسيكية أو مكتوبة كاللاتينية أو العربية الفصحى، وغالبًا على يد العلماء.', example: 'الإنجليزية dental اقتراض علمي من اللاتينية.' },
		calque: { label: 'ترجمة حرفية', about: 'تُرجم جزءًا جزءًا من كلمة في لغة أخرى، فانتقل المعنى دون الصوت.', example: 'ناطحة سحاب ترجمة حرفية للإنجليزية skyscraper.' },
		formed: { label: 'مركّب', about: 'صُنع داخل اللغة من كلمات أو أجزاء أخرى: سابقة أو لاحقة أو كلمتين مدموجتين.', example: 'العربية شَجَرَة مركّبة من شَجَر والتاء المربوطة ـَة.' },
		short: { label: 'مختصر أو منحوت', about: 'قُصّ من كلمة أطول، أو اشتُق رجوعًا منها، أو نُحت من كلمتين.', example: 'الإنجليزية brunch منحوتة من breakfast وlunch.' },
		der: { label: 'مشتق', about: 'جاء من هذه الصيغة، ولا يبيّن المعجم كيف بالتحديد.', example: 'العربية خَلِيفَة مشتقة من الفعل خَلَفَ.' },
		root: { label: 'جذر', about: 'الحروف الأصلية التي تُبنى عليها عائلة من الكلمات العربية، وتصنع الأوزان حولها كل كلمة.', example: 'كِتَاب وكَاتِب ومَكْتَب كلها من الجذر ك ت ب.' },
		infl: { label: 'متأثر بـ', about: 'تشكّل صوته أو معناه بتأثير هذه الصيغة دون أن يأتي منها مباشرة.', example: 'كلمة تغيّر رسمها لتشبه كلمة قريبة منها.' },
		form: { label: 'صيغة من', about: 'يذكر القاموس هذه الكلمة بين صيغ الكلمة التالية: مؤنثها أو جمعها أو رسم آخر لها.', example: 'رَئِيسَة، صيغة من رَئِيس.' }
	}
};

const it: EtymologyText = {
	addKindEty: 'Etimologia',
	etyTitle: 'Etimologia di {w}',
	etyPick: 'L’etimologia di quale parola?',
	etyLoading: 'Lettura dell’etimologia…',
	etyNone: 'Il dizionario non registra forme più antiche di {w}.',
	etyFailed: 'L’etimologia non si è caricata. Premi di nuovo per riprovare.',
	etyNoData: 'Le etimologie non sono ancora in questa copia dei dati.',
	etyOf: '{w} ({l})',
	etyMore: 'altre {n} nelle tue lingue',
	etySkip: 'Mostra i {n} passaggi fino a {w}',
	etyShowTree: 'Mostra l’etimologia di {w}',
	etyFold: 'Chiudi i passaggi prima di {w}',
	etyUnfold: 'Mostra {n} passaggi precedenti',
	etyUncertain: 'incerto',
	etyArrow: 'Freccia da {a} a {b}',
	etyArrowHelp: 'Trascina la punta della freccia per staccarla, poi lasciala su un’altra forma per collegarla. I tasti freccia la muovono, Invio la collega alla forma più vicina, Canc la elimina.',
	etyDetached: 'Freccia staccata. Lasciala su una forma per collegarla di nuovo.',
	etyJoined: 'Freccia collegata a {w}.',
	etyDeleteArrow: 'Elimina questa freccia',
	etyArrowDeleted: 'Freccia eliminata.',
	etyReset: 'Rimetti le frecce',
	etyResetDone: 'Frecce rimesse come nel dizionario.',
	etyResize: 'Ridimensiona l’etimologia di {w}',
	etySave: 'Salva questa etimologia',
	etyRoot: 'forma più antica nota',
	etyWhich: 'Etimologia {n} di {m}',
	etyFrom: 'Fonte: Wikizionario inglese, letto tramite kaikki.org. Sono mostrati solo i passaggi registrati dal dizionario.',
	etyNoMeaning: 'Nessun significato trovato',
	etyMoreMeanings: (n) => (n === 1 ? '+1 altro significato' : `+${n} altri significati`),
	etyCameFrom: 'Viene da',
	etyWentTo: 'È passata a',
	etySourceEntry: 'Wikizionario inglese, la voce {w} ({l}).',
	etySourceEarlier: 'I passaggi precedenti vengono dalla voce di quella forma.',
	etyLicense: 'CC BY-SA 4.0',
	etyOpenWikt: 'Apri su Wiktionary',
	etyCloseCard: 'Chiudi la scheda',
	etyOpenCard: 'Dettagli di {w}',
	etyUnfoldAt: 'Mostra i passaggi prima di {w}',
	etyMovedHere: 'Fonte',
	explainTitle: 'Come una parola passa da un passaggio all’altro',
	explainIntro: 'Ogni freccia di un albero etimologico dice come una parola è venuta dalla forma precedente. L’albero mostra solo ciò che il dizionario registra; dove finisce il registro, finisce l’albero.',
	explainUncertain: 'Una freccia gialla con le estremità tratteggiate è un passaggio che il dizionario indica come incerto.',
	explainFolded: 'Una linea punteggiata indica passaggi chiusi, o altre parole delle tue lingue che condividono una forma. Aprila per vederle.',
	explainRoot: 'La forma con l’ombra in alto è la più antica registrata dal dizionario.',
	explainSource: 'Le etimologie vengono dal Wikizionario inglese (CC BY-SA), letto tramite kaikki.org. Le parole italiane che lì non ne hanno possono prenderla dal vocabolario di Ottorino Pianigiani del 1907 (pubblico dominio), con l’indicazione «Pianigiani, 1907».',
	kinds: {
		inh: { label: 'ereditato', about: 'Passato all’interno della stessa linea di una lingua, di generazione in generazione, cambiando lentamente nel parlato.', example: 'Il persiano میوه (frutto), ereditato dal medio persiano myʿk.' },
		bor: { label: 'prestito', about: 'Preso da un’altra lingua mentre la si parlava, di solito adattandone il suono.', example: 'Il persiano کتاب (libro), prestito dall’arabo كِتَاب.' },
		lbor: { label: 'prestito dotto', about: 'Preso di proposito da una lingua classica o scritta, come il latino o l’arabo classico, spesso da studiosi.', example: 'L’inglese “dental”, prestito dotto dal latino.' },
		calque: { label: 'calco', about: 'Tradotto parte per parte da una parola di un’altra lingua: è passato il significato, non il suono.', example: 'Grattacielo, calco dell’inglese skyscraper.' },
		formed: { label: 'formato', about: 'Creato nella lingua da altre parole o parti: un prefisso, un suffisso o due parole unite.', example: 'L’arabo شَجَرَة (un albero), da شَجَر (alberi) e la desinenza ـَة.' },
		short: { label: 'accorciato o fuso', about: 'Ridotto da una parola più lunga, ricavato a ritroso, o fatto fondendo due parole.', example: 'L’inglese “brunch”, fusione di breakfast e lunch.' },
		der: { label: 'derivato', about: 'Viene da questa forma; il dizionario non dice più precisamente come.', example: 'L’arabo خَلِيفَة (successore), derivato dal verbo خَلَفَ.' },
		root: { label: 'radice', about: 'Le consonanti su cui si costruisce una famiglia di parole arabe; gli schemi di vocali intorno formano ogni parola.', example: 'كِتَاب, كَاتِب e مَكْتَب vengono tutte dalla radice ك ت ب.' },
		infl: { label: 'influenzato da', about: 'Plasmato da questa forma nel suono o nel significato, senza derivarne direttamente.', example: 'Una parola la cui grafia è cambiata per somigliare a una parola affine.' },
		form: { label: 'forma di', about: 'Il dizionario elenca questa parola tra le forme della successiva: il femminile, il plurale, un’altra grafia.', example: 'L’arabo رَئِيسَة, forma di رَئِيس.' }
	}
};

const fa: EtymologyText = {
	addKindEty: 'ریشهٔ واژه',
	etyTitle: 'ریشهٔ {w}',
	etyPick: 'ریشهٔ کدام واژه؟',
	etyLoading: 'در حال خواندن ریشه…',
	etyNone: 'فرهنگ هیچ صورت کهن‌تری برای {w} ثبت نکرده است.',
	etyFailed: 'ریشهٔ واژه بارگیری نشد. برای تلاش دوباره، دوباره فشار دهید.',
	etyNoData: 'ریشهٔ واژه‌ها هنوز در این نسخه از داده‌ها نیست.',
	etyOf: '{w} ({l})',
	etyMore: '{n} واژهٔ دیگر در زبان‌های شما',
	etySkip: 'نمایش {n} گام تا {w}',
	etyShowTree: 'نمایش ریشهٔ {w}',
	etyFold: 'بستن گام‌های پیش از {w}',
	etyUnfold: 'نمایش {n} گام کهن‌تر',
	etyUncertain: 'نامطمئن',
	etyArrow: 'پیکان از {a} به {b}',
	etyArrowHelp: 'سر پیکان را بکشید تا جدا شود، سپس آن را روی صورت دیگری رها کنید تا وصل شود. کلیدهای جهت آن را جابه‌جا می‌کنند، Enter آن را به نزدیک‌ترین صورت وصل می‌کند و Delete آن را حذف می‌کند.',
	etyDetached: 'پیکان جدا شد. آن را روی یک صورت رها کنید تا دوباره وصل شود.',
	etyJoined: 'پیکان به {w} وصل شد.',
	etyDeleteArrow: 'حذف این پیکان',
	etyArrowDeleted: 'پیکان حذف شد.',
	etyReset: 'برگرداندن پیکان‌ها',
	etyResetDone: 'پیکان‌ها همان‌طور که در فرهنگ است برگشتند.',
	etyResize: 'تغییر اندازهٔ ریشهٔ {w}',
	etySave: 'ذخیرهٔ این ریشه',
	etyRoot: 'کهن‌ترین صورت شناخته',
	etyWhich: 'ریشهٔ {n} از {m}',
	etyFrom: 'منبع: ویکی‌واژهٔ انگلیسی از راه kaikki.org. فقط گام‌هایی که فرهنگ ثبت کرده نشان داده می‌شوند.',
	etyNoMeaning: 'معنایی یافت نشد',
	etyMoreMeanings: (n) => `+${n} معنای دیگر`,
	etyCameFrom: 'آمده از',
	etyWentTo: 'رفته به',
	etySourceEntry: 'ویکی\u200cواژه، مدخل {w} ({l}).',
	etySourceEarlier: 'گام\u200cهای پیش از آن از مدخل خود آن صورت آمده\u200cاند.',
	etyLicense: 'CC BY-SA 4.0',
	etyOpenWikt: 'باز کردن در ویکی\u200cواژه',
	etyCloseCard: 'بستن کارت',
	etyOpenCard: 'جزئیات {w}',
	etyUnfoldAt: 'نمایش گام\u200cهای پیش از {w}',
	etyMovedHere: 'منبع',
	explainTitle: 'واژه چگونه از گامی به گام دیگر می‌رود',
	explainIntro: 'هر پیکان در درخت ریشه نشان می‌دهد واژه چگونه از صورت پیش از خود آمده است. درخت فقط آنچه را فرهنگ ثبت کرده نشان می‌دهد؛ جایی که ثبت فرهنگ تمام شود، درخت هم تمام می‌شود.',
	explainUncertain: 'پیکان زرد با دو سر خط‌چین گامی است که فرهنگ آن را نامطمئن دانسته است.',
	explainFolded: 'خط نقطه‌چین نشانهٔ گام‌های بسته است، یا واژه‌های دیگری از زبان‌های شما که در یک صورت شریک‌اند. بازش کنید تا آن‌ها را ببینید.',
	explainRoot: 'صورتِ سایه‌دار در بالا کهن‌ترین صورتی است که فرهنگ ثبت کرده است.',
	explainSource: 'ریشه‌ها از ویکی‌واژهٔ انگلیسی (CC BY-SA) و از راه kaikki.org آمده‌اند. واژه‌های ایتالیایی‌ای که آنجا ریشه ندارند شاید آن را از فرهنگ اوتورینو پیانیجانی (۱۹۰۷، مالکیت عمومی) بگیرند، با نشان «Pianigiani, 1907».',
	kinds: {
		inh: { label: 'میراثی', about: 'درون همان رشتهٔ زبان، نسل به نسل رسیده و در گفتار کم‌کم دگرگون شده است.', example: 'میوه، میراثی از فارسی میانه myʿk.' },
		bor: { label: 'وام‌واژه', about: 'در هنگام گفتار از زبانی دیگر گرفته شده و معمولاً آوایش با زبان تازه سازگار شده است.', example: 'کتاب، وام‌گرفته از عربی كِتَاب.' },
		lbor: { label: 'وام عالمانه', about: 'آگاهانه از زبانی کلاسیک یا نوشتاری مانند لاتین یا عربی کلاسیک گرفته شده، اغلب به دست دانشمندان.', example: 'dental انگلیسی، وام عالمانه از لاتین.' },
		calque: { label: 'گرته‌برداری', about: 'جزء به جزء از واژه‌ای در زبان دیگر ترجمه شده؛ معنا آمده ولی آوا نه.', example: 'آسمان‌خراش، گرته‌برداری از skyscraper انگلیسی.' },
		formed: { label: 'ساخته‌شده', about: 'درون زبان از واژه‌ها یا جزءهای دیگر ساخته شده: پیشوند، پسوند یا دو واژهٔ پیوسته.', example: 'شَجَرَة عربی (یک درخت)، ساخته از شَجَر و پایانهٔ ـَة.' },
		short: { label: 'کوتاه‌شده یا آمیخته', about: 'از واژه‌ای بلندتر کوتاه شده، وارونه از آن ساخته شده، یا از آمیختن دو واژه پدید آمده است.', example: 'brunch انگلیسی، آمیخته از breakfast و lunch.' },
		der: { label: 'برگرفته', about: 'از این صورت آمده است؛ فرهنگ دقیق‌تر نمی‌گوید چگونه.', example: 'خَلِيفَة عربی، برگرفته از فعل خَلَفَ.' },
		root: { label: 'ریشه', about: 'همخوان‌هایی که خانواده‌ای از واژه‌های عربی بر آن‌ها بنا می‌شود؛ وزن‌های واکه‌ای پیرامونشان هر واژه را می‌سازند.', example: 'كِتَاب، كَاتِب و مَكْتَب همه از ریشهٔ ك ت ب‌اند.' },
		infl: { label: 'اثرپذیرفته از', about: 'آوا یا معنایش از این صورت اثر گرفته، بی‌آنکه مستقیم از آن آمده باشد.', example: 'واژه‌ای که املایش تغییر کرده تا به واژه‌ای خویشاوند شبیه شود.' },
		form: { label: 'صورتی از', about: 'واژه‌نامه این واژه را میان صورت‌های واژهٔ بعدی می‌آورد: مؤنث، جمع یا املایی دیگر.', example: 'رَئِيسَة عربی، صورتی از رَئِيس.' }
	}
};

export const ETYMOLOGY_TEXT: Record<Locale, EtymologyText> = { ar, en, it, fa };
