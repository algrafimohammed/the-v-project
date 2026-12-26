import type { Locale } from './i18n';

/** Interface text added with the December 27 notes. */
export interface RoundText {
	navHelp: string;
	tabAbout: string;
	contactTitle: string;
	contactText: string;
}

const en: RoundText = {
	navHelp: 'Help',
	tabAbout: 'About',
	contactTitle: 'Contact',
	contactText: 'Something is wrong, missing or could be better? Write to us.'
};

const ar: RoundText = {
	navHelp: 'المساعدة',
	tabAbout: 'عن التطبيق',
	contactTitle: 'تواصل معنا',
	contactText: 'وجدت خطأ أو نقصًا أو لديك اقتراح؟ راسلنا.'
};

const it: RoundText = {
	navHelp: 'Guida',
	tabAbout: 'Informazioni',
	contactTitle: 'Contatti',
	contactText: 'C’è un errore, manca qualcosa o si può migliorare? Scrivici.'
};

const fa: RoundText = {
	navHelp: 'راهنما',
	tabAbout: 'درباره',
	contactTitle: 'تماس',
	contactText: 'اشتباهی دیدید، چیزی کم است یا پیشنهادی دارید؟ برای ما بنویسید.'
};

export const ROUND_TEXT: Record<Locale, RoundText> = { ar, en, it, fa };
