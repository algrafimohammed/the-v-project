import type { Locale } from './i18n';
import type { ScreenKey } from './i18n-manual';

/** Interface text of the settings window, the About page and the help pictures. */
export interface LooksText {
	groupWords: string;
	groupEty: string;
	preview: string;
	copyEmail: string;
	copied: string;
	/** The way a meaning takes to the screen, as three steps. */
	from: string;
	flow: [string, string][];
	factWords: string;
	factMeanings: string;
	factLinks: string;
	/** The four sections of the About page as questions, in their order. */
	asks: [string, string, string, string];
	/** "Not dirty", the meaning the four words of the picture share. */
	shared: [string, string];
	help: string;
	contribute: string;
	allWords: string;
	allWordsText: string;
	helpText: string;
	/** What each picture of a screen shows. */
	caps: Record<ScreenKey, string[]>;
	next: string;
	back: string;
	add: string;
	kinds: [string, string, string, string];
	foldParts: [string, string][];
	open: string;
	branchFolded: string;
	olderFolded: string;
	tryTree: string;
	sayOpen: string;
	sayFolded: string;
	sayBranch: string;
	olderSteps: string;
	foldOlder: string;
	unfoldOlder: string;
	foldBranch: string;
	unfoldBranch: string;
	/** Indo-European, Germanic, Old English, Middle English, Latin, Vulgar Latin. */
	old: [string, string, string, string, string, string];
	bubbles: string;
	bubblesIntro: string;
	bubbleParts: [string, string][];
}

const en: LooksText = {
	groupWords: 'Words',
	groupEty: 'Etymologies',
	preview: 'Preview',
	copyEmail: 'Copy the address',
	copied: 'Copied',
	from: 'Where the meanings come from',
	flow: [['Open dictionaries', 'Wiktionary, WordNet, Wikidata and others'], ['Two AI models check', 'A link AI suggests shows only when both agree'], ['Your screen', 'Text a machine translated carries a mark']],
	factWords: 'words',
	factMeanings: 'shared meanings',
	factLinks: 'links between them',
	asks: ['What is it?', 'Where do the meanings come from, and is AI used?', 'May I reuse the words?', 'Does it work for everyone?'],
	shared: ['not', 'dirty'],
	help: 'How to use it',
	contribute: 'Contribute',
	allWords: 'Every word',
	allWordsText: 'Browse the full list, or suggest a missing word.',
	helpText: 'Every screen and symbol, in pictures.',
	caps: {
		compare: ['Add a word.', 'Add another. They overlap where they share a meaning.', 'Drag one away to part them.'],
		across: ['Pick a word and a language.', 'Each circle is one meaning, with its translation.'],
		canvas: ['The arrow picks what to add.', 'Click where it goes.', 'Link things to move them together, then save.'],
		saved: ['Press one to open it.', 'Or add it to a study board.'],
		languages: ['Tick the ones you use.', 'Download one to use it offline.']
	},
	next: 'Next',
	back: 'Back',
	add: 'Add',
	kinds: ['Word', 'Translate a word', 'Etymology', 'Note'],
	foldParts: [['The arrow under a circle', 'folds the older steps before it.'], ['The dashed button', 'holds the folded steps. Press it to bring them back.'], ['Three dots', 'are a folded branch. Press them to open it.'], ['The arrow on a branch', 'folds it back into the dots.']],
	open: 'Open',
	branchFolded: 'A branch folded',
	olderFolded: 'The older steps folded',
	tryTree: 'Try it: press the small arrows, the dots and the dashed button.',
	sayOpen: 'Everything is open. The arrow under hēafod folds the older steps, and the one under capo folds its branch.',
	sayFolded: 'The older steps are folded, and the branch that starts from them goes too. Press the dashed button to bring them back.',
	sayBranch: 'The branch to capo is folded: only the word it reaches stays. Press the dots to open it.',
	olderSteps: 'Show 3 earlier steps',
	foldOlder: 'Fold the older steps',
	unfoldOlder: 'Show the older steps',
	foldBranch: 'Fold the branch to capo',
	unfoldBranch: 'Open the branch to capo',
	old: ['Indo-European', 'Germanic', 'Old English', 'Middle English', 'Latin', 'Vulgar Latin'],
	bubbles: 'Bubbles of meanings',
	bubblesIntro: 'Inside a word’s circle, a bubble gathers meanings that have something in common.',
	bubbleParts: [['The title', 'says what the meanings inside have in common. The dictionary gives it.'], ['The number', 'is how many meanings are inside.'], ['A closed bubble', 'shows only its title and number. Press it or zoom in to open it.']]
};

const ar: LooksText = {
	groupWords: 'الكلمات',
	groupEty: 'أصول الكلمات',
	preview: 'معاينة',
	copyEmail: 'انسخ العنوان',
	copied: 'نُسخ',
	from: 'من أين تأتي المعاني',
	flow: [['معاجم مفتوحة', 'ويكاموس وWordNet وويكي بيانات وغيرها'], ['نموذجان يفحصان', 'لا يظهر رابط يقترحه الذكاء الاصطناعي إلا إذا اتفقا'], ['شاشتك', 'على النص المترجم آليًا علامة']],
	factWords: 'كلمة',
	factMeanings: 'معنى مشترك',
	factLinks: 'رابط بينها',
	asks: ['ما هذا؟', 'من أين تأتي المعاني، وهل يُستعمل الذكاء الاصطناعي؟', 'هل لي أن أعيد استعمال الكلمات؟', 'هل يناسب الجميع؟'],
	shared: ['غير', 'متسخ'],
	help: 'كيف تستعمله',
	contribute: 'ساهم',
	allWords: 'كل الكلمات',
	allWordsText: 'تصفّح القائمة كاملة، أو اقترح كلمة ناقصة.',
	helpText: 'كل الشاشات والرموز بالصور.',
	caps: {
		compare: ['أضف كلمة.', 'أضف أخرى، فتتداخلان حيث تشتركان في معنى.', 'اسحب إحداهما بعيدًا لتفترقا.'],
		across: ['اختر كلمة ولغة.', 'كل دائرة معنًى واحد مع ترجمته.'],
		canvas: ['السهم يختار ما تضيفه.', 'انقر الموضع الذي تريده.', 'اربط الأشياء لتتحرك معًا، ثم احفظ.'],
		saved: ['اضغط عنصرًا لتفتحه.', 'أو أضفه إلى لوحة دراسة.'],
		languages: ['علّم ما تستعمله.', 'نزّل لغة لتستعملها دون إنترنت.']
	},
	next: 'التالي',
	back: 'السابق',
	add: 'أضف',
	kinds: ['كلمة', 'ترجم كلمة', 'أصل كلمة', 'ملاحظة'],
	foldParts: [['السهم تحت الدائرة', 'يطوي الخطوات الأقدم قبلها.'], ['الزر المتقطع الإطار', 'فيه الخطوات المطوية. اضغطه لتعود.'], ['ثلاث نقاط', 'فرع مطوي. اضغطها لتفتحه.'], ['السهم على الفرع', 'يطويه من جديد إلى النقاط.']],
	open: 'مفتوحة',
	branchFolded: 'فرع مطوي',
	olderFolded: 'الخطوات الأقدم مطوية',
	tryTree: 'جرّب: اضغط الأسهم الصغيرة والنقاط والزر المتقطع الإطار.',
	sayOpen: 'كل شيء مفتوح. السهم تحت hēafod يطوي الخطوات الأقدم، والذي تحت capo يطوي فرعه.',
	sayFolded: 'الخطوات الأقدم مطوية، ومعها الفرع الذي يبدأ منها. اضغط الزر المتقطع الإطار لتعود.',
	sayBranch: 'الفرع إلى capo مطوي، ولا تبقى إلا الكلمة التي يصل إليها. اضغط النقاط لتفتحه.',
	olderSteps: 'اعرض ٣ خطوات أقدم',
	foldOlder: 'اطوِ الخطوات الأقدم',
	unfoldOlder: 'اعرض الخطوات الأقدم',
	foldBranch: 'اطوِ الفرع إلى capo',
	unfoldBranch: 'افتح الفرع إلى capo',
	old: ['هندية أوروبية', 'جرمانية', 'إنجليزية قديمة', 'إنجليزية وسطى', 'لاتينية', 'لاتينية عامية'],
	bubbles: 'فقاعات المعاني',
	bubblesIntro: 'داخل دائرة الكلمة، تجمع الفقاعة معاني بينها شيء مشترك.',
	bubbleParts: [['العنوان', 'يقول ما يجمع المعاني في الداخل، وهو من المعجم.'], ['الرقم', 'عدد المعاني في الداخل.'], ['الفقاعة المغلقة', 'تعرض عنوانها وعددها فقط. اضغطها أو قرّب لتفتحها.']]
};

const it: LooksText = {
	groupWords: 'Parole',
	groupEty: 'Etimologie',
	preview: 'Anteprima',
	copyEmail: 'Copia l’indirizzo',
	copied: 'Copiato',
	from: 'Da dove vengono i significati',
	flow: [['Dizionari aperti', 'Wiktionary, WordNet, Wikidata e altri'], ['Due modelli di IA controllano', 'Un collegamento proposto dall’IA compare solo se concordano'], ['Il tuo schermo', 'Il testo tradotto da una macchina ha un segno']],
	factWords: 'parole',
	factMeanings: 'significati condivisi',
	factLinks: 'collegamenti',
	asks: ['Che cos’è?', 'Da dove vengono i significati, e si usa l’IA?', 'Posso riusare le parole?', 'Funziona per tutti?'],
	shared: ['non', 'sporco'],
	help: 'Come si usa',
	contribute: 'Contribuisci',
	allWords: 'Tutte le parole',
	allWordsText: 'Sfoglia l’elenco completo o proponi una parola che manca.',
	helpText: 'Ogni schermata e simbolo, in immagini.',
	caps: {
		compare: ['Aggiungi una parola.', 'Aggiungine un’altra: si sovrappongono dove condividono un significato.', 'Trascinane una lontano per separarle.'],
		across: ['Scegli una parola e una lingua.', 'Ogni cerchio è un significato, con la traduzione.'],
		canvas: ['La freccia sceglie che cosa aggiungere.', 'Fai clic dove va messo.', 'Collega le cose per spostarle insieme, poi salva.'],
		saved: ['Premine uno per aprirlo.', 'Oppure aggiungilo a una lavagna.'],
		languages: ['Spunta quelle che usi.', 'Scaricane una per usarla offline.']
	},
	next: 'Avanti',
	back: 'Indietro',
	add: 'Aggiungi',
	kinds: ['Parola', 'Traduci una parola', 'Etimologia', 'Nota'],
	foldParts: [['La freccia sotto un cerchio', 'chiude i passi più antichi.'], ['Il pulsante tratteggiato', 'contiene i passi chiusi. Premilo per riaprirli.'], ['Tre puntini', 'sono un ramo chiuso. Premili per aprirlo.'], ['La freccia su un ramo', 'lo richiude nei puntini.']],
	open: 'Aperto',
	branchFolded: 'Un ramo chiuso',
	olderFolded: 'I passi più antichi chiusi',
	tryTree: 'Prova: premi le frecce piccole, i puntini e il pulsante tratteggiato.',
	sayOpen: 'È tutto aperto. La freccia sotto hēafod chiude i passi più antichi, quella sotto capo chiude il suo ramo.',
	sayFolded: 'I passi più antichi sono chiusi, e con loro il ramo che ne parte. Premi il pulsante tratteggiato per riaprirli.',
	sayBranch: 'Il ramo verso capo è chiuso: resta solo la parola a cui arriva. Premi i puntini per aprirlo.',
	olderSteps: 'Mostra 3 passi precedenti',
	foldOlder: 'Chiudi i passi più antichi',
	unfoldOlder: 'Mostra i passi più antichi',
	foldBranch: 'Chiudi il ramo verso capo',
	unfoldBranch: 'Apri il ramo verso capo',
	old: ['Indoeuropeo', 'Germanico', 'Inglese antico', 'Medio inglese', 'Latino', 'Latino volgare'],
	bubbles: 'Bolle di significati',
	bubblesIntro: 'Dentro il cerchio di una parola, una bolla riunisce significati che hanno qualcosa in comune.',
	bubbleParts: [['Il titolo', 'dice che cosa hanno in comune i significati all’interno. Lo dà il dizionario.'], ['Il numero', 'è quanti significati contiene.'], ['Una bolla chiusa', 'mostra solo titolo e numero. Premila o ingrandisci per aprirla.']]
};

const fa: LooksText = {
	groupWords: 'واژه‌ها',
	groupEty: 'ریشه‌ها',
	preview: 'پیش‌نمایش',
	copyEmail: 'رونوشت نشانی',
	copied: 'رونوشت شد',
	from: 'معناها از کجا می‌آیند',
	flow: [['فرهنگ‌های آزاد', 'ویکی‌واژه، وردنت، ویکی‌داده و دیگران'], ['دو مدل بررسی می‌کنند', 'پیوند پیشنهادی هوش مصنوعی فقط با توافق هر دو نشان داده می‌شود'], ['صفحهٔ شما', 'متن ترجمهٔ ماشینی نشان دارد']],
	factWords: 'واژه',
	factMeanings: 'معنای مشترک',
	factLinks: 'پیوند میان آن‌ها',
	asks: ['این چیست؟', 'معناها از کجا می‌آیند و آیا هوش مصنوعی به کار می‌رود؟', 'آیا می‌توانم واژه‌ها را به کار ببرم؟', 'آیا برای همه کار می‌کند؟'],
	shared: ['آلوده', 'نیست'],
	help: 'چگونه به کار می‌رود',
	contribute: 'مشارکت',
	allWords: 'همهٔ واژه‌ها',
	allWordsText: 'فهرست کامل را ببینید یا واژه‌ای که نیست پیشنهاد دهید.',
	helpText: 'همهٔ صفحه‌ها و نمادها با تصویر.',
	caps: {
		compare: ['یک واژه بیفزایید.', 'یکی دیگر بیفزایید؛ هر جا هم‌معنا باشند روی هم می‌افتند.', 'یکی را دور بکشید تا از هم جدا شوند.'],
		across: ['یک واژه و یک زبان برگزینید.', 'هر دایره یک معناست با ترجمه‌اش.'],
		canvas: ['پیکان برمی‌گزیند چه بیفزایید.', 'جایی را که می‌خواهید بزنید.', 'چیزها را پیوند دهید تا با هم جابه‌جا شوند، سپس ذخیره کنید.'],
		saved: ['یکی را بزنید تا باز شود.', 'یا آن را به یک تختهٔ مطالعه بیفزایید.'],
		languages: ['زبان‌هایی را که به کار می‌برید علامت بزنید.', 'یکی را بارگیری کنید تا بدون اینترنت کار کند.']
	},
	next: 'بعدی',
	back: 'قبلی',
	add: 'افزودن',
	kinds: ['واژه', 'ترجمهٔ واژه', 'ریشهٔ واژه', 'یادداشت'],
	foldParts: [['پیکان زیر دایره', 'گام‌های کهن‌تر پیش از آن را تا می‌کند.'], ['دکمهٔ خط‌چین', 'گام‌های تاشده را دارد. بزنید تا برگردند.'], ['سه نقطه', 'شاخه‌ای تاشده است. بزنید تا باز شود.'], ['پیکان روی شاخه', 'آن را دوباره به نقطه‌ها برمی‌گرداند.']],
	open: 'باز',
	branchFolded: 'یک شاخهٔ تاشده',
	olderFolded: 'گام‌های کهن‌تر تاشده',
	tryTree: 'امتحان کنید: پیکان‌های کوچک، نقطه‌ها و دکمهٔ خط‌چین را بزنید.',
	sayOpen: 'همه‌چیز باز است. پیکان زیر hēafod گام‌های کهن‌تر را تا می‌کند و پیکان زیر capo شاخه‌اش را.',
	sayFolded: 'گام‌های کهن‌تر و شاخه‌ای که از آن‌ها آغاز می‌شود تا شده‌اند. دکمهٔ خط‌چین را بزنید تا برگردند.',
	sayBranch: 'شاخهٔ capo تا شده و فقط واژهٔ پایانی مانده است. نقطه‌ها را بزنید تا باز شود.',
	olderSteps: 'نمایش ۳ گام پیشین',
	foldOlder: 'گام‌های کهن‌تر را تا کن',
	unfoldOlder: 'گام‌های کهن‌تر را نشان بده',
	foldBranch: 'شاخهٔ capo را تا کن',
	unfoldBranch: 'شاخهٔ capo را باز کن',
	old: ['هندواروپایی', 'ژرمنی', 'انگلیسی باستان', 'انگلیسی میانه', 'لاتین', 'لاتین عامیانه'],
	bubbles: 'حباب‌های معنا',
	bubblesIntro: 'درون دایرهٔ هر واژه، حباب معناهایی را که چیزی مشترک دارند گرد می‌آورد.',
	bubbleParts: [['عنوان', 'می‌گوید معناهای درون چه چیز مشترکی دارند. از فرهنگ لغت است.'], ['عدد', 'شمار معناهای درون است.'], ['حباب بسته', 'فقط عنوان و عددش را نشان می‌دهد. بزنید یا نزدیک شوید تا باز شود.']]
};

export const LOOKS_TEXT: Record<Locale, LooksText> = { en, ar, it, fa };
