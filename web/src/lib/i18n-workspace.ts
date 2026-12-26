import type { Locale } from './i18n';
import type { MarkerKind, MarkerText } from './markers';

/** Interface text for the Canvas and Saved screens, Advanced settings and the quick-access group. */
export interface Workspace {
	navCanvas: string;
	navSaved: string;
	canvasTitle: string;
	canvasHelp: string;
	chooseAdd: string;
	addWhat: string;
	addKindWord: string;
	addKindAcross: string;
	addKindMeaning: string;
	addKindNote: string;
	addKindSquare: string;
	addKindCircle: string;
	addKindLine: string;
	placeHint: string;
	placeCancel: string;
	note: string;
	notePlaceholder: string;
	shapeSquare: string;
	shapeCircle: string;
	shapeLine: string;
	moveItem: string;
	resizeItem: string;
	removeItem: string;
	/** A card on the canvas: its name among the other things there, and its cross. */
	cardOf: string;
	removeCard: string;
	ctxOptions: string;
	ctxAddHere: string;
	ctxDetails: string;
	goTo: string;
	unlinkOne: string;
	saveGroup: string;
	rootTitle: string;
	rootFrom: string;
	rootWords: string;
	rootPossible: string;
	rootPossibleNote: string;
	rootWeak: string;
	analyzerMark: string;
	aiRootMark: string;
	rootSource: string;
	showRoot: string;
	rootNone: string;
	lineEnd: string;
	itemAdded: string;
	itemRemoved: string;
	saveCanvas: string;
	saveDiagram: string;
	savedIt: string;
	saveWord: string;
	saveMeaning: string;
	savedTitle: string;
	savedIntro: string;
	tabDiagrams: string;
	tabElements: string;
	tabEtymologies: string;
	tabCanvases: string;
	savedEmpty: string;
	etymologiesEmpty: string;
	sortBy: string;
	sortNewest: string;
	sortName: string;
	sortKind: string;
	kindWord: string;
	kindMeaning: string;
	kindAcross: string;
	removeSaved: string;
	renameSaved: string;
	newName: string;
	addItemToStudy: string;
	savedAt: string;
	advanced: string;
	advancedTitle: string;
	tabAccount: string;
	tabLicensing: string;
	tabPreferences: string;
	tabCustomization: string;
	accountText: string;
	accountLocal: string;
	licensingData: string;
	licensingMore: string;
	ipaUnder: string;
	ipaUnderHelp: string;
	hideOld: string;
	hideOldHelp: string;
	compactEty: string;
	compactEtyHelp: string;
	showOriginal: string;
	showOriginalHelp: string;
	fullTrees: string;
	fullTreesHelp: string;
	bubbles: string;
	bubblesHelp: string;
	hideOffensive: string;
	hideOffensiveHelp: string;
	allStepMeanings: string;
	allStepMeaningsHelp: string;
	edgePointers: string;
	edgePointersHelp: string;
	markHelp: string;
	markHelpHelp: string;
	/** The look choices in the settings: each one's name, help and the names of its choices. */
	look: Record<'buttonWords' | 'navLevel' | 'quickWords' | 'quickPlace' | 'darkShade' | 'lightShade' | 'palette' | 'font', { name: string; help: string; values: Record<string, string> }>;
	lookTitle: string;
	filterModeLabel: string;
	accessTitle: string;
	readAloud: string;
	readAloudHelp: string;
	voiceInput: string;
	voiceInputHelp: string;
	speakIt: string;
	speakInto: string;
	listening: string;
	noSpeech: string;
	filterOnly: string;
	creditsTitle: string;
	creditsIntro: string;
	creditsBack: string;
	creditsData: string;
	creditsPlanned: string;
	creditsFonts: string;
	creditsSoftware: string;
	creditsTexts: string;
	creditsTextsIntro: string;
	creditsDataLicense: string;
	creditsLink: string;
	targetAsk: string;
	filterByHide: string;
	filterHide: string;
	/** Each marker's name and card line (src/lib/markers.ts). */
	markers: Record<MarkerKind, MarkerText>;
	/** Link on a card that shows the wording a translation came from. */
	showOriginalWording: string;
	showTranslation: string;
	/** Under the original wording on a card: "Original wording (English)". */
	originalIn: string;
	/** The canvas key of the markers in use. */
	markerKey: string;
	fullOnData: string;
	fullOnDataHelp: string;
	addToScreen: string;
	onScreen: string;
	quickGroup: string;
	addedHint: string;
	gotIt: string;
	wiktionary: string;
	skipToAdd: string;
}

const en: Workspace = {
	navCanvas: 'Study board',
	navSaved: 'Saved',
	canvasTitle: 'Study board',
	canvasHelp: 'Put words, translated words, meanings, notes and shapes anywhere on one study board.',
	chooseAdd: 'Choose what to add',
	addWhat: 'Add to the study board',
	addKindWord: 'Word',
	addKindAcross: 'Translate a word',
	addKindMeaning: 'Words for a meaning',
	addKindNote: 'Note',
	addKindSquare: 'Square',
	addKindCircle: 'Circle',
	addKindLine: 'Line',
	placeHint: 'Click where it should go, or press Enter for the middle.',
	placeCancel: 'Cancel',
	note: 'Note',
	notePlaceholder: 'Write a note',
	shapeSquare: 'square',
	shapeCircle: 'circle',
	shapeLine: 'line',
	moveItem: 'Move {a}',
	resizeItem: 'Size of {a}',
	removeItem: 'Remove {a}',
	cardOf: '{a} (card)',
	removeCard: 'Delete the card of {a}',
	ctxOptions: 'Options',
	ctxAddHere: 'Add here',
	ctxDetails: 'Show details',
	goTo: 'Go to {a}',
	unlinkOne: 'Unlink {a}',
	saveGroup: 'Save the linked group',
	rootTitle: 'Root {r}',
	rootFrom: '{w} isn’t in the dictionaries yet. The analyzer reads it as the pattern {p} of this root.',
	rootWords: 'Words from this root',
	rootPossible: 'Possible patterns, not confirmed',
	rootPossibleNote: 'Made by rule. No dictionary or analyzer has a word in these patterns yet, so they have no meaning.',
	rootWeak: 'This root has a weak letter (و ي ا ء), which changes in ways the rule can’t show, so no possible patterns are listed.',
	analyzerMark: 'analyzer',
	aiRootMark: 'AI',
	rootSource: 'Roots, patterns and words marked “analyzer” come from CAMeL Lab’s morphological analyzer or are read from the word’s shape, not from a dictionary. Two AI models agreed on roots marked “AI”.',
	showRoot: 'Root {r}',
	rootNone: 'No words from this root yet.',
	lineEnd: 'End of the {a}',
	itemAdded: '{a} added.',
	itemRemoved: '{a} removed.',
	saveCanvas: 'Save this study board',
	saveDiagram: 'Save this diagram',
	savedIt: 'Saved. Find it on the Saved screen.',
	saveWord: 'Save word',
	saveMeaning: 'Save meaning',
	savedTitle: 'Saved',
	savedIntro: 'What you saved on this device. Open one to go back to it.',
	tabDiagrams: 'Diagrams',
	tabElements: 'Elements',
	tabEtymologies: 'Etymologies',
	tabCanvases: 'Study boards',
	savedEmpty: 'Nothing saved here yet.',
	etymologiesEmpty: 'Etymologies you save will be listed here.',
	sortBy: 'Sort by',
	sortNewest: 'Newest first',
	sortName: 'Name',
	sortKind: 'Kind',
	kindWord: 'Word',
	kindMeaning: 'Meaning',
	kindAcross: 'Translated word',
	removeSaved: 'Remove {a}',
	renameSaved: 'Rename {a}',
	newName: 'New name',
	addItemToStudy: 'Add {a} to the study board',
	savedAt: 'Saved {a}',
	advanced: 'Advanced settings',
	advancedTitle: 'Advanced settings',
	tabAccount: 'Account',
	tabLicensing: 'Licensing',
	tabPreferences: 'Preferences',
	tabCustomization: 'Customization',
	accountText: 'Accounts come later: first a private sync code to carry your saves between devices, then signing in with Google.',
	accountLocal: 'Until then, what you save stays on this device.',
	licensingData: 'The word data is shared under CC BY-SA 4.0. It is built from Wiktionary (CC BY-SA 4.0), Princeton WordNet, Arabic WordNet (CC BY-SA 3.0), MultiWordNet (CC BY 3.0), ItalWordNet (ODC-BY), Persian WordNet, Wikidata (CC0) and Tatoeba (CC BY 2.0 FR).',
	licensingMore: 'Each source and its license is listed on the About page.',
	ipaUnder: 'IPA under each word',
	ipaUnderHelp: 'Shows the pronunciation in small text under the word in its circle.',
	hideOld: 'Hide old and dead meanings',
	hideOldHelp: 'Leaves out meanings marked old or dead in every diagram.',
	compactEty: 'Compact etymology cards',
	compactEtyHelp: 'Shows etymologies as the earlier top-to-bottom cards instead of circles laid out sideways.',
	showOriginal: 'Always show the original wording',
	showOriginalHelp: 'Shows meanings in the dictionary’s own language instead of a machine translation.',
	fullTrees: 'Open etymology trees in full',
	fullTreesHelp: 'Shows every step of every branch. Otherwise a branch shows only the word it reaches, with “…” for the steps between.',
	bubbles: 'Meaning bubbles',
	bubblesHelp: 'Groups a word’s meanings in bubbles under the headings its dictionary gives them.',
	hideOffensive: 'Hide offensive words',
	hideOffensiveHelp: 'Leaves out meanings that a dictionary marks offensive, vulgar or derogatory. In a saved item that is open they are covered instead, and a press shows them.',
	allStepMeanings: 'All meanings on etymology steps',
	allStepMeaningsHelp: 'Each step of an etymology lists all its meanings instead of the first two.',
	edgePointers: 'Pointers to things out of view',
	edgePointersHelp: 'Arrows on the edge of the canvas point to words, trees and notes you can’t see; press one to go there.',
	markHelp: 'Explain machine translations when pointed at',
	markHelpHelp: 'Pointing at a meaning with a letter in a circle says that a machine translated it. The letter stays either way.',
	lookTitle: "Look",
	accessTitle: "Accessibility",
	readAloud: "Read aloud",
	readAloudHelp: "A speaker button beside words and meanings reads them aloud with your device’s voices.",
	voiceInput: "Speak to search",
	voiceInputHelp: "A microphone button in word search boxes. Some browsers send what you say to their maker’s service to turn it into text.",
	speakIt: "Read aloud",
	speakInto: "Speak to search",
	listening: "Listening…",
	noSpeech: "This browser can’t do this. Chrome, Edge and Safari can.",
	filterModeLabel: "What the picked tags do",
	filterOnly: "Show only these",
	creditsTitle: "Credits",
	creditsIntro: "Every source of words, meanings, pronunciations, examples and etymologies in the app, with its license. Each meaning also names its own source on its card. The list is kept in English, as the sources name themselves.",
	creditsBack: "Back to About",
	creditsData: "Data",
	creditsPlanned: "Planned, not yet used",
	creditsFonts: "Fonts",
	creditsSoftware: "Software",
	creditsTexts: "License texts",
	creditsTextsIntro: "The license texts and notices that the fonts, software and word lists inside the app ask to be kept, in their own language.",
	creditsDataLicense: "The words and meanings were selected from the sources above, rearranged and linked. The resulting word data is shared under",
	creditsLink: "All sources and licenses",
	targetAsk: "Translate {a} into:",
	filterByHide: "Hide meanings with these tags",
	filterHide: "Hide these",
	look: {
		buttonWords: { name: "Button names", help: "How much the buttons at the top right of the canvas say.", values: {"full": "All names", "some": "Some names", "none": "Icons only"} },
		navLevel: { name: "Zoom buttons", help: "The zoom and recenter buttons at the bottom right.", values: {"full": "With zoom level", "some": "Small", "none": "Hidden"} },
		quickWords: { name: "Names of the controls on the canvas", help: "How much the options you put on the canvas say.", values: {"full": "All names", "some": "Names of those switched on", "none": "Icons only"} },
		quickPlace: { name: "Place of the controls on the canvas", help: "Where the options you put on the canvas sit.", values: {"corner": "Bottom right", "center": "Bottom center"} },
		darkShade: { name: "Dark theme shade", help: "The background when the dark theme is on.", values: {"gray": "Gray", "dark": "Dark", "black": "Black"} },
		lightShade: { name: "Light theme shade", help: "The background when the light theme is on.", values: {"soft": "Soft gray", "white": "Off-white", "bright": "White"} },
		palette: { name: "Colors", help: "Colors that stay easy to tell apart with color blindness.", values: {"standard": "Standard", "redgreen": "Red-green safe", "blueyellow": "Blue-yellow safe"} },
		font: { name: "Font", help: "The letters of the whole app, in every language.", values: {"standard": "Standard", "sans": "Sans", "classic": "Classic", "readable": "Easy to read"} },
	},
	markers: { mt: { label: 'machine translated', card: 'Machine translated' } },
	showOriginalWording: 'Show the original wording',
	showTranslation: 'Show the translation',
	originalIn: 'Original wording ({l})',
	markerKey: 'Marks',
	fullOnData: 'Download whole dictionaries on mobile data',
	fullOnDataHelp: 'Otherwise whole dictionaries wait for Wi-Fi where the device says it is on mobile data.',
	addToScreen: 'Add to the screen',
	onScreen: 'On the screen',
	quickGroup: 'Quick settings',
	addedHint: '“{a}” is now on the canvas. Point at it and press × to take it off.',
	gotIt: 'Got it',
	wiktionary: 'Wiktionary',
	skipToAdd: 'Skip to adding a word'
};

const ar: Workspace = {
	navCanvas: 'لوحة الدراسة',
	navSaved: 'المحفوظات',
	canvasTitle: 'لوحة الدراسة',
	canvasHelp: 'ضع الكلمات والكلمات المترجمة والمعاني والملاحظات والأشكال في أي مكان على لوحة دراسة واحدة.',
	chooseAdd: 'اختر ما تضيفه',
	addWhat: 'أضف إلى لوحة الدراسة',
	addKindWord: 'كلمة',
	addKindAcross: 'ترجم كلمة',
	addKindMeaning: 'كلمات لمعنى واحد',
	addKindNote: 'ملاحظة',
	addKindSquare: 'مربع',
	addKindCircle: 'دائرة',
	addKindLine: 'خط',
	placeHint: 'انقر حيث تريد وضعه، أو اضغط Enter لوضعه في الوسط.',
	placeCancel: 'إلغاء',
	note: 'ملاحظة',
	notePlaceholder: 'اكتب ملاحظة',
	shapeSquare: 'المربع',
	shapeCircle: 'الدائرة',
	shapeLine: 'الخط',
	moveItem: 'حرّك {a}',
	resizeItem: 'حجم {a}',
	removeItem: 'أزل {a}',
	cardOf: 'بطاقة {a}',
	removeCard: 'احذف بطاقة {a}',
	ctxOptions: 'خيارات',
	ctxAddHere: 'أضف هنا',
	ctxDetails: 'اعرض التفاصيل',
	goTo: 'انتقل إلى {a}',
	unlinkOne: 'افصل {a}',
	saveGroup: 'احفظ المجموعة المرتبطة',
	rootTitle: 'الجذر {r}',
	rootFrom: '{w} ليست في المعاجم بعد. يقرؤها المحلل على وزن {p} من هذا الجذر.',
	rootWords: 'كلمات من هذا الجذر',
	rootPossible: 'أوزان ممكنة غير مؤكدة',
	rootPossibleNote: 'مصوغة بالقاعدة. لا معجم ولا محلل فيه كلمة على هذه الأوزان بعد، فلا معنى لها.',
	rootWeak: 'في هذا الجذر حرف علة (و ي ا ء) يتغير بما لا تظهره القاعدة، فلا تُذكر له أوزان ممكنة.',
	analyzerMark: 'المحلل',
	aiRootMark: 'ذكاء اصطناعي',
	rootSource: 'الجذور والأوزان والكلمات الموسومة «المحلل» من المحلل الصرفي لمختبر CAMeL أو مستخرجة من بنية الكلمة، لا من معجم. والجذور الموسومة «ذكاء اصطناعي» اتفق عليها نموذجان.',
	showRoot: 'الجذر {r}',
	rootNone: 'لا كلمات من هذا الجذر بعد.',
	lineEnd: 'طرف {a}',
	itemAdded: 'أُضيف {a}.',
	itemRemoved: 'أُزيل {a}.',
	saveCanvas: 'احفظ لوحة الدراسة هذه',
	saveDiagram: 'احفظ هذا المخطط',
	savedIt: 'حُفظ. تجده في شاشة المحفوظات.',
	saveWord: 'احفظ الكلمة',
	saveMeaning: 'احفظ المعنى',
	savedTitle: 'المحفوظات',
	savedIntro: 'ما حفظته على هذا الجهاز. افتح أيًّا منها لتعود إليه.',
	tabDiagrams: 'المخططات',
	tabElements: 'العناصر',
	tabEtymologies: 'أصول الكلمات',
	tabCanvases: 'لوحات الدراسة',
	savedEmpty: 'لم يُحفظ هنا شيء بعد.',
	etymologiesEmpty: 'ستظهر هنا أصول الكلمات التي تحفظها.',
	sortBy: 'رتّب حسب',
	sortNewest: 'الأحدث أولًا',
	sortName: 'الاسم',
	sortKind: 'النوع',
	kindWord: 'كلمة',
	kindMeaning: 'معنى',
	kindAcross: 'كلمة مترجمة',
	removeSaved: 'أزل {a}',
	renameSaved: 'أعد تسمية {a}',
	newName: 'الاسم الجديد',
	addItemToStudy: 'أضف {a} إلى لوحة الدراسة',
	savedAt: 'حُفظ {a}',
	advanced: 'إعدادات متقدمة',
	advancedTitle: 'إعدادات متقدمة',
	tabAccount: 'الحساب',
	tabLicensing: 'التراخيص',
	tabPreferences: 'التفضيلات',
	tabCustomization: 'التخصيص',
	accountText: 'الحسابات قادمة لاحقًا: أولًا رمز مزامنة خاص لنقل محفوظاتك بين أجهزتك، ثم تسجيل الدخول بحساب Google.',
	accountLocal: 'وحتى ذلك الحين يبقى ما تحفظه على هذا الجهاز.',
	licensingData: 'بيانات الكلمات منشورة بترخيص CC BY-SA 4.0، ومأخوذة من ويكاموس (CC BY-SA 4.0) وPrinceton WordNet وArabic WordNet (CC BY-SA 3.0) وMultiWordNet (CC BY 3.0) وItalWordNet (ODC-BY) وPersian WordNet وويكي بيانات (CC0) وTatoeba (CC BY 2.0 FR).',
	licensingMore: 'كل مصدر وترخيصه مذكور في صفحة «عن الموقع».',
	ipaUnder: 'النطق الدولي (IPA) تحت كل كلمة',
	ipaUnderHelp: 'يعرض النطق بخط صغير تحت الكلمة داخل دائرتها.',
	hideOld: 'أخفِ المعاني القديمة والمهجورة',
	hideOldHelp: 'يُسقط المعاني الموسومة بأنها قديمة أو مهجورة من كل المخططات.',
	compactEty: 'بطاقات أصل الكلمة المدمجة',
	compactEtyHelp: 'يعرض أصول الكلمات بالبطاقات السابقة من الأعلى إلى الأسفل بدل الدوائر الممتدة أفقيًا.',
	showOriginal: 'اعرض الصياغة الأصلية دائمًا',
	showOriginalHelp: 'يعرض المعاني بلغة القاموس الأصلية بدل الترجمة الآلية.',
	fullTrees: 'افتح أشجار أصول الكلمات كاملة',
	fullTreesHelp: 'يعرض كل خطوة في كل فرع. وإلا فالفرع يعرض الكلمة التي يصل إليها فقط، و«…» مكان الخطوات بينهما.',
	bubbles: 'فقاعات المعاني',
	bubblesHelp: 'يجمع معاني الكلمة في فقاعات تحت العناوين التي يضعها لها القاموس.',
	hideOffensive: 'أخفِ الكلمات المسيئة',
	hideOffensiveHelp: 'يُخفي المعاني التي يصفها القاموس بأنها مسيئة أو بذيئة أو تحقيرية. وفي العنصر المحفوظ المفتوح تُغطّى بدل ذلك، وتظهر بالضغط عليها.',
	allStepMeanings: 'كل المعاني في خطوات أصل الكلمة',
	allStepMeaningsHelp: 'تعرض كل خطوة في أصل الكلمة معانيها كلها بدل أول معنيين.',
	edgePointers: 'مؤشرات إلى ما خارج الشاشة',
	edgePointersHelp: 'أسهم على حافة اللوحة تشير إلى الكلمات والأشجار والملاحظات التي لا تراها؛ اضغط سهمًا لتنتقل إليها.',
	markHelp: 'توضيح الترجمة الآلية عند التأشير',
	markHelpHelp: 'عند التأشير إلى معنى بجانبه حرف في دائرة يظهر أنه مترجم آليًا. يبقى الحرف في الحالتين.',
	lookTitle: "المظهر",
	accessTitle: "إمكانية الوصول",
	readAloud: "القراءة بصوت عالٍ",
	readAloudHelp: "زر سماعة بجانب الكلمات والمعاني يقرؤها بأصوات جهازك.",
	voiceInput: "البحث بالصوت",
	voiceInputHelp: "زر ميكروفون في مربعات البحث عن الكلمات. بعض المتصفحات ترسل ما تقوله إلى خدمة الشركة المصنّعة لتحويله إلى نص.",
	speakIt: "اقرأ بصوت عالٍ",
	speakInto: "ابحث بالصوت",
	listening: "أستمع…",
	noSpeech: "هذا المتصفح لا يدعم هذا. يدعمه كروم وإيدج وسفاري.",
	filterModeLabel: "ما تفعله الوسوم المختارة",
	filterOnly: "اعرض هذه فقط",
	creditsTitle: "المصادر والإسناد",
	creditsIntro: "كل مصدر للكلمات والمعاني والنطق والأمثلة وأصول الكلمات في التطبيق، مع رخصته. وكل معنى يذكر مصدره في بطاقته أيضًا. القائمة بالإنجليزية كما تسمي المصادر نفسها.",
	creditsBack: "العودة إلى «عن الموقع»",
	creditsData: "البيانات",
	creditsPlanned: "مخطط لها، لم تُستعمل بعد",
	creditsFonts: "الخطوط",
	creditsSoftware: "البرمجيات",
	creditsTexts: "نصوص الرخص",
	creditsTextsIntro: "نصوص الرخص والإشعارات التي تطلبها الخطوط والبرمجيات والقوائم المضمّنة في التطبيق، بلغتها الأصلية.",
	creditsDataLicense: "اختيرت الكلمات والمعاني من المصادر أعلاه وأُعيد ترتيبها وربطها، وتُنشر بيانات الكلمات الناتجة بترخيص",
	creditsLink: "كل المصادر والرخص",
	targetAsk: "ترجمة {a} إلى:",
	filterByHide: "أخفِ المعاني التي تحمل هذه الوسوم",
	filterHide: "أخفِ هذه",
	look: {
		buttonWords: { name: "أسماء الأزرار", help: "مقدار ما تعرضه الأزرار أعلى يمين اللوحة من كلمات.", values: {"full": "كل الأسماء", "some": "بعض الأسماء", "none": "أيقونات فقط"} },
		navLevel: { name: "أزرار التكبير", help: "أزرار التكبير والتوسيط أسفل اليمين.", values: {"full": "مع نسبة التكبير", "some": "صغيرة", "none": "مخفية"} },
		quickWords: { name: "أسماء الأدوات على اللوحة", help: "مقدار ما تعرضه الخيارات التي وضعتها على اللوحة من كلمات.", values: {"full": "كل الأسماء", "some": "أسماء المفعّل منها", "none": "أيقونات فقط"} },
		quickPlace: { name: "مكان الأدوات على اللوحة", help: "موضع الخيارات التي وضعتها على اللوحة.", values: {"corner": "أسفل اليمين", "center": "أسفل الوسط"} },
		darkShade: { name: "درجة الوضع الداكن", help: "الخلفية حين يكون الوضع الداكن مفعّلًا.", values: {"gray": "رمادي", "dark": "داكن", "black": "أسود"} },
		lightShade: { name: "درجة الوضع الفاتح", help: "الخلفية حين يكون الوضع الفاتح مفعّلًا.", values: {"soft": "رمادي فاتح", "white": "أبيض مائل", "bright": "أبيض"} },
		palette: { name: "الألوان", help: "ألوان يسهل التمييز بينها مع عمى الألوان.", values: {"standard": "العادية", "redgreen": "مناسبة للأحمر والأخضر", "blueyellow": "مناسبة للأزرق والأصفر"} },
		font: { name: "الخط", help: "حروف التطبيق كله، بكل اللغات.", values: {"standard": "العادي", "sans": "بلا زوائد", "classic": "كلاسيكي", "readable": "سهل القراءة"} },
	},
	markers: { mt: { label: 'مترجم آليًا', card: 'مترجم آليًا' } },
	showOriginalWording: 'اعرض الصياغة الأصلية',
	showTranslation: 'اعرض الترجمة',
	originalIn: 'الصياغة الأصلية ({l})',
	markerKey: 'العلامات',
	fullOnData: 'نزّل المعاجم كاملة على بيانات الجوال',
	fullOnDataHelp: 'وإلا انتظرت المعاجم الكاملة شبكة Wi-Fi حين يذكر الجهاز أنه على بيانات الجوال.',
	addToScreen: 'أضفه إلى الشاشة',
	onScreen: 'على الشاشة',
	quickGroup: 'إعدادات سريعة',
	addedHint: 'صار «{a}» على اللوحة. أشر إليه واضغط × لإزالته.',
	gotIt: 'حسنًا',
	wiktionary: 'ويكاموس',
	skipToAdd: 'انتقل إلى إضافة كلمة'
};

const it: Workspace = {
	navCanvas: 'Lavagna di studio',
	navSaved: 'Salvati',
	canvasTitle: 'Lavagna di studio',
	canvasHelp: 'Metti parole, parole tradotte, significati, note e forme dove vuoi su un’unica lavagna di studio.',
	chooseAdd: 'Scegli cosa aggiungere',
	addWhat: 'Aggiungi alla lavagna di studio',
	addKindWord: 'Parola',
	addKindAcross: 'Traduci una parola',
	addKindMeaning: 'Parole per un significato',
	addKindNote: 'Nota',
	addKindSquare: 'Quadrato',
	addKindCircle: 'Cerchio',
	addKindLine: 'Linea',
	placeHint: 'Fai clic dove deve andare, o premi Invio per il centro.',
	placeCancel: 'Annulla',
	note: 'Nota',
	notePlaceholder: 'Scrivi una nota',
	shapeSquare: 'quadrato',
	shapeCircle: 'cerchio',
	shapeLine: 'linea',
	moveItem: 'Sposta {a}',
	resizeItem: 'Dimensione di {a}',
	removeItem: 'Rimuovi {a}',
	cardOf: '{a} (scheda)',
	removeCard: 'Elimina la scheda di {a}',
	ctxOptions: 'Opzioni',
	ctxAddHere: 'Aggiungi qui',
	ctxDetails: 'Mostra i dettagli',
	goTo: 'Vai a {a}',
	unlinkOne: 'Scollega {a}',
	saveGroup: 'Salva il gruppo collegato',
	rootTitle: 'Radice {r}',
	rootFrom: '{w} non è ancora nei dizionari. L’analizzatore la legge come lo schema {p} di questa radice.',
	rootWords: 'Parole da questa radice',
	rootPossible: 'Schemi possibili, non confermati',
	rootPossibleNote: 'Fatti per regola. Nessun dizionario o analizzatore ha ancora una parola con questi schemi, quindi non hanno significato.',
	rootWeak: 'Questa radice ha una lettera debole (و ي ا ء), che cambia in modi che la regola non mostra, quindi non si elencano schemi possibili.',
	analyzerMark: 'analizzatore',
	aiRootMark: 'IA',
	rootSource: 'Radici, schemi e parole segnati «analizzatore» vengono dall’analizzatore morfologico di CAMeL Lab o sono ricavati dalla forma della parola, non da un dizionario. Sulle radici segnate «IA» concordano due modelli di IA.',
	showRoot: 'Radice {r}',
	rootNone: 'Ancora nessuna parola da questa radice.',
	lineEnd: 'Estremità di {a}',
	itemAdded: '{a} aggiunto.',
	itemRemoved: '{a} rimosso.',
	saveCanvas: 'Salva questa lavagna di studio',
	saveDiagram: 'Salva questo diagramma',
	savedIt: 'Salvato. Lo trovi nella schermata Salvati.',
	saveWord: 'Salva la parola',
	saveMeaning: 'Salva il significato',
	savedTitle: 'Salvati',
	savedIntro: 'Ciò che hai salvato su questo dispositivo. Aprine uno per tornarci.',
	tabDiagrams: 'Diagrammi',
	tabElements: 'Elementi',
	tabEtymologies: 'Etimologie',
	tabCanvases: 'Lavagne di studio',
	savedEmpty: 'Qui non c’è ancora niente.',
	etymologiesEmpty: 'Le etimologie che salvi compariranno qui.',
	sortBy: 'Ordina per',
	sortNewest: 'Più recenti',
	sortName: 'Nome',
	sortKind: 'Tipo',
	kindWord: 'Parola',
	kindMeaning: 'Significato',
	kindAcross: 'Parola tradotta',
	removeSaved: 'Rimuovi {a}',
	renameSaved: 'Rinomina {a}',
	newName: 'Nuovo nome',
	addItemToStudy: 'Aggiungi {a} alla lavagna di studio',
	savedAt: 'Salvato {a}',
	advanced: 'Impostazioni avanzate',
	advancedTitle: 'Impostazioni avanzate',
	tabAccount: 'Account',
	tabLicensing: 'Licenze',
	tabPreferences: 'Preferenze',
	tabCustomization: 'Personalizzazione',
	accountText: 'Gli account arriveranno più avanti: prima un codice di sincronizzazione privato per portare i salvataggi tra i dispositivi, poi l’accesso con Google.',
	accountLocal: 'Fino ad allora, ciò che salvi resta su questo dispositivo.',
	licensingData: 'I dati delle parole sono condivisi con licenza CC BY-SA 4.0 e provengono da Wiktionary (CC BY-SA 4.0), Princeton WordNet, Arabic WordNet (CC BY-SA 3.0), MultiWordNet (CC BY 3.0), ItalWordNet (ODC-BY), Persian WordNet, Wikidata (CC0) e Tatoeba (CC BY 2.0 FR).',
	licensingMore: 'Ogni fonte e la sua licenza sono elencate nella pagina Informazioni.',
	ipaUnder: 'IPA sotto ogni parola',
	ipaUnderHelp: 'Mostra la pronuncia in piccolo sotto la parola nel suo cerchio.',
	hideOld: 'Nascondi i significati antichi e morti',
	hideOldHelp: 'Toglie da ogni diagramma i significati segnati come antichi o morti.',
	compactEty: 'Schede compatte per l’etimologia',
	compactEtyHelp: 'Mostra le etimologie con le schede di prima, dall’alto in basso, invece dei cerchi in orizzontale.',
	showOriginal: 'Mostra sempre la formulazione originale',
	showOriginalHelp: 'Mostra i significati nella lingua del dizionario invece della traduzione automatica.',
	fullTrees: 'Apri gli alberi etimologici per intero',
	fullTreesHelp: 'Mostra ogni passaggio di ogni ramo. Altrimenti un ramo mostra solo la parola a cui arriva, con «…» per i passaggi in mezzo.',
	bubbles: 'Bolle dei significati',
	bubblesHelp: 'Raggruppa i significati di una parola in bolle sotto i titoli che le dà il dizionario.',
	hideOffensive: 'Nascondi le parole offensive',
	hideOffensiveHelp: 'Toglie i significati che un dizionario segna come offensivi, volgari o spregiativi. In un elemento salvato aperto vengono invece coperti, e si mostrano premendoli.',
	allStepMeanings: 'Tutti i significati nei passaggi dell’etimologia',
	allStepMeaningsHelp: 'Ogni passaggio di un’etimologia elenca tutti i suoi significati invece dei primi due.',
	edgePointers: 'Indicatori per ciò che è fuori vista',
	edgePointersHelp: 'Frecce sul bordo della tela indicano parole, alberi e note che non vedi; premine una per andarci.',
	markHelp: 'Spiega le traduzioni automatiche al passaggio',
	markHelpHelp: 'Passando su un significato con una lettera cerchiata si legge che è tradotto automaticamente. La lettera resta comunque.',
	lookTitle: "Aspetto",
	accessTitle: "Accessibilità",
	readAloud: "Leggi ad alta voce",
	readAloudHelp: "Un pulsante con l’altoparlante accanto a parole e significati li legge con le voci del dispositivo.",
	voiceInput: "Cerca con la voce",
	voiceInputHelp: "Un pulsante con il microfono nelle caselle di ricerca. Alcuni browser inviano ciò che dici al servizio del loro produttore per trasformarlo in testo.",
	speakIt: "Leggi ad alta voce",
	speakInto: "Cerca con la voce",
	listening: "In ascolto…",
	noSpeech: "Questo browser non lo supporta. Chrome, Edge e Safari sì.",
	filterModeLabel: "Cosa fanno le etichette scelte",
	filterOnly: "Mostra solo queste",
	creditsTitle: "Crediti",
	creditsIntro: "Tutte le fonti di parole, significati, pronunce, esempi ed etimologie dell’app, con la loro licenza. Ogni significato nomina anche la propria fonte nella sua scheda. L’elenco è in inglese, come le fonti chiamano sé stesse.",
	creditsBack: "Torna a Informazioni",
	creditsData: "Dati",
	creditsPlanned: "Previste, non ancora usate",
	creditsFonts: "Caratteri",
	creditsSoftware: "Software",
	creditsTexts: "Testi delle licenze",
	creditsTextsIntro: "I testi delle licenze e gli avvisi richiesti dai caratteri, dal software e dagli elenchi di parole inclusi nell’app, nella loro lingua.",
	creditsDataLicense: "Parole e significati sono stati scelti dalle fonti qui sopra, riordinati e collegati. I dati risultanti sono condivisi con licenza",
	creditsLink: "Tutte le fonti e le licenze",
	targetAsk: "Tradurre {a} in:",
	filterByHide: "Nascondi i significati con queste etichette",
	filterHide: "Nascondi queste",
	look: {
		buttonWords: { name: "Nomi dei pulsanti", help: "Quanto dicono i pulsanti in alto a destra della tela.", values: {"full": "Tutti i nomi", "some": "Alcuni nomi", "none": "Solo icone"} },
		navLevel: { name: "Pulsanti dello zoom", help: "I pulsanti di zoom e ricentra in basso a destra.", values: {"full": "Con il livello di zoom", "some": "Piccoli", "none": "Nascosti"} },
		quickWords: { name: "Nomi dei comandi sul piano", help: "Quanto dicono le opzioni che hai messo sul piano.", values: {"full": "Tutti i nomi", "some": "I nomi di quelle attive", "none": "Solo icone"} },
		quickPlace: { name: "Posto dei comandi sul piano", help: "Dove stanno le opzioni che hai messo sul piano.", values: {"corner": "In basso a destra", "center": "In basso al centro"} },
		darkShade: { name: "Tonalità del tema scuro", help: "Lo sfondo con il tema scuro.", values: {"gray": "Grigio", "dark": "Scuro", "black": "Nero"} },
		lightShade: { name: "Tonalità del tema chiaro", help: "Lo sfondo con il tema chiaro.", values: {"soft": "Grigio chiaro", "white": "Bianco caldo", "bright": "Bianco"} },
		palette: { name: "Colori", help: "Colori facili da distinguere anche con il daltonismo.", values: {"standard": "Standard", "redgreen": "Adatti a rosso-verde", "blueyellow": "Adatti a blu-giallo"} },
		font: { name: "Carattere", help: "Le lettere di tutta l’app, in ogni lingua.", values: {"standard": "Standard", "sans": "Senza grazie", "classic": "Classico", "readable": "Facile da leggere"} },
	},
	markers: { mt: { label: 'tradotto automaticamente', card: 'Tradotto automaticamente' } },
	showOriginalWording: 'Mostra l’originale',
	showTranslation: 'Mostra la traduzione',
	originalIn: 'Formulazione originale ({l})',
	markerKey: 'Segni',
	fullOnData: 'Scarica i dizionari interi con i dati mobili',
	fullOnDataHelp: 'Altrimenti i dizionari interi aspettano il Wi-Fi quando il dispositivo dice di usare i dati mobili.',
	addToScreen: 'Aggiungi allo schermo',
	onScreen: 'Sullo schermo',
	quickGroup: 'Impostazioni rapide',
	addedHint: '«{a}» è ora sul piano. Passaci sopra e premi × per toglierlo.',
	gotIt: 'Ho capito',
	wiktionary: 'Wiktionary',
	skipToAdd: 'Vai ad aggiungere una parola'
};

const fa: Workspace = {
	navCanvas: 'تختهٔ مطالعه',
	navSaved: 'ذخیره‌ها',
	canvasTitle: 'تختهٔ مطالعه',
	canvasHelp: 'واژه‌ها، واژه‌های ترجمه‌شده، معناها، یادداشت‌ها و شکل‌ها را هر جای یک تختهٔ مطالعه بگذارید.',
	chooseAdd: 'انتخاب کنید چه چیزی افزوده شود',
	addWhat: 'افزودن به تختهٔ مطالعه',
	addKindWord: 'واژه',
	addKindAcross: 'ترجمهٔ یک واژه',
	addKindMeaning: 'واژه‌های یک معنا',
	addKindNote: 'یادداشت',
	addKindSquare: 'مربع',
	addKindCircle: 'دایره',
	addKindLine: 'خط',
	placeHint: 'جایی را که باید برود کلیک کنید، یا Enter را بزنید تا وسط بیاید.',
	placeCancel: 'لغو',
	note: 'یادداشت',
	notePlaceholder: 'یادداشتی بنویسید',
	shapeSquare: 'مربع',
	shapeCircle: 'دایره',
	shapeLine: 'خط',
	moveItem: 'جابه‌جایی {a}',
	resizeItem: 'اندازهٔ {a}',
	removeItem: 'حذف {a}',
	cardOf: 'کارت {a}',
	removeCard: 'حذف کارت {a}',
	ctxOptions: 'گزینه‌ها',
	ctxAddHere: 'افزودن در اینجا',
	ctxDetails: 'نمایش جزئیات',
	goTo: 'رفتن به {a}',
	unlinkOne: 'جدا کردن {a}',
	saveGroup: 'ذخیرهٔ گروه پیوندخورده',
	rootTitle: 'ریشهٔ {r}',
	rootFrom: '{w} هنوز در فرهنگ‌ها نیست. تحلیلگر آن را وزن {p} از این ریشه می‌خواند.',
	rootWords: 'واژه‌های این ریشه',
	rootPossible: 'وزن‌های ممکن، تأییدنشده',
	rootPossibleNote: 'با قاعده ساخته شده‌اند. هنوز هیچ فرهنگ یا تحلیلگری واژه‌ای با این وزن‌ها ندارد، پس معنایی ندارند.',
	rootWeak: 'این ریشه حرف عله (و ي ا ء) دارد که به شکلی تغییر می‌کند که قاعده نشان نمی‌دهد، پس وزن ممکنی فهرست نمی‌شود.',
	analyzerMark: 'تحلیلگر',
	aiRootMark: 'هوش مصنوعی',
	rootSource: 'ریشه‌ها، وزن‌ها و واژه‌های با نشان «تحلیلگر» از تحلیلگر صرفی آزمایشگاه CAMeL می‌آیند یا از ساخت واژه خوانده شده‌اند، نه از فرهنگ لغت. ریشه‌های با نشان «هوش مصنوعی» آن‌هایی‌اند که دو مدل بر آن‌ها توافق دارند.',
	showRoot: 'ریشهٔ {r}',
	rootNone: 'هنوز واژه‌ای از این ریشه نیست.',
	lineEnd: 'سر {a}',
	itemAdded: '{a} افزوده شد.',
	itemRemoved: '{a} حذف شد.',
	saveCanvas: 'ذخیرهٔ این تختهٔ مطالعه',
	saveDiagram: 'ذخیرهٔ این نمودار',
	savedIt: 'ذخیره شد. آن را در صفحهٔ ذخیره‌ها پیدا می‌کنید.',
	saveWord: 'ذخیرهٔ واژه',
	saveMeaning: 'ذخیرهٔ معنا',
	savedTitle: 'ذخیره‌ها',
	savedIntro: 'آنچه روی این دستگاه ذخیره کرده‌اید. هر کدام را باز کنید تا به آن برگردید.',
	tabDiagrams: 'نمودارها',
	tabElements: 'اجزا',
	tabEtymologies: 'ریشه‌شناسی‌ها',
	tabCanvases: 'تخته‌های مطالعه',
	savedEmpty: 'هنوز چیزی اینجا ذخیره نشده.',
	etymologiesEmpty: 'ریشه‌شناسی‌هایی که ذخیره می‌کنید اینجا می‌آیند.',
	sortBy: 'مرتب‌سازی بر پایهٔ',
	sortNewest: 'تازه‌ترین‌ها',
	sortName: 'نام',
	sortKind: 'نوع',
	kindWord: 'واژه',
	kindMeaning: 'معنا',
	kindAcross: 'واژهٔ ترجمه‌شده',
	removeSaved: 'حذف {a}',
	renameSaved: 'تغییر نام {a}',
	newName: 'نام تازه',
	addItemToStudy: 'افزودن {a} به تختهٔ مطالعه',
	savedAt: 'ذخیره در {a}',
	advanced: 'تنظیمات پیشرفته',
	advancedTitle: 'تنظیمات پیشرفته',
	tabAccount: 'حساب',
	tabLicensing: 'مجوزها',
	tabPreferences: 'ترجیحات',
	tabCustomization: 'سفارشی‌سازی',
	accountText: 'حساب‌ها بعداً می‌آیند: نخست یک کد همگام‌سازی خصوصی برای بردن ذخیره‌ها میان دستگاه‌ها، سپس ورود با Google.',
	accountLocal: 'تا آن زمان آنچه ذخیره می‌کنید روی همین دستگاه می‌ماند.',
	licensingData: 'داده‌های واژه‌ها با مجوز CC BY-SA 4.0 منتشر می‌شوند و از ویکی‌واژه (CC BY-SA 4.0)، Princeton WordNet، Arabic WordNet (CC BY-SA 3.0)، MultiWordNet (CC BY 3.0)، ItalWordNet (ODC-BY)، Persian WordNet، ویکی‌داده (CC0) و Tatoeba (CC BY 2.0 FR) آمده‌اند.',
	licensingMore: 'هر منبع و مجوزش در صفحهٔ «درباره» آمده است.',
	ipaUnder: 'آوانگاری (IPA) زیر هر واژه',
	ipaUnderHelp: 'تلفظ را با خط ریز زیر واژه در دایره‌اش نشان می‌دهد.',
	hideOld: 'پنهان کردن معناهای کهنه و منسوخ',
	hideOldHelp: 'معناهایی را که کهنه یا منسوخ نشانه خورده‌اند از همهٔ نمودارها کنار می‌گذارد.',
	compactEty: 'کارت‌های فشردهٔ ریشه‌شناسی',
	compactEtyHelp: 'ریشه‌شناسی را با کارت‌های قبلی از بالا به پایین نشان می‌دهد، به جای دایره‌های افقی.',
	showOriginal: 'همیشه عبارت اصلی را نشان بده',
	showOriginalHelp: 'معناها را به زبان خود فرهنگ نشان می‌دهد، به جای ترجمهٔ ماشینی.',
	fullTrees: 'درخت‌های ریشه‌شناسی را کامل باز کن',
	fullTreesHelp: 'همهٔ گام‌های هر شاخه را نشان می‌دهد. وگرنه شاخه فقط واژه‌ای را که به آن می‌رسد نشان می‌دهد و «…» به جای گام‌های میان.',
	bubbles: 'حباب‌های معنا',
	bubblesHelp: 'معناهای یک واژه را زیر سرعنوان‌هایی که فرهنگ به آن‌ها داده در حباب‌ها گروه می‌کند.',
	hideOffensive: 'واژه‌های توهین‌آمیز را پنهان کن',
	hideOffensiveHelp: 'معناهایی را که فرهنگ توهین‌آمیز، رکیک یا تحقیرآمیز می‌داند کنار می‌گذارد. در مورد ذخیره‌شده‌ای که باز است، به‌جای آن پوشانده می‌شوند و با فشار دادن نمایان می‌شوند.',
	allStepMeanings: 'همهٔ معناها در گام‌های ریشه‌شناسی',
	allStepMeaningsHelp: 'هر گام ریشه‌شناسی همهٔ معناهایش را فهرست می‌کند، نه فقط دو تای اول.',
	edgePointers: 'نشانگرهای چیزهای بیرون از دید',
	edgePointersHelp: 'پیکان‌هایی در لبهٔ بوم به واژه‌ها، درخت‌ها و یادداشت‌هایی که نمی‌بینید اشاره می‌کنند؛ یکی را بزنید تا به آنجا بروید.',
	markHelp: 'توضیح ترجمهٔ ماشینی هنگام اشاره',
	markHelpHelp: 'با اشاره به معنایی که حرفی در دایره دارد، نوشته می‌شود که ماشین آن را ترجمه کرده است. حرف در هر حال می‌ماند.',
	lookTitle: "ظاهر",
	accessTitle: "دسترس‌پذیری",
	readAloud: "خواندن با صدای بلند",
	readAloudHelp: "دکمهٔ بلندگو کنار واژه‌ها و معناها آن‌ها را با صداهای دستگاه شما می‌خواند.",
	voiceInput: "جست‌وجو با صدا",
	voiceInputHelp: "دکمهٔ میکروفون در کادرهای جست‌وجوی واژه. برخی مرورگرها گفته‌های شما را برای تبدیل به متن به سرویس سازندهٔ خود می‌فرستند.",
	speakIt: "با صدای بلند بخوان",
	speakInto: "با صدا جست‌وجو کن",
	listening: "در حال گوش دادن…",
	noSpeech: "این مرورگر این کار را نمی‌کند. کروم، اج و سافاری می‌کنند.",
	filterModeLabel: "کار برچسب‌های انتخاب‌شده",
	filterOnly: "فقط این‌ها را نشان بده",
	creditsTitle: "منابع و اعتبارها",
	creditsIntro: "همهٔ منابع واژه‌ها، معناها، تلفظ‌ها، مثال‌ها و ریشه‌شناسی‌ها در برنامه، با مجوزشان. هر معنا منبع خودش را در کارتش هم نام می‌برد. فهرست به انگلیسی است، همان‌طور که منابع خودشان را می‌نامند.",
	creditsBack: "بازگشت به «درباره»",
	creditsData: "داده‌ها",
	creditsPlanned: "برنامه‌ریزی‌شده، هنوز به کار نرفته",
	creditsFonts: "قلم‌ها",
	creditsSoftware: "نرم‌افزار",
	creditsTexts: "متن مجوزها",
	creditsTextsIntro: "متن مجوزها و یادداشت‌هایی که قلم‌ها، نرم‌افزارها و فهرست‌های واژهٔ درون برنامه خواسته‌اند نگه داشته شود، به زبان خودشان.",
	creditsDataLicense: "واژه‌ها و معناها از منابع بالا برگزیده، بازآرایی و به هم پیوند داده شده‌اند. داده‌های واژگانیِ حاصل با این مجوز منتشر می‌شود:",
	creditsLink: "همهٔ منابع و مجوزها",
	targetAsk: "ترجمهٔ {a} به:",
	filterByHide: "معناهای دارای این برچسب‌ها را پنهان کن",
	filterHide: "این‌ها را پنهان کن",
	look: {
		buttonWords: { name: "نام دکمه‌ها", help: "دکمه‌های بالا سمت راست بوم چقدر نوشته نشان دهند.", values: {"full": "همهٔ نام‌ها", "some": "برخی نام‌ها", "none": "فقط نماد"} },
		navLevel: { name: "دکمه‌های بزرگ‌نمایی", help: "دکمه‌های بزرگ‌نمایی و وسط‌چینی پایین سمت راست.", values: {"full": "با درصد بزرگ‌نمایی", "some": "کوچک", "none": "پنهان"} },
		quickWords: { name: "نام ابزارهای روی بوم", help: "گزینه‌هایی که روی بوم گذاشته‌اید چقدر نوشته نشان دهند.", values: {"full": "همهٔ نام‌ها", "some": "نام گزینه‌های روشن", "none": "فقط نماد"} },
		quickPlace: { name: "جای ابزارهای روی بوم", help: "گزینه‌هایی که روی بوم گذاشته‌اید کجا باشند.", values: {"corner": "پایین سمت راست", "center": "پایین وسط"} },
		darkShade: { name: "تهِ رنگ حالت تیره", help: "پس‌زمینه وقتی حالت تیره روشن است.", values: {"gray": "خاکستری", "dark": "تیره", "black": "سیاه"} },
		lightShade: { name: "تهِ رنگ حالت روشن", help: "پس‌زمینه وقتی حالت روشن روشن است.", values: {"soft": "خاکستری روشن", "white": "سفید گرم", "bright": "سفید"} },
		palette: { name: "رنگ‌ها", help: "رنگ‌هایی که با کوررنگی هم از هم جدا می‌مانند.", values: {"standard": "معمولی", "redgreen": "مناسب قرمز و سبز", "blueyellow": "مناسب آبی و زرد"} },
		font: { name: "قلم", help: "حروف کل برنامه، در همهٔ زبان‌ها.", values: {"standard": "معمولی", "sans": "بدون گیره", "classic": "کلاسیک", "readable": "خوانا"} },
	},
	markers: { mt: { label: 'ترجمهٔ ماشینی', card: 'ترجمهٔ ماشینی' } },
	showOriginalWording: 'نمایش عبارت اصلی',
	showTranslation: 'نمایش ترجمه',
	originalIn: 'عبارت اصلی ({l})',
	markerKey: 'نشانه‌ها',
	fullOnData: 'دانلود فرهنگ‌های کامل با اینترنت همراه',
	fullOnDataHelp: 'وگرنه فرهنگ‌های کامل منتظر Wi-Fi می‌مانند وقتی دستگاه می‌گوید روی اینترنت همراه است.',
	addToScreen: 'افزودن به صفحه',
	onScreen: 'روی صفحه',
	quickGroup: 'تنظیمات سریع',
	addedHint: '«{a}» اکنون روی بوم است. نشانگر را رویش ببرید و × را بزنید تا برداشته شود.',
	gotIt: 'باشه',
	wiktionary: 'ویکی‌واژه',
	skipToAdd: 'رفتن به افزودن واژه'
};

export const WORKSPACE: Record<Locale, Workspace> = { ar, en, it, fa };
