import type { Locale } from './i18n';

/** Words only the settings canvas uses. */
export interface CanvasSettingsText {
	back: string;
	aiMarksShort: string;
	/** Short, for its circle seen from far. */
	onData: string;
	micHow: string;
	ownFonts: string;
	/** Shorter names, for the list on a closed bubble. Those not here are short already. */
	short: Record<string, string>;
}

const en: CanvasSettingsText = {
	back: 'Back to the app',
	aiMarksShort: 'Where the mark of a machine translation shows.',
	onData: 'Mobile data',
	micHow: 'How to turn it on',
	ownFonts: 'Your fonts',
	short: { allOrders: 'Every word order', edgePointers: 'Off-screen pointers', fullTrees: 'Full trees', ownPathOnly: 'The word’s own path', allStepMeanings: 'All meanings on steps', compactEty: 'Compact cards', hideOffensive: 'Hide offensive words', hideOld: 'Hide old meanings', showOriginal: 'Original wording', aiMarks: 'Translation marks', quickWords: 'Names of controls', quickPlace: 'Place of controls' }
};
const ar: CanvasSettingsText = {
	back: 'العودة إلى التطبيق',
	aiMarksShort: 'موضع علامة الترجمة الآلية.',
	onData: 'بيانات الجوّال',
	micHow: 'كيف تشغّله',
	ownFonts: 'خطوطك',
	short: { allOrders: 'كل الترتيبات', ipaUnder: 'النطق تحت الكلمة', edgePointers: 'مؤشرات خارج الشاشة', fullTrees: 'الأشجار كاملة', ownPathOnly: 'مسار الكلمة وحدها', allStepMeanings: 'كل معاني الخطوات', compactEty: 'البطاقات المدمجة', hideOffensive: 'إخفاء المسيء', hideOld: 'إخفاء القديم', showOriginal: 'الصياغة الأصلية', quickWords: 'أسماء الأدوات', quickPlace: 'مكان الأدوات' }
};
const it: CanvasSettingsText = {
	back: 'Torna all’app',
	aiMarksShort: 'Dove appare il segno di una traduzione automatica.',
	onData: 'Dati mobili',
	micHow: 'Come attivarlo',
	ownFonts: 'I tuoi caratteri',
	short: { allOrders: 'Tutti gli ordini', bubbles: 'Bolle dei significati', edgePointers: 'Indicatori fuori vista', fullTrees: 'Alberi per intero', ownPathOnly: 'Solo il suo percorso', allStepMeanings: 'Tutti i significati', compactEty: 'Schede compatte', hideOffensive: 'Nascondi gli offensivi', hideOld: 'Nascondi gli antichi', showOriginal: 'Testo originale', aiMarks: 'Segni di traduzione', quickWords: 'Nomi dei comandi', navLevel: 'Pulsanti dello zoom', darkShade: 'Tono scuro', lightShade: 'Tono chiaro', quickPlace: 'Posto dei comandi' }
};
const fa: CanvasSettingsText = {
	back: 'بازگشت به برنامه',
	aiMarksShort: 'جای نشان ترجمهٔ ماشینی.',
	onData: 'دادهٔ همراه',
	micHow: 'چگونه روشنش کنم',
	ownFonts: 'قلم‌های شما',
	short: { allOrders: 'همهٔ ترتیب‌ها', ipaUnder: 'آوانگاری زیر واژه', edgePointers: 'نشانگرهای بیرون از دید', fullTrees: 'درخت‌های کامل', ownPathOnly: 'فقط راه خود واژه', allStepMeanings: 'همهٔ معناهای گام‌ها', compactEty: 'کارت‌های فشرده', hideOffensive: 'پنهان کردن توهین‌ها', hideOld: 'پنهان کردن کهنه‌ها', showOriginal: 'عبارت اصلی', aiMarks: 'نشان‌های ترجمه', quickWords: 'نام ابزارها', quickPlace: 'جای ابزارها' }
};
export const CANVAS_SETTINGS: Record<Locale, CanvasSettingsText> = { en, ar, it, fa };
