import type { Locale } from './i18n';

/** Interface text added with the December 27 notes. */
export interface RoundText {
	navHelp: string;
	tabAbout: string;
	contactTitle: string;
	contactText: string;
	pageZoomed: string;
	pageZoomedTouch: string;
	linkWith: string;
	filterTitle: string;
	filterShow: string;
	filterDrop: string;
}

const en: RoundText = {
	navHelp: 'Help',
	tabAbout: 'About',
	contactTitle: 'Contact',
	contactText: 'Something is wrong, missing or could be better? Write to us.',
	pageZoomed: 'Your browser has enlarged the whole page. Press {a} to go back, or pinch with two fingers.',
	pageZoomedTouch: 'Your browser has enlarged the whole page. Pinch with two fingers to go back.',
	linkWith: 'Link with other things',
	filterTitle: 'What to do with the meanings that have the ticked tags',
	filterShow: 'Show only',
	filterDrop: 'Hide'
};

const ar: RoundText = {
	navHelp: 'المساعدة',
	tabAbout: 'عن التطبيق',
	contactTitle: 'تواصل معنا',
	contactText: 'وجدت خطأ أو نقصًا أو لديك اقتراح؟ راسلنا.',
	pageZoomed: 'كبّر المتصفح الصفحة كلها. اضغط {a} لتعود، أو صغّرها بإصبعين.',
	pageZoomedTouch: 'كبّر المتصفح الصفحة كلها. صغّرها بإصبعين لتعود.',
	linkWith: 'اربطه بعناصر أخرى',
	filterTitle: 'ما يحدث للمعاني التي لها الوسوم المختارة',
	filterShow: 'اعرض فقط',
	filterDrop: 'أخفِ'
};

const it: RoundText = {
	navHelp: 'Guida',
	tabAbout: 'Informazioni',
	contactTitle: 'Contatti',
	contactText: 'C’è un errore, manca qualcosa o si può migliorare? Scrivici.',
	pageZoomed: 'Il browser ha ingrandito tutta la pagina. Premi {a} per tornare indietro, o riducila con due dita.',
	pageZoomedTouch: 'Il browser ha ingrandito tutta la pagina. Avvicina due dita per tornare indietro.',
	linkWith: 'Collega ad altri elementi',
	filterTitle: 'Che cosa fare dei significati con le etichette scelte',
	filterShow: 'Mostra solo',
	filterDrop: 'Nascondi'
};

const fa: RoundText = {
	navHelp: 'راهنما',
	tabAbout: 'درباره',
	contactTitle: 'تماس',
	contactText: 'اشتباهی دیدید، چیزی کم است یا پیشنهادی دارید؟ برای ما بنویسید.',
	pageZoomed: 'مرورگر همهٔ صفحه را بزرگ کرده است. برای بازگشت {a} را بزنید یا با دو انگشت کوچکش کنید.',
	pageZoomedTouch: 'مرورگر همهٔ صفحه را بزرگ کرده است. برای بازگشت با دو انگشت کوچکش کنید.',
	linkWith: 'پیوند با چیزهای دیگر',
	filterTitle: 'با معناهایی که برچسب‌های انتخاب‌شده را دارند چه شود',
	filterShow: 'فقط نشان بده',
	filterDrop: 'پنهان کن'
};

export const ROUND_TEXT: Record<Locale, RoundText> = { ar, en, it, fa };
