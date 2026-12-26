import type { Locale } from './i18n';
import type { ReportDetail, ReportKind } from './report';

/** Why a report wasn't sent, as the box tells it. */
export type Unsent = 'offline' | 'busy' | 'silent' | 'failed';

/** The box for reporting a problem or sending a comment. */
export interface ReportText {
	/** The button in the settings. */
	open: string;
	title: string;
	kindLabel: string;
	kinds: Record<ReportKind, string>;
	/** Over the writing field, for each kind. */
	ask: Record<ReportKind, string>;
	help: string;
	empty: string;
	goes: string;
	details: Record<ReportDetail, string>;
	none: string;
	where: string;
	send: string;
	sending: string;
	cancel: string;
	unsent: Record<Unsent, string>;
	sent: string;
	thanks: string;
}

const en: ReportText = {
	open: 'Report a problem',
	title: 'Report a problem or send a comment',
	kindLabel: 'What is it?',
	kinds: { problem: 'A problem', comment: 'A comment' },
	ask: { problem: 'What went wrong?', comment: 'Your comment' },
	help: 'Up to 2,000 letters. Leave out names, phone numbers and passwords.',
	empty: 'Write something first.',
	goes: 'This goes with it',
	details: { page: 'Page', words: 'Words on the screen', browser: 'Browser', version: 'App version' },
	none: 'none',
	where: 'It goes to a private list on GitHub, read by the app’s maker and by the AI assistant that sorts the reports (Claude). Nothing else is sent. There is no reply, because the report doesn’t say who you are.',
	send: 'Send',
	sending: 'Sending…',
	cancel: 'Cancel',
	unsent: {
		offline: 'Not sent: you are offline. What you wrote is kept on this device, so you can send it later.',
		busy: 'Not sent: too many reports came in just now. What you wrote is kept on this device. Try again later.',
		silent: 'No answer came, so your report may not have arrived. What you wrote is kept on this device. Try again later.',
		failed: 'Not sent: something went wrong on the way. What you wrote is kept on this device. Try again later.'
	},
	sent: 'Sent',
	thanks: 'Thank you. Your report is in the list.'
};

const ar: ReportText = {
	open: 'أبلغ عن مشكلة',
	title: 'أبلغ عن مشكلة أو أرسل تعليقًا',
	kindLabel: 'ما الذي تريد إرساله؟',
	kinds: { problem: 'مشكلة', comment: 'تعليق' },
	ask: { problem: 'ما المشكلة؟', comment: 'تعليقك' },
	help: '٢٠٠٠ حرف على الأكثر. لا تكتب أسماء ولا أرقام هواتف ولا كلمات مرور.',
	empty: 'اكتب شيئًا أولًا.',
	goes: 'يُرسَل معه',
	details: { page: 'الصفحة', words: 'الكلمات على الشاشة', browser: 'المتصفح', version: 'إصدار التطبيق' },
	none: 'لا شيء',
	where: 'يصل إلى قائمة خاصة على GitHub يقرؤها صاحب التطبيق والمساعد الذكي الذي يفرز البلاغات (Claude). لا يُرسَل شيء غير ذلك. ولن يصلك رد، لأن البلاغ لا يذكر من أنت.',
	send: 'إرسال',
	sending: 'جارٍ الإرسال…',
	cancel: 'إلغاء',
	unsent: {
		offline: 'لم يُرسَل: أنت غير متصل بالإنترنت. ما كتبته محفوظ على هذا الجهاز، ويمكنك إرساله لاحقًا.',
		busy: 'لم يُرسَل: وصلت بلاغات كثيرة الآن. ما كتبته محفوظ على هذا الجهاز. حاول لاحقًا.',
		silent: 'لم يصل رد، فربما لم يصل بلاغك. ما كتبته محفوظ على هذا الجهاز. حاول لاحقًا.',
		failed: 'لم يُرسَل: حدث خطأ في الطريق. ما كتبته محفوظ على هذا الجهاز. حاول لاحقًا.'
	},
	sent: 'أُرسِل',
	thanks: 'شكرًا لك. بلاغك في القائمة.'
};

const it: ReportText = {
	open: 'Segnala un problema',
	title: 'Segnala un problema o manda un commento',
	kindLabel: 'Di che si tratta?',
	kinds: { problem: 'Un problema', comment: 'Un commento' },
	ask: { problem: 'Che cosa non ha funzionato?', comment: 'Il tuo commento' },
	help: 'Al massimo 2.000 lettere. Non scrivere nomi, numeri di telefono o password.',
	empty: 'Prima scrivi qualcosa.',
	goes: 'Insieme viene inviato',
	details: { page: 'Pagina', words: 'Parole sullo schermo', browser: 'Browser', version: 'Versione dell’app' },
	none: 'nessuna',
	where: 'Arriva in un elenco privato su GitHub, letto da chi ha creato l’app e dall’assistente IA che ordina le segnalazioni (Claude). Non viene inviato altro. Non riceverai risposta, perché la segnalazione non dice chi sei.',
	send: 'Invia',
	sending: 'Invio in corso…',
	cancel: 'Annulla',
	unsent: {
		offline: 'Non inviato: sei offline. Quello che hai scritto resta su questo dispositivo e puoi inviarlo più tardi.',
		busy: 'Non inviato: sono arrivate troppe segnalazioni in questo momento. Quello che hai scritto resta su questo dispositivo. Riprova più tardi.',
		silent: 'Nessuna risposta: la segnalazione potrebbe non essere arrivata. Quello che hai scritto resta su questo dispositivo. Riprova più tardi.',
		failed: 'Non inviato: qualcosa è andato storto. Quello che hai scritto resta su questo dispositivo. Riprova più tardi.'
	},
	sent: 'Inviato',
	thanks: 'Grazie. La tua segnalazione è nell’elenco.'
};

const fa: ReportText = {
	open: 'گزارش مشکل',
	title: 'گزارش مشکل یا فرستادن نظر',
	kindLabel: 'چه می‌خواهید بفرستید؟',
	kinds: { problem: 'مشکل', comment: 'نظر' },
	ask: { problem: 'چه مشکلی پیش آمد؟', comment: 'نظر شما' },
	help: 'حداکثر ۲۰۰۰ حرف. نام، شمارهٔ تلفن یا گذرواژه ننویسید.',
	empty: 'نخست چیزی بنویسید.',
	goes: 'همراه آن فرستاده می‌شود',
	details: { page: 'صفحه', words: 'واژه‌های روی صفحه', browser: 'مرورگر', version: 'نسخهٔ برنامه' },
	none: 'هیچ',
	where: 'به فهرستی خصوصی در GitHub می‌رود که سازندهٔ برنامه و دستیار هوش مصنوعی‌ای که گزارش‌ها را مرتب می‌کند (Claude) آن را می‌خوانند. چیز دیگری فرستاده نمی‌شود. پاسخی دریافت نمی‌کنید، چون گزارش نمی‌گوید شما که هستید.',
	send: 'فرستادن',
	sending: 'در حال فرستادن…',
	cancel: 'انصراف',
	unsent: {
		offline: 'فرستاده نشد: به اینترنت وصل نیستید. نوشتهٔ شما روی همین دستگاه می‌ماند و می‌توانید بعداً آن را بفرستید.',
		busy: 'فرستاده نشد: همین حالا گزارش‌های زیادی رسیده است. نوشتهٔ شما روی همین دستگاه می‌ماند. بعداً دوباره امتحان کنید.',
		silent: 'پاسخی نرسید، پس شاید گزارش شما نرسیده باشد. نوشتهٔ شما روی همین دستگاه می‌ماند. بعداً دوباره امتحان کنید.',
		failed: 'فرستاده نشد: در راه خطایی پیش آمد. نوشتهٔ شما روی همین دستگاه می‌ماند. بعداً دوباره امتحان کنید.'
	},
	sent: 'فرستاده شد',
	thanks: 'سپاس. گزارش شما در فهرست است.'
};

export const REPORT_TEXT: Record<Locale, ReportText> = { ar, en, it, fa };
