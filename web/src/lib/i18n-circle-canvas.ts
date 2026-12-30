import type { Locale } from './i18n';

/** Words of the canvases made of the app's own circles and notes: the settings, About and its pages. */
export interface CircleCanvasText {
	/** The hint of the button that puts a canvas back. */
	reset: string;
	/** After a circle or a note was taken off: what became of it. */
	hidden: string;
	/** The same in the settings, where a circle stands for a choice. */
	hiddenSetting: string;
	hide: string;
	move: string;
	size: string;
	tip: string;
	back: string;
	/** About. */
	backAbout: string;
	words: string;
	meanings: string;
	links: string;
	more: string;
	/** On the circles of a chain of steps in an etymology. */
	oldest: string;
	folded: string;
	/** Credits. */
	usedFor: string;
	license: string;
	/** Contributing. */
	chooseKind: string;
	step1: string;
	step2: string;
	step3: string;
	addWord: string;
}

export const CIRCLE_CANVAS: Record<Locale, CircleCanvasText> = {
	en: {
		reset: 'Return the canvas to its original shape',
		hidden: 'Hidden.',
		hiddenSetting: 'Hidden. The setting itself stays as it is.',
		hide: 'Hide {a}',
		move: 'Move {a}',
		size: 'Size of {a}',
		tip: 'Press a circle to open it. From its edge you can move it, hide it or change its size.',
		back: 'Back to the app',
		backAbout: 'Back to About',
		words: 'words',
		meanings: 'shared meanings',
		links: 'links between them',
		more: 'More about it',
		oldest: 'Oldest known form',
		folded: 'Folded steps',
		usedFor: 'Used for',
		license: 'License',
		chooseKind: 'What would you like to add?',
		step1: 'The word',
		step2: 'What you add',
		step3: 'Where it comes from',
		addWord: 'Add a word'
	},
	ar: {
		reset: 'إعادة اللوحة إلى شكلها الأصلي',
		hidden: 'أُخفي.',
		hiddenSetting: 'أُخفيت الدائرة، والإعداد نفسه باقٍ كما هو.',
		hide: 'أخفِ {a}',
		move: 'حرّك {a}',
		size: 'حجم {a}',
		tip: 'اضغط دائرة لتفتحها، ومن حافتها تحركها أو تخفيها أو تغيّر حجمها.',
		back: 'العودة إلى التطبيق',
		backAbout: 'العودة إلى «عن التطبيق»',
		words: 'كلمة',
		meanings: 'معنى مشترك',
		links: 'رابط بينها',
		more: 'المزيد عنه',
		oldest: 'أقدم صيغة معروفة',
		folded: 'خطوات مطوية',
		usedFor: 'استُعمل في',
		license: 'الرخصة',
		chooseKind: 'ماذا تريد أن تضيف؟',
		step1: 'الكلمة',
		step2: 'ما تضيفه',
		step3: 'من أين أتى',
		addWord: 'أضف كلمة'
	},
	it: {
		reset: 'Riporta il piano alla forma originale',
		hidden: 'Nascosto.',
		hiddenSetting: 'Cerchio nascosto. L’impostazione resta com’è.',
		hide: 'Nascondi {a}',
		move: 'Sposta {a}',
		size: 'Dimensione di {a}',
		tip: 'Premi un cerchio per aprirlo. Dal suo bordo lo sposti, lo nascondi o ne cambi la dimensione.',
		back: 'Torna all’app',
		backAbout: 'Torna a Informazioni',
		words: 'parole',
		meanings: 'significati condivisi',
		links: 'collegamenti',
		more: 'Per saperne di più',
		oldest: 'La forma più antica nota',
		folded: 'Passaggi ripiegati',
		usedFor: 'Usata per',
		license: 'Licenza',
		chooseKind: 'Che cosa vuoi aggiungere?',
		step1: 'La parola',
		step2: 'Che cosa aggiungi',
		step3: 'Da dove viene',
		addWord: 'Aggiungi una parola'
	},
	fa: {
		reset: 'بازگرداندن بوم به شکل نخست',
		hidden: 'پنهان شد.',
		hiddenSetting: 'دایره پنهان شد؛ خود تنظیم همان‌طور می‌ماند.',
		hide: 'پنهان کردن {a}',
		move: 'جابه‌جا کردن {a}',
		size: 'اندازهٔ {a}',
		tip: 'برای باز کردن دایره آن را فشار دهید؛ از لبه‌اش می‌توانید جابه‌جا، پنهان یا بزرگ و کوچکش کنید.',
		back: 'بازگشت به برنامه',
		backAbout: 'بازگشت به «درباره»',
		words: 'واژه',
		meanings: 'معنای مشترک',
		links: 'پیوند میان آن‌ها',
		more: 'بیشتر درباره‌اش',
		oldest: 'کهن‌ترین صورت شناخته‌شده',
		folded: 'گام‌های تاشده',
		usedFor: 'برای',
		license: 'مجوز',
		chooseKind: 'چه می‌خواهید بیفزایید؟',
		step1: 'واژه',
		step2: 'آنچه می‌افزایید',
		step3: 'از کجا آمده',
		addWord: 'افزودن واژه'
	}
};
