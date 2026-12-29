import type { Locale } from './i18n';

/**
 * The manual on the About page, laid out like a board game's: the goal, what lies on the board with numbers
 * on a picture, how each screen is played step by step, and what every symbol means. Parts are listed in
 * the order the pictures number them.
 */
export type SymbolKey =
	| 'link' | 'undo' | 'redo' | 'save' | 'trash' | 'list' | 'sort' | 'add'
	| 'zoom' | 'recenter' | 'pointer'
	| 'move' | 'grip' | 'corner' | 'close' | 'chain' | 'mic' | 'speaker' | 'mark' | 'analyzer'
	| 'download' | 'rename' | 'toBoard'
	| 'fold' | 'folded' | 'heading' | 'turn';
export type ScreenKey = 'compare' | 'across' | 'canvas' | 'saved' | 'languages';

export interface Manual {
	title: string;
	goal: string;
	board: string;
	boardAlt: string;
	parts: [name: string, text: string][];
	screens: string;
	steps: Record<ScreenKey, string[]>;
	tree: string;
	treeIntro: string;
	treeAlt: string;
	treeParts: [name: string, text: string][];
	treeMore: string;
	symbols: string;
	groups: { title: string; keys: SymbolKey[] }[];
	symbol: Record<SymbolKey, [name: string, text: string]>;
	moves: string;
	keys: [press: string, does: string][];
}

const GROUPS: SymbolKey[][] = [
	['link', 'redo', 'undo', 'save', 'trash', 'list', 'sort', 'add'],
	['zoom', 'recenter', 'pointer'],
	['move', 'grip', 'corner', 'close', 'chain', 'mic', 'speaker', 'mark', 'analyzer'],
	['toBoard', 'rename', 'download', 'trash'],
	['heading', 'fold', 'folded', 'turn']
];
const groups = (...titles: string[]) => titles.map((title, i) => ({ title, keys: GROUPS[i] }));

const en: Manual = {
	title: 'How to use it',
	goal: 'The goal: see where words of different languages mean the same thing, and where they part.',
	board: 'What is on the canvas',
	boardAlt: 'Two circles that overlap, with numbers on their parts: the list below names each number.',
	parts: [
		['The word', 'It sits in the middle of its circle. Press it for its card: root, origin, other forms and a link to hear it.'],
		['A meaning', 'Every meaning of the word is written inside its circle. Press one for its tags, its source and the words for it in every language.'],
		['The shared part', 'Meanings that both words have stand where the circles overlap.'],
		['A group of meanings', 'A small circle inside gathers meanings under one heading. Press it or zoom in to open it.'],
		['The language tag', 'Hold its arrows to move the circle. Its × takes the word off.'],
		['The dot on the edge', 'Drag it, or any part of the edge, to resize the circle.']
	],
	screens: 'The screens, step by step',
	steps: {
		compare: [
			'Press Add + and search for a word in any of the four languages.',
			'Add a second word. If the two share meanings, their circles overlap.',
			'Drag a circle onto another to overlap them, or away to part them. A diagram holds up to three words.'
		],
		across: [
			'Press Add +, search for a word, and choose the language to translate it into.',
			'Each ring around the word is one meaning, with the words the other language has for it.'
		],
		canvas: [
			'The arrow beside the add button chooses what to add: a word, a translated word, words for a meaning, an etymology, a note or a shape.',
			'Click where it should go.',
			'An etymology can start from a word, an Arabic root such as ك ت ب, or an older form such as a Latin word.',
			'Link things so that they move and resize together, and save the board to come back to it.'
		],
		saved: [
			'Open a saved item to look at it or change it. Nothing on the other screens changes.',
			'It opens with the settings it was saved with. Your own come back when you leave it.',
			'Add it to the study board you have open, or to a saved one.'
		],
		languages: ['Tick the languages you use, so that they come first in every list.', 'Download a language in full to use it without internet, or remove it.']
	},
	tree: 'Etymology trees',
	treeIntro: 'A tree shows how a word reached its form today, from the oldest form the dictionary records.',
	treeAlt: 'A small tree with numbers on its parts: the list below names each number.',
	treeParts: [
		['The word you asked about', 'Its circle glows.'],
		['A step before it', 'An older form, with its language and meanings. Press it for its card.'],
		['The oldest known form', 'It has a gold background.'],
		['The label on an arrow', 'It says how the word passed on: inherited, borrowed, formed. Press it for what that means.'],
		['A dashed yellow arrow', 'The dictionary marks this step as uncertain.'],
		['Three dots', 'Steps are hidden here. Press them to see the whole way; the small arrow on a circle folds them again.'],
		['A coloured circle with +', 'A word of one of the four languages. The + opens its own tree.']
	],
	treeMore: 'What each label means',
	symbols: 'What each symbol means',
	groups: groups('At the top of the canvas', 'At the edges of the canvas', 'On words, cards and search boxes', 'On Saved and Languages', 'On groups of meanings and etymologies'),
	symbol: {
		link: ['Link', 'Pick things and link them, so that they move and resize together.'],
		undo: ['Undo', 'Takes back the last change.'],
		redo: ['Redo', 'Brings back a change you undid.'],
		save: ['Save', 'Keeps the canvas, word, meaning or tree on the Saved screen. It is filled while nothing has changed since.'],
		trash: ['Garbage can', 'On the canvas it clears everything, and Undo brings it back. On Languages it removes a download.'],
		list: ['List', 'Shows everything on the canvas as lists. Press it again to go back.'],
		sort: ['Sort', 'Shows only the meanings with the tags you pick, or hides them.'],
		add: ['Add', 'Adds a word, or on the study board anything else.'],
		zoom: ['Zoom', 'Closer or farther.'],
		recenter: ['Recenter', 'Fits everything into view.'],
		pointer: ['Pointer', 'Something is out of view in that direction. Press it to go there.'],
		move: ['Four arrows', 'Hold to move the thing it is on.'],
		grip: ['Six dots', 'Hold to move the card.'],
		corner: ['Corner lines', 'Drag to resize the card.'],
		close: ['Cross', 'Takes a card or anything else off the canvas. Undo brings it back.'],
		chain: ['Chain', 'This thing is linked to others. Press it to unlink it.'],
		mic: ['Microphone', 'Say the word instead of typing it. Switched on in the settings.'],
		speaker: ['Speaker', 'Reads it aloud. Switched on in the settings.'],
		mark: ['Letter in a circle', 'Beside a word: a machine translated some of its meanings. Point at a meaning to see whether it is one of them; its card shows the original.'],
		heading: ['Name on a small circle’s rim', 'The meaning that the ones inside belong to: they are finer senses of it. Press it for its card.'],
		fold: ['Arrow on a circle', 'Closes the steps behind that circle into three dots, so that a long tree gets shorter.'],
		folded: ['Dots between two circles', 'A closed part: the steps between are hidden and the oldest form stays in view. Press the dots to open it again.'],
		turn: ['1/3 with arrows', 'The word has several etymologies. The arrows turn to the one before and the one after.'],
		analyzer: ['Dashed “analyzer”', 'A root or pattern worked out by a program, not taken from a dictionary. “AI” in its place: two AI models agreed on the root.'],
		download: ['Download', 'Brings the language to this device; the number is its size.'],
		rename: ['Pencil', 'Renames a saved item.'],
		toBoard: ['Plus in a frame', 'Adds the saved item to a study board.']
	},
	moves: 'Mouse, touch and keys',
	keys: [
		['Drag an empty spot', 'Moves the canvas.'],
		['Scroll or pinch', 'Zooms.'],
		['Double click an empty spot', 'Shows a small + that adds something there.'],
		['Double click a tree', 'Shows what you can do with it: move, save, close.'],
		['Press a word or a meaning', 'Its card joins the canvas and stays until you delete it. Pointing at one only shows the card.'],
		['Right click', 'Shows what you can do with the thing under the pointer.'],
		['Hold a meaning, then drag', 'Moves it inside its own part of the circle. Not on a phone.'],
		['Ctrl + Z, Ctrl + Y', 'Undo and redo.'],
		['Delete', 'Removes what you last pressed.'],
		['Arrow keys on a handle', 'Move or resize without a mouse.'],
		['Escape', 'Closes what is open.']
	]
};

const ar: Manual = {
	title: 'كيف تستعمله',
	goal: 'الهدف: أن ترى أين تتفق كلمات اللغات المختلفة في المعنى وأين تفترق.',
	board: 'ما الذي على اللوحة',
	boardAlt: 'دائرتان متداخلتان على أجزائهما أرقام، والقائمة تحتها تسمّي كل رقم.',
	parts: [
		['الكلمة', 'في وسط دائرتها. اضغطها لترى بطاقتها: الجذر والأصل والصيغ الأخرى ورابط لسماعها.'],
		['المعنى', 'كل معاني الكلمة مكتوبة داخل دائرتها. اضغط معنًى لترى وسومه ومصدره وكلماته في كل اللغات.'],
		['الجزء المشترك', 'المعاني التي تحملها الكلمتان معًا تقف حيث تتداخل الدائرتان.'],
		['مجموعة معانٍ', 'دائرة صغيرة في الداخل تجمع معاني تحت عنوان واحد. اضغطها أو قرّب لتفتحها.'],
		['بطاقة اللغة', 'أمسك أسهمها لتحرّك الدائرة، وعلامة × فيها تزيل الكلمة.'],
		['النقطة على الحافة', 'اسحبها، أو أي موضع من الحافة، لتغيّر حجم الدائرة.']
	],
	screens: 'الشاشات خطوة خطوة',
	steps: {
		compare: [
			'اضغط «أضف +» وابحث عن كلمة في أيٍّ من اللغات الأربع.',
			'أضف كلمة ثانية. إن اشتركت الكلمتان في معانٍ تداخلت دائرتاهما.',
			'اسحب دائرة فوق أخرى لتتداخلا، أو بعيدًا عنها لتفترقا. يتسع الرسم لثلاث كلمات.'
		],
		across: [
			'اضغط «أضف +» وابحث عن كلمة واختر اللغة التي تترجمها إليها.',
			'كل حلقة حول الكلمة معنًى واحد، وفيها كلمات اللغة الأخرى له.'
		],
		canvas: [
			'السهم بجانب زر الإضافة يختار ما تضيفه: كلمة أو كلمة مترجمة أو كلمات لمعنى أو أصل كلمة أو ملاحظة أو شكل.',
			'انقر الموضع الذي تريده فيه.',
			'يبدأ الأصل من كلمة، أو من جذر عربي مثل ك ت ب، أو من صيغة أقدم مثل كلمة لاتينية.',
			'اربط الأشياء لتتحرك ويتغير حجمها معًا، واحفظ اللوحة لتعود إليها.'
		],
		saved: ['افتح عنصرًا محفوظًا لتراه أو تعدّله. لا يتغير شيء في الشاشات الأخرى.', 'يُفتح بالإعدادات التي حُفظ بها، وتعود إعداداتك حين تخرج منه.', 'أضفه إلى لوحة الدراسة المفتوحة الآن أو إلى لوحة محفوظة.'],
		languages: ['علّم اللغات التي تستعملها لتأتي أولًا في كل قائمة.', 'نزّل لغة كاملة لتستعملها دون إنترنت، أو احذفها.']
	},
	tree: 'شجرات أصول الكلمات',
	treeIntro: 'تُظهر الشجرة كيف وصلت الكلمة إلى صيغتها اليوم، بدءًا من أقدم صيغة يذكرها المعجم.',
	treeAlt: 'شجرة صغيرة على أجزائها أرقام، والقائمة تحتها تسمّي كل رقم.',
	treeParts: [
		['الكلمة التي سألت عنها', 'دائرتها متوهجة.'],
		['خطوة قبلها', 'صيغة أقدم مع لغتها ومعانيها. اضغطها لترى بطاقتها.'],
		['أقدم صيغة معروفة', 'خلفيتها ذهبية.'],
		['الكلمة المكتوبة على السهم', 'تقول كيف انتقلت الكلمة: موروثة أو مقترضة أو مركّبة. اضغطها لترى ما يعنيه ذلك.'],
		['سهم أصفر متقطع', 'يذكر المعجم أن هذه الخطوة غير مؤكدة.'],
		['ثلاث نقاط', 'هنا خطوات مخفية. اضغطها لترى الطريق كله، والسهم الصغير على الدائرة يطويها من جديد.'],
		['دائرة ملوّنة عليها +', 'كلمة من إحدى اللغات الأربع، وعلامة + تفتح شجرتها.']
	],
	treeMore: 'معنى كل كلمة على الأسهم',
	symbols: 'معنى كل رمز',
	groups: groups('في أعلى اللوحة', 'على أطراف اللوحة', 'على الكلمات والبطاقات وخانات البحث', 'في المحفوظات واللغات', 'على مجموعات المعاني وأصول الكلمات'),
	symbol: {
		link: ['ربط', 'اختر أشياء واربطها لتتحرك ويتغير حجمها معًا.'],
		undo: ['تراجع', 'يلغي آخر تغيير.'],
		redo: ['إعادة', 'يعيد تغييرًا تراجعت عنه.'],
		save: ['حفظ', 'يحفظ اللوحة أو الكلمة أو المعنى أو الشجرة في المحفوظات. يبقى ممتلئًا ما لم يتغير شيء بعد الحفظ.'],
		trash: ['سلة المهملات', 'على اللوحة تمسح كل شيء، والتراجع يعيده. وفي صفحة اللغات تحذف ما نُزّل.'],
		list: ['قائمة', 'تعرض كل ما على اللوحة قوائم. اضغطها ثانية لتعود.'],
		sort: ['فرز', 'يعرض المعاني ذات الوسوم التي تختارها وحدها، أو يخفيها.'],
		add: ['إضافة', 'يضيف كلمة، وعلى لوحة الدراسة أي شيء آخر.'],
		zoom: ['تقريب وإبعاد', 'أقرب أو أبعد.'],
		recenter: ['توسيط', 'يجعل كل شيء ظاهرًا.'],
		pointer: ['مؤشر', 'هناك شيء خارج الشاشة في هذا الاتجاه. اضغطه لتذهب إليه.'],
		move: ['أربعة أسهم', 'أمسكها لتحرّك ما هي عليه.'],
		grip: ['ست نقاط', 'أمسكها لتحرّك البطاقة.'],
		corner: ['خطوط الزاوية', 'اسحبها لتغيّر حجم البطاقة.'],
		close: ['علامة ×', 'تزيل البطاقة أو أي شيء آخر من اللوحة، ويعيده التراجع.'],
		chain: ['سلسلة', 'هذا الشيء مربوط بغيره. اضغطها لتفكّه.'],
		mic: ['ميكروفون', 'انطق الكلمة بدل كتابتها. يُشغَّل من الإعدادات.'],
		speaker: ['مكبر صوت', 'يقرأ بصوت مسموع. يُشغَّل من الإعدادات.'],
		mark: ['حرف في دائرة', 'بجانب الكلمة: بعض معانيها مترجم آليًا. أشر إلى معنى لتعرف إن كان منها، وبطاقته تعرض الأصل.'],
		heading: ['الاسم على حافة الدائرة الصغيرة', 'المعنى الذي تنتمي إليه المعاني التي بداخلها، فهي معانٍ أدق منه. اضغطه لترى بطاقته.'],
		fold: ['السهم على الدائرة', 'يطوي الخطوات التي وراء تلك الدائرة في ثلاث نقاط، فتقصر الشجرة الطويلة.'],
		folded: ['نقاط بين دائرتين', 'جزء مطوي: الخطوات بينهما مخفية وأقدم صيغة تبقى ظاهرة. اضغط النقاط لتفتحه من جديد.'],
		turn: ['1/3 مع سهمين', 'للكلمة أكثر من أصل. ينتقل السهمان إلى الأصل السابق والتالي.'],
		analyzer: ['«المحلل» بإطار متقطع', 'جذر أو وزن استخرجه برنامج ولم يؤخذ من معجم. وإن ظهر مكانه «ذكاء اصطناعي» فقد اتفق نموذجان على الجذر.'],
		download: ['تنزيل', 'ينزّل اللغة إلى هذا الجهاز، والرقم حجمها.'],
		rename: ['قلم', 'يغيّر اسم عنصر محفوظ.'],
		toBoard: ['زائد في إطار', 'يضيف العنصر المحفوظ إلى لوحة دراسة.']
	},
	moves: 'الفأرة واللمس والمفاتيح',
	keys: [
		['اسحب موضعًا فارغًا', 'يحرّك اللوحة.'],
		['مرّر العجلة أو باعد إصبعيك', 'يقرّب ويبعد.'],
		['انقر مرتين موضعًا فارغًا', 'تظهر علامة + صغيرة تضيف شيئًا هناك.'],
		['انقر الشجرة مرتين', 'يظهر ما يمكنك فعله بها: تحريك وحفظ وإغلاق.'],
		['اضغط كلمة أو معنى', 'تنضم بطاقته إلى اللوحة وتبقى حتى تحذفها. أما التأشير إليه فيعرض البطاقة فقط.'],
		['انقر بالزر الأيمن', 'يظهر ما يمكنك فعله بما تحت المؤشر.'],
		['أمسك معنًى ثم اسحبه', 'ينتقل داخل جزئه من الدائرة. لا يعمل ذلك على الهاتف.'],
		['Ctrl + Z، Ctrl + Y', 'تراجع وإعادة.'],
		['Delete', 'يزيل آخر ما ضغطته.'],
		['مفاتيح الأسهم على مقبض', 'تحرّك أو تغيّر الحجم دون فأرة.'],
		['Escape', 'يغلق ما هو مفتوح.']
	]
};

const it: Manual = {
	title: 'Come si usa',
	goal: 'L’obiettivo: vedere dove le parole di lingue diverse hanno lo stesso significato e dove si separano.',
	board: 'Che cosa c’è sul piano',
	boardAlt: 'Due cerchi sovrapposti con numeri sulle loro parti: l’elenco sotto dà il nome a ogni numero.',
	parts: [
		['La parola', 'Sta al centro del suo cerchio. Premila per la sua scheda: radice, origine, altre forme e un link per ascoltarla.'],
		['Un significato', 'Ogni significato della parola è scritto nel suo cerchio. Premine uno per etichette, fonte e parole in ogni lingua.'],
		['La parte comune', 'I significati che le due parole condividono stanno dove i cerchi si sovrappongono.'],
		['Un gruppo di significati', 'Un cerchio piccolo all’interno raccoglie significati sotto un titolo. Premilo o ingrandisci per aprirlo.'],
		['L’etichetta della lingua', 'Tieni premute le frecce per spostare il cerchio. La × toglie la parola.'],
		['Il punto sul bordo', 'Trascinalo, o trascina un punto qualsiasi del bordo, per ridimensionare il cerchio.']
	],
	screens: 'Le schermate, passo per passo',
	steps: {
		compare: [
			'Premi Aggiungi + e cerca una parola in una delle quattro lingue.',
			'Aggiungi una seconda parola. Se le due condividono significati, i cerchi si sovrappongono.',
			'Trascina un cerchio su un altro per sovrapporli, o lontano per separarli. Un diagramma contiene fino a tre parole.'
		],
		across: [
			'Premi Aggiungi +, cerca una parola e scegli la lingua in cui tradurla.',
			'Ogni anello intorno alla parola è un significato, con le parole che l’altra lingua ha per esso.'
		],
		canvas: [
			'La freccia accanto al pulsante sceglie che cosa aggiungere: una parola, una parola tradotta, parole per un significato, un’etimologia, una nota o una forma.',
			'Fai clic dove deve andare.',
			'Un’etimologia può partire da una parola, da una radice araba come ك ت ب o da una forma più antica, come una parola latina.',
			'Collega le cose perché si spostino e si ridimensionino insieme, e salva la lavagna per ritrovarla.'
		],
		saved: ['Apri un elemento salvato per guardarlo o modificarlo. Le altre schermate non cambiano.', 'Si apre con le impostazioni con cui è stato salvato. Le tue tornano quando esci.', 'Aggiungilo alla lavagna di studio aperta ora o a una salvata.'],
		languages: ['Spunta le lingue che usi, così vengono per prime in ogni elenco.', 'Scarica una lingua intera per usarla senza internet, oppure rimuovila.']
	},
	tree: 'Alberi etimologici',
	treeIntro: 'Un albero mostra come una parola è arrivata alla forma di oggi, dalla forma più antica che il dizionario registra.',
	treeAlt: 'Un piccolo albero con numeri sulle sue parti: l’elenco sotto dà il nome a ogni numero.',
	treeParts: [
		['La parola che hai chiesto', 'Il suo cerchio è luminoso.'],
		['Un passo precedente', 'Una forma più antica, con lingua e significati. Premila per la sua scheda.'],
		['La forma più antica nota', 'Ha lo sfondo dorato.'],
		['L’etichetta su una freccia', 'Dice come è passata la parola: ereditata, presa in prestito, formata. Premila per la spiegazione.'],
		['Una freccia gialla tratteggiata', 'Il dizionario segna questo passo come incerto.'],
		['Tre puntini', 'Qui ci sono passi nascosti. Premili per vedere tutta la strada; la freccina su un cerchio li richiude.'],
		['Un cerchio colorato con +', 'Una parola di una delle quattro lingue. Il + apre il suo albero.']
	],
	treeMore: 'Che cosa vuol dire ogni etichetta',
	symbols: 'Che cosa vuol dire ogni simbolo',
	groups: groups('In alto sul piano', 'Ai bordi del piano', 'Su parole, schede e caselle di ricerca', 'In Salvati e Lingue', 'Sui gruppi di significati e sulle etimologie'),
	symbol: {
		link: ['Collega', 'Scegli delle cose e collegale, così si spostano e si ridimensionano insieme.'],
		undo: ['Annulla', 'Toglie l’ultima modifica.'],
		redo: ['Ripeti', 'Rimette una modifica annullata.'],
		save: ['Salva', 'Tiene il piano, la parola, il significato o l’albero nella schermata Salvati. È pieno finché non cambia nulla.'],
		trash: ['Cestino', 'Sul piano cancella tutto, e Annulla lo riporta. In Lingue rimuove ciò che è scaricato.'],
		list: ['Elenco', 'Mostra tutto ciò che è sul piano come elenchi. Premilo di nuovo per tornare.'],
		sort: ['Ordina', 'Mostra solo i significati con le etichette scelte, oppure li nasconde.'],
		add: ['Aggiungi', 'Aggiunge una parola o, sulla lavagna di studio, qualsiasi altra cosa.'],
		zoom: ['Zoom', 'Più vicino o più lontano.'],
		recenter: ['Ricentra', 'Fa rientrare tutto nella vista.'],
		pointer: ['Puntatore', 'C’è qualcosa fuori vista in quella direzione. Premilo per andarci.'],
		move: ['Quattro frecce', 'Tieni premuto per spostare la cosa su cui si trovano.'],
		grip: ['Sei punti', 'Tieni premuto per spostare la scheda.'],
		corner: ['Linee nell’angolo', 'Trascina per ridimensionare la scheda.'],
		close: ['Croce', 'Toglie una scheda o altro dal piano. Annulla lo riporta.'],
		chain: ['Catena', 'Questa cosa è collegata ad altre. Premila per scollegarla.'],
		mic: ['Microfono', 'Di’ la parola invece di scriverla. Si attiva nelle impostazioni.'],
		speaker: ['Altoparlante', 'Legge ad alta voce. Si attiva nelle impostazioni.'],
		mark: ['Lettera in un cerchio', 'Accanto a una parola: una macchina ha tradotto alcuni dei suoi significati. Passa su un significato per vedere se è uno di quelli; la sua scheda mostra l’originale.'],
		heading: ['Nome sul bordo di un cerchio piccolo', 'Il significato a cui appartengono quelli all’interno, che ne sono sfumature. Premilo per la sua scheda.'],
		fold: ['Freccia su un cerchio', 'Chiude i passaggi dietro quel cerchio in tre puntini, così un albero lungo si accorcia.'],
		folded: ['Puntini tra due cerchi', 'Una parte chiusa: i passaggi in mezzo sono nascosti e la forma più antica resta in vista. Premi i puntini per riaprirla.'],
		turn: ['1/3 con frecce', 'La parola ha più etimologie. Le frecce passano alla precedente e alla successiva.'],
		analyzer: ['«Analizzatore» tratteggiato', 'Una radice o uno schema ricavati da un programma, non da un dizionario. Se al suo posto c’è «IA», due modelli di IA concordano sulla radice.'],
		download: ['Scarica', 'Porta la lingua su questo dispositivo; il numero è la dimensione.'],
		rename: ['Matita', 'Rinomina un elemento salvato.'],
		toBoard: ['Più in una cornice', 'Aggiunge l’elemento salvato a una lavagna di studio.']
	},
	moves: 'Mouse, tocco e tasti',
	keys: [
		['Trascina un punto vuoto', 'Sposta il piano.'],
		['Rotellina o due dita', 'Zoom.'],
		['Doppio clic su un punto vuoto', 'Mostra un piccolo + che aggiunge qualcosa lì.'],
		['Doppio clic su un albero', 'Mostra che cosa puoi farne: sposta, salva, chiudi.'],
		['Premi una parola o un significato', 'La sua scheda si aggiunge al piano e resta finché non la elimini. Passarci sopra la mostra soltanto.'],
		['Clic destro', 'Mostra che cosa puoi fare con la cosa sotto il puntatore.'],
		['Tieni premuto un significato e trascina', 'Lo sposta dentro la sua parte del cerchio.'],
		['Ctrl + Z, Ctrl + Y', 'Annulla e ripeti.'],
		['Canc', 'Toglie l’ultima cosa premuta.'],
		['Frecce su una maniglia', 'Spostano o ridimensionano senza mouse.'],
		['Esc', 'Chiude ciò che è aperto.']
	]
};

const fa: Manual = {
	title: 'چطور از آن استفاده کنیم',
	goal: 'هدف: ببینید واژه‌های زبان‌های گوناگون کجا هم‌معنا هستند و کجا از هم جدا می‌شوند.',
	board: 'روی بوم چه هست',
	boardAlt: 'دو دایرهٔ هم‌پوشان با شماره‌هایی روی بخش‌هایشان؛ فهرست زیر نام هر شماره را می‌گوید.',
	parts: [
		['واژه', 'در میانهٔ دایره‌اش است. آن را بزنید تا کارتش را ببینید: ریشه، خاستگاه، صورت‌های دیگر و پیوند شنیدنش.'],
		['معنا', 'همهٔ معناهای واژه درون دایره‌اش نوشته شده‌اند. یکی را بزنید تا برچسب‌ها، منبع و واژه‌هایش را در همهٔ زبان‌ها ببینید.'],
		['بخش مشترک', 'معناهایی که هر دو واژه دارند جایی‌اند که دایره‌ها هم‌پوشانی دارند.'],
		['گروه معناها', 'دایرهٔ کوچکی در درون، معناهایی را زیر یک عنوان گرد می‌آورد. آن را بزنید یا بزرگ‌نمایی کنید تا باز شود.'],
		['برچسب زبان', 'پیکان‌هایش را نگه دارید تا دایره جابه‌جا شود. × واژه را برمی‌دارد.'],
		['نقطهٔ روی لبه', 'آن را، یا هر جای لبه را، بکشید تا اندازهٔ دایره عوض شود.']
	],
	screens: 'صفحه‌ها، گام به گام',
	steps: {
		compare: [
			'«افزودن +» را بزنید و واژه‌ای را به هر یک از چهار زبان جستجو کنید.',
			'واژهٔ دوم را بیفزایید. اگر معنای مشترک داشته باشند، دایره‌هایشان هم‌پوشانی می‌کنند.',
			'دایره‌ای را روی دیگری بکشید تا هم‌پوشانی کنند، یا دور کنید تا جدا شوند. هر نمودار تا سه واژه جا دارد.'
		],
		across: [
			'«افزودن +» را بزنید، واژه‌ای را جستجو کنید و زبانی را که به آن ترجمه شود برگزینید.',
			'هر حلقهٔ گرد واژه یک معناست، با واژه‌هایی که زبان دیگر برای آن دارد.'
		],
		canvas: [
			'پیکان کنار دکمهٔ افزودن می‌گوید چه بیفزایید: واژه، واژهٔ ترجمه‌شده، واژه‌های یک معنا، ریشه‌شناسی، یادداشت یا شکل.',
			'جایی را که باید برود کلیک کنید.',
			'ریشه‌شناسی می‌تواند از یک واژه، از ریشه‌ای عربی مانند ك ت ب یا از صورتی کهن‌تر مانند واژه‌ای لاتین آغاز شود.',
			'چیزها را به هم پیوند دهید تا با هم جابه‌جا و بزرگ و کوچک شوند، و تخته را ذخیره کنید تا به آن برگردید.'
		],
		saved: ['مورد ذخیره‌شده را باز کنید تا ببینید یا تغییرش دهید. صفحه‌های دیگر عوض نمی‌شوند.', 'با تنظیماتی باز می‌شود که با آن ذخیره شده است و وقتی خارج شوید تنظیمات خودتان برمی‌گردد.', 'آن را به تختهٔ مطالعه‌ای که باز است یا به یک تختهٔ ذخیره‌شده بیفزایید.'],
		languages: ['زبان‌هایی را که به کار می‌برید علامت بزنید تا در هر فهرست اول بیایند.', 'یک زبان را کامل بارگیری کنید تا بی‌اینترنت کار کند، یا آن را حذف کنید.']
	},
	tree: 'درخت‌های ریشه‌شناسی',
	treeIntro: 'درخت نشان می‌دهد واژه چگونه از کهن‌ترین صورتی که فرهنگ ثبت کرده به صورت امروزش رسیده است.',
	treeAlt: 'درختی کوچک با شماره‌هایی روی بخش‌هایش؛ فهرست زیر نام هر شماره را می‌گوید.',
	treeParts: [
		['واژه‌ای که خواسته‌اید', 'دایره‌اش می‌درخشد.'],
		['گامی پیش از آن', 'صورتی کهن‌تر با زبان و معناهایش. آن را بزنید تا کارتش را ببینید.'],
		['کهن‌ترین صورت شناخته‌شده', 'پس‌زمینهٔ طلایی دارد.'],
		['نوشتهٔ روی پیکان', 'می‌گوید واژه چگونه رسیده است: میراثی، وام‌واژه، ساخته‌شده. آن را بزنید تا معنایش را ببینید.'],
		['پیکان زرد خط‌چین', 'فرهنگ این گام را نامطمئن می‌داند.'],
		['سه نقطه', 'اینجا گام‌هایی پنهان است. آن را بزنید تا همهٔ راه را ببینید؛ پیکان کوچک روی دایره دوباره تایشان می‌کند.'],
		['دایرهٔ رنگی با +', 'واژه‌ای از یکی از چهار زبان است و + درخت خودش را باز می‌کند.']
	],
	treeMore: 'معنای هر نوشتهٔ روی پیکان‌ها',
	symbols: 'هر نماد چه معنایی دارد',
	groups: groups('بالای بوم', 'در لبه‌های بوم', 'روی واژه‌ها، کارت‌ها و کادرهای جستجو', 'در ذخیره‌شده‌ها و زبان‌ها', 'روی گروه‌های معنا و ریشه‌شناسی'),
	symbol: {
		link: ['پیوند', 'چند چیز را برگزینید و پیوند دهید تا با هم جابه‌جا و بزرگ و کوچک شوند.'],
		undo: ['برگرداندن', 'آخرین تغییر را پس می‌گیرد.'],
		redo: ['انجام دوباره', 'تغییر پس‌گرفته‌شده را برمی‌گرداند.'],
		save: ['ذخیره', 'بوم، واژه، معنا یا درخت را در صفحهٔ ذخیره‌شده‌ها نگه می‌دارد. تا چیزی عوض نشده پُر می‌ماند.'],
		trash: ['سطل زباله', 'روی بوم همه‌چیز را پاک می‌کند و «برگرداندن» آن را بازمی‌آورد. در زبان‌ها بارگیری را حذف می‌کند.'],
		list: ['فهرست', 'هرچه روی بوم است به صورت فهرست نشان می‌دهد. دوباره بزنید تا برگردید.'],
		sort: ['مرتب‌سازی', 'تنها معناهای دارای برچسب‌های برگزیده را نشان می‌دهد، یا پنهانشان می‌کند.'],
		add: ['افزودن', 'واژه می‌افزاید، و روی تختهٔ مطالعه هر چیز دیگر.'],
		zoom: ['بزرگ‌نمایی', 'نزدیک‌تر یا دورتر.'],
		recenter: ['وسط‌چینی', 'همه‌چیز را در دید می‌آورد.'],
		pointer: ['نشانگر لبه', 'چیزی در آن سو بیرون از دید است. آن را بزنید تا به آنجا بروید.'],
		move: ['چهار پیکان', 'نگه دارید تا آن چیز جابه‌جا شود.'],
		grip: ['شش نقطه', 'نگه دارید تا کارت جابه‌جا شود.'],
		corner: ['خط‌های گوشه', 'بکشید تا اندازهٔ کارت عوض شود.'],
		close: ['ضربدر', 'کارت یا هر چیز دیگر را از بوم برمی‌دارد؛ واگرد آن را برمی‌گرداند.'],
		chain: ['زنجیر', 'این چیز به چیزهای دیگر پیوند دارد. آن را بزنید تا جدا شود.'],
		mic: ['میکروفون', 'واژه را به جای نوشتن بگویید. در تنظیمات روشن می‌شود.'],
		speaker: ['بلندگو', 'بلند می‌خواند. در تنظیمات روشن می‌شود.'],
		mark: ['حرفی در دایره', 'کنار واژه: برخی از معناهایش را ماشین ترجمه کرده است. به هر معنا اشاره کنید تا ببینید از آن‌هاست یا نه؛ کارتش متن اصلی را نشان می‌دهد.'],
		heading: ['نام روی لبهٔ دایرهٔ کوچک', 'معنایی که معناهای درون دایره زیرمجموعهٔ آن‌اند. برای دیدن کارتش آن را فشار دهید.'],
		fold: ['پیکان روی دایره', 'گام‌های پشت آن دایره را در سه نقطه می‌بندد تا درخت بلند کوتاه شود.'],
		folded: ['نقطه‌ها میان دو دایره', 'بخشی بسته: گام‌های میانی پنهان‌اند و کهن‌ترین صورت پیداست. نقطه‌ها را فشار دهید تا دوباره باز شود.'],
		turn: ['1/3 با پیکان‌ها', 'واژه چند ریشه‌شناسی دارد. پیکان‌ها به قبلی و بعدی می‌روند.'],
		analyzer: ['«تحلیلگر» با خط‌چین', 'ریشه یا وزنی که یک برنامه یافته، نه فرهنگ لغت. اگر به جایش «هوش مصنوعی» باشد، دو مدل بر ریشه توافق دارند.'],
		download: ['بارگیری', 'زبان را به این دستگاه می‌آورد؛ عدد، اندازهٔ آن است.'],
		rename: ['مداد', 'نام مورد ذخیره‌شده را عوض می‌کند.'],
		toBoard: ['بعلاوه در قاب', 'مورد ذخیره‌شده را به یک تختهٔ مطالعه می‌افزاید.']
	},
	moves: 'موس، لمس و کلیدها',
	keys: [
		['جای خالی را بکشید', 'بوم جابه‌جا می‌شود.'],
		['چرخ موس یا دو انگشت', 'بزرگ‌نمایی می‌کند.'],
		['دوبار کلیک روی جای خالی', '+ کوچکی نشان می‌دهد که آنجا چیزی می‌افزاید.'],
		['دوبار کلیک روی درخت', 'نشان می‌دهد با آن چه می‌توان کرد: جابه‌جایی، ذخیره، بستن.'],
		['زدن روی واژه یا معنا', 'کارتش به بوم افزوده می‌شود و تا حذفش نکنید می‌ماند. اشاره به آن فقط کارت را نشان می‌دهد.'],
		['کلیک راست', 'نشان می‌دهد با چیز زیر نشانگر چه می‌توان کرد.'],
		['معنا را نگه دارید و بکشید', 'درون بخش خودش از دایره جابه‌جا می‌شود.'],
		['Ctrl + Z، Ctrl + Y', 'برگرداندن و انجام دوباره.'],
		['Delete', 'آخرین چیزی را که زده‌اید برمی‌دارد.'],
		['کلیدهای جهت روی دستگیره', 'بی‌موس جابه‌جا می‌کنند یا اندازه را عوض می‌کنند.'],
		['Escape', 'آنچه باز است بسته می‌شود.']
	]
};

export const MANUAL: Record<Locale, Manual> = { ar, en, it, fa };
