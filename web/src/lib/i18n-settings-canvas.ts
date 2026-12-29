import type { Locale } from './i18n';

/** Words only the settings canvas uses. */
export interface CanvasSettingsText {
	back: string;
	/** Puts every circle back where it was at first. */
	reset: string;
	plane: string;
	/** What to do here, as short lines. */
	tips: string[];
	tipsTitle: string;
	settings: (n: number, shown: string) => string;
	/** The two bubbles of the About circle when its questions are in bubbles. */
	questions: string;
	pages: string;
	/** The words on the circles of the About picture. */
	picture: string;
	aiMarksShort: string;
	/** Short, for its circle seen from far. */
	onData: string;
	micHow: string;
	ownFonts: string;
	/** The button that goes near enough to an option for its explanation. */
	explain: string;
	/** The row of small circles that go to each tab. */
	jump: string;
	/** Shorter names, for the list on a closed bubble. Those not here are short already. */
	short: Record<string, string>;
}

const en: CanvasSettingsText = {
	back: 'Back to the app',
	reset: 'Put everything back',
	plane: 'Settings canvas',
	tipsTitle: 'This is a canvas too',
	tips: ['Press a circle or a bubble to go in.', 'Drag a circle by the symbol on its edge.'],
	settings: (n, s) => (n === 1 ? '1 setting' : `${s} settings`),
	questions: 'Questions',
	pages: 'More pages',
	picture: 'One meaning in four languages',
	aiMarksShort: 'Where the mark of a machine translation shows.',
	onData: 'Mobile data',
	micHow: 'How to turn it on',
	ownFonts: 'Your fonts',
	explain: 'What it does',
	jump: 'Go to a circle',
	short: { edgePointers: 'Off-screen pointers', fullTrees: 'Full trees', ownPathOnly: 'The word’s own path', allStepMeanings: 'All meanings on steps', compactEty: 'Compact cards', hideOffensive: 'Hide offensive words', hideOld: 'Hide old meanings', showOriginal: 'Original wording', aiMarks: 'Translation marks', quickWords: 'Names of controls', quickPlace: 'Place of controls' }
};
const ar: CanvasSettingsText = {
	back: 'العودة إلى التطبيق',
	reset: 'إعادة كل شيء إلى مكانه',
	plane: 'لوحة الإعدادات',
	tipsTitle: 'هذه لوحة أيضًا',
	tips: ['اضغط دائرة أو فقاعة لتدخلها.', 'اسحب الدائرة من الرمز على حافتها.'],
	settings: (n, s) => (n === 1 ? 'إعداد واحد' : n === 2 ? 'إعدادان' : `${s} إعدادات`),
	questions: 'أسئلة',
	pages: 'صفحات أخرى',
	picture: 'معنى واحد في أربع لغات',
	aiMarksShort: 'موضع علامة الترجمة الآلية.',
	onData: 'بيانات الجوّال',
	micHow: 'كيف تشغّله',
	ownFonts: 'خطوطك',
	explain: 'ماذا يفعل',
	jump: 'انتقل إلى دائرة',
	short: { ipaUnder: 'النطق تحت الكلمة', edgePointers: 'مؤشرات خارج الشاشة', fullTrees: 'الأشجار كاملة', ownPathOnly: 'مسار الكلمة وحدها', allStepMeanings: 'كل معاني الخطوات', compactEty: 'البطاقات المدمجة', hideOffensive: 'إخفاء المسيء', hideOld: 'إخفاء القديم', showOriginal: 'الصياغة الأصلية', quickWords: 'أسماء الأدوات', quickPlace: 'مكان الأدوات' }
};
const it: CanvasSettingsText = {
	back: 'Torna all’app',
	reset: 'Rimetti tutto a posto',
	plane: 'Piano delle impostazioni',
	tipsTitle: 'Anche questo è un piano',
	tips: ['Premi un cerchio o una bolla per entrare.', 'Trascina un cerchio dal simbolo sul bordo.'],
	settings: (n, s) => (n === 1 ? '1 impostazione' : `${s} impostazioni`),
	questions: 'Domande',
	pages: 'Altre pagine',
	picture: 'Un significato in quattro lingue',
	aiMarksShort: 'Dove appare il segno di una traduzione automatica.',
	onData: 'Dati mobili',
	micHow: 'Come attivarlo',
	ownFonts: 'I tuoi caratteri',
	explain: 'Che cosa fa',
	jump: 'Vai a un cerchio',
	short: { bubbles: 'Bolle dei significati', edgePointers: 'Indicatori fuori vista', fullTrees: 'Alberi per intero', ownPathOnly: 'Solo il suo percorso', allStepMeanings: 'Tutti i significati', compactEty: 'Schede compatte', hideOffensive: 'Nascondi gli offensivi', hideOld: 'Nascondi gli antichi', showOriginal: 'Testo originale', aiMarks: 'Segni di traduzione', quickWords: 'Nomi dei comandi', navLevel: 'Pulsanti dello zoom', darkShade: 'Tono scuro', lightShade: 'Tono chiaro', quickPlace: 'Posto dei comandi' }
};
const fa: CanvasSettingsText = {
	back: 'بازگشت به برنامه',
	reset: 'همه‌چیز سر جای اولش',
	plane: 'بوم تنظیمات',
	tipsTitle: 'اینجا هم یک بوم است',
	tips: ['برای رفتن به درون، دایره یا حباب را فشار دهید.', 'دایره را از نماد روی لبه‌اش بکشید.'],
	settings: (_, s) => `${s} تنظیم`,
	questions: 'پرسش‌ها',
	pages: 'صفحه‌های دیگر',
	picture: 'یک معنا در چهار زبان',
	aiMarksShort: 'جای نشان ترجمهٔ ماشینی.',
	onData: 'دادهٔ همراه',
	micHow: 'چگونه روشنش کنم',
	ownFonts: 'قلم‌های شما',
	explain: 'چه می‌کند',
	jump: 'رفتن به یک دایره',
	short: { ipaUnder: 'آوانگاری زیر واژه', edgePointers: 'نشانگرهای بیرون از دید', fullTrees: 'درخت‌های کامل', ownPathOnly: 'فقط راه خود واژه', allStepMeanings: 'همهٔ معناهای گام‌ها', compactEty: 'کارت‌های فشرده', hideOffensive: 'پنهان کردن توهین‌ها', hideOld: 'پنهان کردن کهنه‌ها', showOriginal: 'عبارت اصلی', aiMarks: 'نشان‌های ترجمه', quickWords: 'نام ابزارها', quickPlace: 'جای ابزارها' }
};
export const CANVAS_SETTINGS: Record<Locale, CanvasSettingsText> = { en, ar, it, fa };
