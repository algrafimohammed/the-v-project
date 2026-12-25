import type { Locale } from './i18n';

/**
 * What people are told about Google's ads: the question, and the text behind it, which is also the ads
 * part of the privacy page. {settings} and {tab} are the names of the advanced settings and their tab.
 * When it changes in a way that matters, ANSWER_VERSION in ads.ts goes up, so people are asked again.
 */
export interface AdsText {
	/** Google allows only this word, or "sponsored links", above its ads: https://support.google.com/adsense/answer/1346295 */
	label: string;
	question: string;
	short: string;
	yes: string;
	no: string;
	more: string;
	/** Said after each answer. */
	saidYes: string;
	saidNo: string;
	ok: string;
	/** The switch in the advanced settings. */
	setting: string;
	settingHelp: string;
	title: string;
	body: string[];
	/** The link Google asks every site with its ads to give. */
	google: string;
}

export const GOOGLE_USES = 'https://policies.google.com/technologies/partner-sites';

export const ADS_TEXT: Record<Locale, AdsText> = {
	en: {
		label: 'Advertisements',
		question: 'Can this site show ads from Google?',
		short: 'Google would receive your IP address and this page’s address, and use cookies. Everything works the same if you say no.',
		yes: 'Allow ads',
		no: 'No ads',
		more: 'What this means',
		saidYes: 'Ads can show from the next time you open the site. You can change this in {settings}, under {tab}.',
		saidNo: 'No ads. You can change this in {settings}, under {tab}.',
		ok: 'OK',
		setting: 'Ads from Google',
		settingHelp: 'Google receives your IP address and the page’s address, and uses cookies. Switched off, nothing for ads is loaded from Google.',
		title: 'Ads from Google',
		body: [
			'Ads are off until you allow them. Until then, nothing for ads is loaded from Google, and everything in the app works the same.',
			'If you allow them, your browser loads the ads from Google AdSense. Google then receives your IP address, basic details of your browser and device, and the address of the page you are on, which can include the words you are looking up. Google and the companies it works with may use cookies and similar storage to limit how often you see an ad, to count views and to stop fraud.',
			'We ask Google only for non-personalized ads. They are chosen by the page and your general location, not by what you did before on this site or others.',
			'Google handles this information under its own privacy policy, and its servers can be outside Saudi Arabia. We receive only totals, such as how many ads were seen, never who saw them.',
			'We rely on your consent for this. You can take it back at any time in {settings}, under {tab}. No more ads are asked for then, and the ad cookies kept under this site’s address are removed. You can remove Google’s own cookies in your browser’s settings.',
			'Your answer and its date are kept on this device only. Persian pages have no ads, and none show beside a word that a dictionary marks offensive.'
		],
		google: 'How Google uses information from sites that use its services'
	},
	ar: {
		label: 'إعلانات',
		question: 'هل تسمح بعرض إعلانات Google في هذا الموقع؟',
		short: 'ستتلقى Google عنوان IP الخاص بك وعنوان هذه الصفحة، وتستخدم ملفات تعريف الارتباط. وإن رفضت فكل شيء يعمل كما هو.',
		yes: 'السماح بالإعلانات',
		no: 'بلا إعلانات',
		more: 'ماذا يعني هذا',
		saidYes: 'قد تظهر الإعلانات ابتداءً من المرة القادمة التي تفتح فيها الموقع. يمكنك تغيير ذلك من «{settings}» ضمن «{tab}».',
		saidNo: 'لن تظهر إعلانات. يمكنك تغيير ذلك من «{settings}» ضمن «{tab}».',
		ok: 'حسنًا',
		setting: 'إعلانات Google',
		settingHelp: 'تتلقى Google عنوان IP الخاص بك وعنوان الصفحة، وتستخدم ملفات تعريف الارتباط. وعند الإيقاف لا يُحمَّل من Google شيء يخص الإعلانات.',
		title: 'إعلانات Google',
		body: [
			'الإعلانات متوقفة حتى تسمح بها. وحتى ذلك الحين لا يُحمَّل من Google شيء يخص الإعلانات، ويعمل كل ما في التطبيق كما هو.',
			'إن سمحت بها، حمّل متصفحك الإعلانات من Google AdSense. تتلقى Google عندئذ عنوان IP الخاص بك، وبيانات أساسية عن متصفحك وجهازك، وعنوان الصفحة التي أنت فيها، وقد يتضمن الكلمات التي تبحث عنها. وقد تستخدم Google والشركات التي تعمل معها ملفات تعريف الارتباط ووسائل تخزين مشابهة للحد من تكرار الإعلان عليك، ولعدّ المشاهدات، ولمنع الاحتيال.',
			'لا نطلب من Google إلا إعلانات غير مخصَّصة. تُختار بحسب الصفحة وموقعك العام، لا بحسب ما فعلته سابقًا في هذا الموقع أو غيره.',
			'تتعامل Google مع هذه البيانات وفق سياسة الخصوصية الخاصة بها، وقد تكون خوادمها خارج المملكة العربية السعودية. ولا يصلنا إلا الأعداد الإجمالية، مثل عدد الإعلانات التي شوهدت، ولا يصلنا أبدًا من شاهدها.',
			'نعتمد في ذلك على موافقتك، ويمكنك سحبها في أي وقت من «{settings}» ضمن «{tab}». عندها لا تُطلب إعلانات أخرى، وتُزال ملفات تعريف الارتباط الخاصة بالإعلانات المحفوظة باسم هذا الموقع. أما ملفات Google نفسها فيمكنك إزالتها من إعدادات متصفحك.',
			'تُحفظ إجابتك وتاريخها على هذا الجهاز فقط. لا إعلانات في الصفحات الفارسية، ولا بجانب كلمة يصفها معجم بأنها مسيئة.'
		],
		google: 'كيف تستخدم Google المعلومات الواردة من المواقع التي تستخدم خدماتها'
	},
	it: {
		label: 'Pubblicità',
		question: 'Questo sito può mostrare annunci di Google?',
		short: 'Google riceverebbe il tuo indirizzo IP e l’indirizzo di questa pagina, e userebbe i cookie. Se dici di no, tutto funziona allo stesso modo.',
		yes: 'Consenti gli annunci',
		no: 'Niente annunci',
		more: 'Che cosa significa',
		saidYes: 'Gli annunci possono comparire dalla prossima volta che apri il sito. Puoi cambiare idea in {settings}, alla voce {tab}.',
		saidNo: 'Niente annunci. Puoi cambiare idea in {settings}, alla voce {tab}.',
		ok: 'OK',
		setting: 'Annunci di Google',
		settingHelp: 'Google riceve il tuo indirizzo IP e l’indirizzo della pagina, e usa i cookie. Se è disattivato, da Google non si carica nulla che riguardi gli annunci.',
		title: 'Annunci di Google',
		body: [
			'Gli annunci sono disattivati finché non li consenti. Fino ad allora da Google non si carica nulla che riguardi gli annunci, e tutto nell’app funziona allo stesso modo.',
			'Se li consenti, il tuo browser carica gli annunci da Google AdSense. Google riceve allora il tuo indirizzo IP, alcune informazioni di base sul browser e sul dispositivo, e l’indirizzo della pagina in cui ti trovi, che può contenere le parole che stai cercando. Google e le aziende con cui lavora possono usare cookie e sistemi di memorizzazione simili per limitare quante volte vedi un annuncio, contare le visualizzazioni e impedire le frodi.',
			'A Google chiediamo solo annunci non personalizzati. Sono scelti in base alla pagina e alla tua posizione generale, non in base a ciò che hai fatto prima su questo o su altri siti.',
			'Google tratta queste informazioni secondo la propria informativa sulla privacy, e i suoi server possono trovarsi fuori dall’Arabia Saudita. A noi arrivano solo i totali, per esempio quanti annunci sono stati visti, mai chi li ha visti.',
			'Ci basiamo sul tuo consenso. Puoi ritirarlo in qualsiasi momento in {settings}, alla voce {tab}. Da quel momento non si chiedono altri annunci, e i cookie pubblicitari salvati a nome di questo sito vengono rimossi. I cookie di Google si possono eliminare dalle impostazioni del browser.',
			'La tua risposta e la sua data restano solo su questo dispositivo. Le pagine in persiano non hanno annunci, e non ne compaiono accanto a una parola che un dizionario segnala come offensiva.'
		],
		google: 'Come Google utilizza le informazioni provenienti dai siti che usano i suoi servizi'
	},
	fa: {
		label: 'تبلیغات',
		question: 'آیا این سایت می‌تواند تبلیغات Google را نشان دهد؟',
		short: 'Google نشانی IP شما و نشانی این صفحه را دریافت می‌کند و از کوکی استفاده می‌کند. اگر نه بگویید، همه‌چیز مثل قبل کار می‌کند.',
		yes: 'اجازهٔ تبلیغات',
		no: 'بدون تبلیغات',
		more: 'یعنی چه',
		saidYes: 'از دفعهٔ بعد که سایت را باز کنید ممکن است تبلیغات نشان داده شود. می‌توانید این را در «{settings}»، بخش «{tab}» تغییر دهید.',
		saidNo: 'تبلیغی نشان داده نمی‌شود. می‌توانید این را در «{settings}»، بخش «{tab}» تغییر دهید.',
		ok: 'باشه',
		setting: 'تبلیغات Google',
		settingHelp: 'Google نشانی IP شما و نشانی صفحه را دریافت می‌کند و از کوکی استفاده می‌کند. وقتی خاموش است، هیچ چیز مربوط به تبلیغات از Google بار نمی‌شود. صفحه‌های فارسی در هر حال تبلیغ ندارند.',
		title: 'تبلیغات Google',
		body: [
			'تبلیغات تا وقتی اجازه ندهید خاموش است. تا آن زمان هیچ چیز مربوط به تبلیغات از Google بار نمی‌شود و همه‌چیز در برنامه مثل قبل کار می‌کند.',
			'اگر اجازه دهید، مرورگرتان تبلیغات را از Google AdSense بار می‌کند. آن‌گاه Google نشانی IP شما، اطلاعات پایه‌ای از مرورگر و دستگاهتان و نشانی صفحه‌ای را که در آن هستید دریافت می‌کند؛ این نشانی ممکن است واژه‌هایی را که جست‌وجو می‌کنید در بر داشته باشد. Google و شرکت‌هایی که با آن کار می‌کنند ممکن است از کوکی و فضای ذخیره‌سازی مشابه استفاده کنند تا تعداد دفعات دیدن هر تبلیغ را محدود کنند، بازدیدها را بشمارند و جلوی تقلب را بگیرند.',
			'ما از Google فقط تبلیغات غیرشخصی می‌خواهیم. این تبلیغات بر پایهٔ صفحه و مکان کلی شما انتخاب می‌شوند، نه بر پایهٔ آنچه پیش‌تر در این سایت یا سایت‌های دیگر انجام داده‌اید.',
			'Google این اطلاعات را طبق سیاست حریم خصوصی خودش به کار می‌برد و سرورهایش ممکن است بیرون از عربستان سعودی باشند. به دست ما فقط عددهای کلی می‌رسد، مانند تعداد تبلیغ‌های دیده‌شده، و هرگز نمی‌دانیم چه کسی آن‌ها را دیده است.',
			'این کار بر پایهٔ رضایت شماست. هر زمان بخواهید می‌توانید آن را در «{settings}»، بخش «{tab}» پس بگیرید. از آن پس تبلیغ دیگری درخواست نمی‌شود و کوکی‌های تبلیغاتی ذخیره‌شده به نام این سایت پاک می‌شوند. کوکی‌های خود Google را می‌توانید از تنظیمات مرورگرتان پاک کنید.',
			'پاسخ شما و تاریخ آن فقط روی همین دستگاه می‌ماند. صفحه‌های فارسی تبلیغ ندارند و کنار واژه‌ای که فرهنگ لغت آن را توهین‌آمیز نشان کرده تبلیغی نمی‌آید.'
		],
		google: 'Google از اطلاعات سایت‌هایی که از خدماتش استفاده می‌کنند چگونه استفاده می‌کند'
	}
};
