import type { Locale } from './i18n';

/** Interface text added with the December 27 notes. */
export interface RoundText {
	navHelp: string;
	tabAbout: string;
	contactTitle: string;
	contactText: string;
	pageZoomed: string;
	pageZoomedTouch: string;
}

const en: RoundText = {
	navHelp: 'Help',
	tabAbout: 'About',
	contactTitle: 'Contact',
	contactText: 'Something is wrong, missing or could be better? Write to us.',
	pageZoomed: 'Your browser has enlarged the whole page. Press {a} to go back, or pinch with two fingers.',
	pageZoomedTouch: 'Your browser has enlarged the whole page. Pinch with two fingers to go back.'
};

const ar: RoundText = {
	navHelp: 'المساعدة',
	tabAbout: 'عن التطبيق',
	contactTitle: 'تواصل معنا',
	contactText: 'وجدت خطأ أو نقصًا أو لديك اقتراح؟ راسلنا.',
	pageZoomed: 'كبّر المتصفح الصفحة كلها. اضغط {a} لتعود، أو صغّرها بإصبعين.',
	pageZoomedTouch: 'كبّر المتصفح الصفحة كلها. صغّرها بإصبعين لتعود.'
};

const it: RoundText = {
	navHelp: 'Guida',
	tabAbout: 'Informazioni',
	contactTitle: 'Contatti',
	contactText: 'C’è un errore, manca qualcosa o si può migliorare? Scrivici.',
	pageZoomed: 'Il browser ha ingrandito tutta la pagina. Premi {a} per tornare indietro, o riducila con due dita.',
	pageZoomedTouch: 'Il browser ha ingrandito tutta la pagina. Avvicina due dita per tornare indietro.'
};

const fa: RoundText = {
	navHelp: 'راهنما',
	tabAbout: 'درباره',
	contactTitle: 'تماس',
	contactText: 'اشتباهی دیدید، چیزی کم است یا پیشنهادی دارید؟ برای ما بنویسید.',
	pageZoomed: 'مرورگر همهٔ صفحه را بزرگ کرده است. برای بازگشت {a} را بزنید یا با دو انگشت کوچکش کنید.',
	pageZoomedTouch: 'مرورگر همهٔ صفحه را بزرگ کرده است. برای بازگشت با دو انگشت کوچکش کنید.'
};

export const ROUND_TEXT: Record<Locale, RoundText> = { ar, en, it, fa };
