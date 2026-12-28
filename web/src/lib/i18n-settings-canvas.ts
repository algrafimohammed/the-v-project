import type { Locale } from './i18n';

/** Words only the settings canvas uses. */
export interface CanvasSettingsText {
	back: string;
	/** Puts every circle back where it was at first. */
	reset: string;
	plane: string;
	/** What to do here, as short lines. The last one is for when nothing is said of a mouse. */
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
}

const en: CanvasSettingsText = {
	back: 'Back to the app',
	reset: 'Put everything back',
	plane: 'Settings canvas',
	tipsTitle: 'This is a canvas too',
	tips: ['Press a circle or a bubble to go in.', 'Drag a circle by the symbol on its edge.', 'Settings in the overlap belong to both circles.'],
	settings: (n, s) => (n === 1 ? '1 setting' : `${s} settings`),
	questions: 'Questions',
	pages: 'More pages',
	picture: 'One meaning in four languages',
	aiMarksShort: 'Where the mark of a machine translation shows.',
	onData: 'Mobile data',
	micHow: 'How to turn it on',
	ownFonts: 'Your fonts'
};
const ar: CanvasSettingsText = {
	back: 'العودة إلى التطبيق',
	reset: 'إعادة كل شيء إلى مكانه',
	plane: 'لوحة الإعدادات',
	tipsTitle: 'هذه لوحة أيضًا',
	tips: ['اضغط دائرة أو فقاعة لتدخلها.', 'اسحب الدائرة من الرمز على حافتها.', 'الإعدادات في الجزء المشترك تخص الدائرتين معًا.'],
	settings: (n, s) => (n === 1 ? 'إعداد واحد' : n === 2 ? 'إعدادان' : `${s} إعدادات`),
	questions: 'أسئلة',
	pages: 'صفحات أخرى',
	picture: 'معنى واحد في أربع لغات',
	aiMarksShort: 'موضع علامة الترجمة الآلية.',
	onData: 'بيانات الجوّال',
	micHow: 'كيف تشغّله',
	ownFonts: 'خطوطك'
};
const it: CanvasSettingsText = {
	back: 'Torna all’app',
	reset: 'Rimetti tutto a posto',
	plane: 'Piano delle impostazioni',
	tipsTitle: 'Anche questo è un piano',
	tips: ['Premi un cerchio o una bolla per entrare.', 'Trascina un cerchio dal simbolo sul bordo.', 'Le impostazioni nella parte comune valgono per tutti e due i cerchi.'],
	settings: (n, s) => (n === 1 ? '1 impostazione' : `${s} impostazioni`),
	questions: 'Domande',
	pages: 'Altre pagine',
	picture: 'Un significato in quattro lingue',
	aiMarksShort: 'Dove appare il segno di una traduzione automatica.',
	onData: 'Dati mobili',
	micHow: 'Come attivarlo',
	ownFonts: 'I tuoi caratteri'
};
const fa: CanvasSettingsText = {
	back: 'بازگشت به برنامه',
	reset: 'همه‌چیز سر جای اولش',
	plane: 'بوم تنظیمات',
	tipsTitle: 'اینجا هم یک بوم است',
	tips: ['برای رفتن به درون، دایره یا حباب را فشار دهید.', 'دایره را از نماد روی لبه‌اش بکشید.', 'تنظیم‌های بخش مشترک از آنِ هر دو دایره‌اند.'],
	settings: (_, s) => `${s} تنظیم`,
	questions: 'پرسش‌ها',
	pages: 'صفحه‌های دیگر',
	picture: 'یک معنا در چهار زبان',
	aiMarksShort: 'جای نشان ترجمهٔ ماشینی.',
	onData: 'دادهٔ همراه',
	micHow: 'چگونه روشنش کنم',
	ownFonts: 'قلم‌های شما'
};
export const CANVAS_SETTINGS: Record<Locale, CanvasSettingsText> = { en, ar, it, fa };
