import type { Locale } from './i18n';
import type { StepKey, Verdict } from './mic';
import type { Unheard } from './speech';

/**
 * The microphone help. What stands between [[ and ]] is a menu's or a button's own name, shown as the
 * makers' English pages write it.
 */
export interface MicText {
	/** Why nothing was heard. */
	why: Record<Unheard, string>;
	whyBrave: string;
	title: string;
	browser: string;
	system: string;
	otherBrowser: string;
	otherLinux: string;
	verdict: Record<Verdict, string>;
	allow: string;
	other: string;
	names: string;
	guessed: string;
	open: string;
	close: string;
	steps: Record<StepKey, string>;
}

const en: MicText = {
	why: {
		unsupported: 'Speaking doesn’t work in this browser: it can’t turn speech into text for websites.',
		stuck: 'The browser didn’t start listening.',
		setup: 'This browser can hear speech only with a speech model of its own, and that isn’t on this device yet.',
		denied: 'The microphone is not allowed for this site.',
		nomic: 'No microphone was found.',
		nothing: 'Nothing was heard.',
		network: 'The browser’s speech service could not be reached. It needs a connection.',
		language: 'This browser can’t hear this language.'
	},
	whyBrave: 'Speaking doesn’t work here: Brave hears English only.',
	title: 'How to speak into the search box',
	browser: 'Browser',
	system: 'Device',
	otherBrowser: 'Another browser',
	otherLinux: 'Linux (another desktop)',
	verdict: {
		yes: 'Speaking works in {b} here. If nothing is heard, the microphone is probably blocked.',
		brave: 'Brave hears English only, and only after you turn it on once.',
		firefox: 'Firefox can hear speech from version 160, with a model it downloads. This app doesn’t start that download, so speaking doesn’t work in it yet.',
		no: '{b} can’t turn speech into text for websites on this device.',
		unsure: 'The makers of {b} don’t say whether it can turn speech into text on this device. It may not work.'
	},
	allow: 'Allow the microphone',
	other: 'Other ways to speak',
	names: 'Menu names are as in English.',
	guessed: 'Chosen from what your browser says. It stays on this device.',
	open: 'How to turn the microphone on',
	close: 'Close',
	steps: {
		siteChrome: 'In Chrome, open [[More > Settings > Privacy and security > Site settings > Microphone]], press this site under the blocked ones and set its microphone to [[Allow]].',
		siteChromeAndroid: 'In Chrome, open [[More > Settings > Site settings > Microphone]], tap this site under [[Blocked]], then [[Allow]].',
		siteChromeIos: 'In Chrome, tap the microphone at the left of the address bar and turn it on.',
		siteEdge: 'In Edge, open [[edge://settings/content/microphone]] and add this site under [[Allow]].',
		siteSafariMac: 'In Safari, press the page menu at the left of the address bar, choose [[Website Settings]] and allow the [[Microphone]].',
		siteFirefox: 'In Firefox, press the permissions icon at the left of the address bar and press × beside [[Blocked]]. Firefox asks again next time.',
		siteBrave: 'In Brave, open the site’s settings at the left of the address bar and allow the microphone.',
		siteOpera: 'In Opera, open [[Settings > Advanced > Privacy & security > Site settings > Microphone]] and let sites ask for it.',
		siteVivaldi: 'In Vivaldi, press the badge beside the address and allow the microphone, or open [[Settings > Web Pages > Default Permissions]].',
		siteAny: 'In the browser, open this site’s settings, usually beside the address, and allow the microphone.',
		sysWindows: 'In Windows, open [[Settings > Privacy & security > Microphone]]. Turn on microphone access and [[Let desktop apps access your microphone]].',
		sysMac: 'On the Mac, open [[System Settings > Privacy & Security > Microphone]] and turn it on for the browser.',
		sysGnome: 'In GNOME, open [[Settings > Sound]]. Under [[Input]], choose your microphone; the level moves when you speak.',
		sysKde: 'In Plasma, open [[System Settings]], then the sound page. Check your microphone under [[Recording]] and [[Input Devices]].',
		sysLinux: 'In your desktop’s sound settings, choose your microphone as the input and check that it isn’t muted.',
		sysChromeos: 'Press the time, then the gear. Open [[Privacy and security > Privacy controls]] and turn on [[Microphone access]].',
		sysAndroid: 'On the phone, open [[Settings > Security & privacy > Privacy > Privacy controls]] and turn on [[Microphone access]]. The browser’s own permission is in [[Settings > Apps]].',
		sysIos: 'On the iPhone or iPad, open [[Settings > Apps]], choose the browser and turn on [[Microphone]].',
		braveOn: 'From Brave 1.100, open [[brave://settings/privacy]], find [[On-device speech recognition]] and choose [[English]]. Brave then downloads about 700 MB.',
		dictWindows: 'Click in the search box and press [[Windows key + H]], then speak. It understands English and Italian, not Arabic or Persian.',
		dictMac: 'Turn on [[System Settings > Keyboard > Dictation]]. Then click in the search box and choose [[Edit > Start Dictation]]. It understands Arabic, English and Italian, not Persian.',
		dictAndroid: 'Tap the search box, then the microphone on the keyboard, and speak.',
		dictIos: 'Tap the search box, then the microphone on the keyboard, and speak. If it isn’t there, turn on [[Settings > General > Keyboard > Enable Dictation]]. It understands Arabic, English and Italian, not Persian.',
		dictNone: 'Linux has no dictation that comes with every desktop.',
		useWindows: 'Open this app in Chrome or Edge.',
		useMac: 'Open this app in Chrome, Safari or Edge.',
		useLinux: 'Open this app in Chrome.',
		useAndroid: 'Open this app in Chrome.'
	}
};

const ar: MicText = {
	why: {
		unsupported: 'الكلام لا يعمل في هذا المتصفح، فهو لا يحوّل الكلام إلى نص للمواقع.',
		stuck: 'لم يبدأ المتصفح بالاستماع.',
		setup: 'لا يسمع هذا المتصفح الكلام إلا بنموذج صوتي خاص به، وهو غير موجود على هذا الجهاز بعد.',
		denied: 'الميكروفون غير مسموح لهذا الموقع.',
		nomic: 'لم يُعثر على ميكروفون.',
		nothing: 'لم يُسمع شيء.',
		network: 'تعذر الوصول إلى خدمة الكلام في المتصفح، وهي تحتاج إلى اتصال.',
		language: 'لا يستطيع هذا المتصفح سماع هذه اللغة.'
	},
	whyBrave: 'الكلام لا يعمل هنا، فمتصفح Brave لا يسمع إلا الإنجليزية.',
	title: 'كيف تتكلم في مربع البحث',
	browser: 'المتصفح',
	system: 'الجهاز',
	otherBrowser: 'متصفح آخر',
	otherLinux: 'لينكس (سطح مكتب آخر)',
	verdict: {
		yes: 'الكلام يعمل في {b} هنا. إن لم يُسمع شيء فالميكروفون محظور غالبًا.',
		brave: 'لا يسمع Brave إلا الإنجليزية، وبعد أن تفعّل ذلك مرة واحدة.',
		firefox: 'يسمع Firefox الكلام منذ الإصدار 160 بنموذج ينزّله بنفسه. هذا التطبيق لا يبدأ ذلك التنزيل، فالكلام لا يعمل فيه بعد.',
		no: 'لا يحوّل {b} الكلام إلى نص للمواقع على هذا الجهاز.',
		unsure: 'لا يذكر صانعو {b} هل يحوّل الكلام إلى نص على هذا الجهاز. قد لا يعمل.'
	},
	allow: 'السماح بالميكروفون',
	other: 'طرق أخرى للكلام',
	names: 'أسماء القوائم كما هي بالإنجليزية.',
	guessed: 'اختيرت مما يذكره متصفحك، ويبقى ذلك على هذا الجهاز.',
	open: 'كيف تشغّل الميكروفون',
	close: 'إغلاق',
	steps: {
		siteChrome: 'في Chrome افتح [[More > Settings > Privacy and security > Site settings > Microphone]]، ثم اضغط هذا الموقع بين المواقع المحظورة واجعل الميكروفون [[Allow]].',
		siteChromeAndroid: 'في Chrome افتح [[More > Settings > Site settings > Microphone]]، ثم اضغط هذا الموقع تحت [[Blocked]] واختر [[Allow]].',
		siteChromeIos: 'في Chrome اضغط الميكروفون يسار شريط العنوان وشغّله.',
		siteEdge: 'في Edge افتح [[edge://settings/content/microphone]] وأضف هذا الموقع تحت [[Allow]].',
		siteSafariMac: 'في Safari اضغط قائمة الصفحة يسار شريط العنوان، ثم اختر [[Website Settings]] واسمح باستخدام [[Microphone]].',
		siteFirefox: 'في Firefox اضغط رمز الأذونات يسار شريط العنوان، ثم × بجانب [[Blocked]]. سيسألك Firefox من جديد في المرة القادمة.',
		siteBrave: 'في Brave افتح إعدادات الموقع يسار شريط العنوان واسمح بالميكروفون.',
		siteOpera: 'في Opera افتح [[Settings > Advanced > Privacy & security > Site settings > Microphone]] واسمح للمواقع بطلبه.',
		siteVivaldi: 'في Vivaldi اضغط الشارة بجانب العنوان واسمح بالميكروفون، أو افتح [[Settings > Web Pages > Default Permissions]].',
		siteAny: 'في المتصفح افتح إعدادات هذا الموقع، وتكون عادة بجانب العنوان، واسمح بالميكروفون.',
		sysWindows: 'في ويندوز افتح [[Settings > Privacy & security > Microphone]]، ثم شغّل الوصول إلى الميكروفون و[[Let desktop apps access your microphone]].',
		sysMac: 'على جهاز ماك افتح [[System Settings > Privacy & Security > Microphone]] وشغّله للمتصفح.',
		sysGnome: 'في GNOME افتح [[Settings > Sound]]، واختر الميكروفون تحت [[Input]]. يتحرك المؤشر حين تتكلم.',
		sysKde: 'في Plasma افتح [[System Settings]] ثم صفحة الصوت، وتحقق من الميكروفون تحت [[Recording]] و[[Input Devices]].',
		sysLinux: 'في إعدادات الصوت لسطح مكتبك اختر الميكروفون مدخلًا للصوت وتأكد أنه غير مكتوم.',
		sysChromeos: 'اضغط الساعة ثم الترس، وافتح [[Privacy and security > Privacy controls]] وشغّل [[Microphone access]].',
		sysAndroid: 'على الهاتف افتح [[Settings > Security & privacy > Privacy > Privacy controls]] وشغّل [[Microphone access]]. إذن المتصفح نفسه في [[Settings > Apps]].',
		sysIos: 'على الآيفون أو الآيباد افتح [[Settings > Apps]]، ثم اختر المتصفح وشغّل [[Microphone]].',
		braveOn: 'منذ إصدار Brave 1.100 افتح [[brave://settings/privacy]]، وابحث عن [[On-device speech recognition]] واختر [[English]]. ينزّل Brave بعدها نحو 700 ميغابايت.',
		dictWindows: 'اضغط داخل مربع البحث ثم [[Windows key + H]] وتكلم. تفهم الإنجليزية والإيطالية، لا العربية ولا الفارسية.',
		dictMac: 'شغّل [[System Settings > Keyboard > Dictation]]، ثم اضغط داخل مربع البحث واختر [[Edit > Start Dictation]]. تفهم العربية والإنجليزية والإيطالية، لا الفارسية.',
		dictAndroid: 'اضغط مربع البحث، ثم الميكروفون على لوحة المفاتيح، وتكلم.',
		dictIos: 'اضغط مربع البحث، ثم الميكروفون على لوحة المفاتيح، وتكلم. إن لم تجده فشغّل [[Settings > General > Keyboard > Enable Dictation]]. يفهم العربية والإنجليزية والإيطالية، لا الفارسية.',
		dictNone: 'ليس في لينكس إملاء صوتي يأتي مع كل سطح مكتب.',
		useWindows: 'افتح هذا التطبيق في Chrome أو Edge.',
		useMac: 'افتح هذا التطبيق في Chrome أو Safari أو Edge.',
		useLinux: 'افتح هذا التطبيق في Chrome.',
		useAndroid: 'افتح هذا التطبيق في Chrome.'
	}
};

const it: MicText = {
	why: {
		unsupported: 'La voce non funziona in questo browser: non può trasformare il parlato in testo per i siti.',
		stuck: 'Il browser non ha iniziato ad ascoltare.',
		setup: 'Questo browser sente la voce solo con un suo modello, che non è ancora su questo dispositivo.',
		denied: 'Il microfono non è consentito per questo sito.',
		nomic: 'Nessun microfono trovato.',
		nothing: 'Non si è sentito nulla.',
		network: 'Il servizio vocale del browser non è raggiungibile. Serve una connessione.',
		language: 'Questo browser non sente questa lingua.'
	},
	whyBrave: 'Qui la voce non funziona: Brave sente solo l’inglese.',
	title: 'Come parlare nella casella di ricerca',
	browser: 'Browser',
	system: 'Dispositivo',
	otherBrowser: 'Un altro browser',
	otherLinux: 'Linux (un altro desktop)',
	verdict: {
		yes: 'La voce funziona in {b} qui. Se non si sente nulla, probabilmente il microfono è bloccato.',
		brave: 'Brave sente solo l’inglese, e solo dopo che lo attivi una volta.',
		firefox: 'Firefox sente la voce dalla versione 160, con un modello che scarica da sé. Questa app non avvia quel download, quindi per ora la voce non vi funziona.',
		no: '{b} non può trasformare il parlato in testo per i siti su questo dispositivo.',
		unsure: 'Chi fa {b} non dice se può trasformare il parlato in testo su questo dispositivo. Potrebbe non funzionare.'
	},
	allow: 'Consenti il microfono',
	other: 'Altri modi per parlare',
	names: 'I nomi dei menu sono come in inglese.',
	guessed: 'Scelti da ciò che dice il tuo browser. Restano su questo dispositivo.',
	open: 'Come attivare il microfono',
	close: 'Chiudi',
	steps: {
		siteChrome: 'In Chrome apri [[More > Settings > Privacy and security > Site settings > Microphone]], premi questo sito tra quelli bloccati e imposta il microfono su [[Allow]].',
		siteChromeAndroid: 'In Chrome apri [[More > Settings > Site settings > Microphone]], tocca questo sito sotto [[Blocked]], poi [[Allow]].',
		siteChromeIos: 'In Chrome tocca il microfono a sinistra della barra degli indirizzi e attivalo.',
		siteEdge: 'In Edge apri [[edge://settings/content/microphone]] e aggiungi questo sito sotto [[Allow]].',
		siteSafariMac: 'In Safari premi il menu della pagina a sinistra della barra degli indirizzi, scegli [[Website Settings]] e consenti [[Microphone]].',
		siteFirefox: 'In Firefox premi l’icona dei permessi a sinistra della barra degli indirizzi, poi × accanto a [[Blocked]]. La prossima volta Firefox chiederà di nuovo.',
		siteBrave: 'In Brave apri le impostazioni del sito a sinistra della barra degli indirizzi e consenti il microfono.',
		siteOpera: 'In Opera apri [[Settings > Advanced > Privacy & security > Site settings > Microphone]] e lascia che i siti lo chiedano.',
		siteVivaldi: 'In Vivaldi premi il simbolo accanto all’indirizzo e consenti il microfono, oppure apri [[Settings > Web Pages > Default Permissions]].',
		siteAny: 'Nel browser apri le impostazioni di questo sito, di solito accanto all’indirizzo, e consenti il microfono.',
		sysWindows: 'In Windows apri [[Settings > Privacy & security > Microphone]]. Attiva l’accesso al microfono e [[Let desktop apps access your microphone]].',
		sysMac: 'Sul Mac apri [[System Settings > Privacy & Security > Microphone]] e attivalo per il browser.',
		sysGnome: 'In GNOME apri [[Settings > Sound]]. Sotto [[Input]] scegli il microfono; il livello si muove quando parli.',
		sysKde: 'In Plasma apri [[System Settings]], poi la pagina dell’audio. Controlla il microfono sotto [[Recording]] e [[Input Devices]].',
		sysLinux: 'Nelle impostazioni audio del tuo desktop scegli il microfono come ingresso e controlla che non sia muto.',
		sysChromeos: 'Premi l’ora, poi l’ingranaggio. Apri [[Privacy and security > Privacy controls]] e attiva [[Microphone access]].',
		sysAndroid: 'Sul telefono apri [[Settings > Security & privacy > Privacy > Privacy controls]] e attiva [[Microphone access]]. Il permesso del browser è in [[Settings > Apps]].',
		sysIos: 'Su iPhone o iPad apri [[Settings > Apps]], scegli il browser e attiva [[Microphone]].',
		braveOn: 'Da Brave 1.100 apri [[brave://settings/privacy]], cerca [[On-device speech recognition]] e scegli [[English]]. Brave scarica allora circa 700 MB.',
		dictWindows: 'Fai clic nella casella di ricerca e premi [[Windows key + H]], poi parla. Capisce inglese e italiano, non arabo né persiano.',
		dictMac: 'Attiva [[System Settings > Keyboard > Dictation]]. Poi fai clic nella casella di ricerca e scegli [[Edit > Start Dictation]]. Capisce arabo, inglese e italiano, non il persiano.',
		dictAndroid: 'Tocca la casella di ricerca, poi il microfono sulla tastiera, e parla.',
		dictIos: 'Tocca la casella di ricerca, poi il microfono sulla tastiera, e parla. Se non c’è, attiva [[Settings > General > Keyboard > Enable Dictation]]. Capisce arabo, inglese e italiano, non il persiano.',
		dictNone: 'Linux non ha una dettatura presente in ogni desktop.',
		useWindows: 'Apri questa app in Chrome o Edge.',
		useMac: 'Apri questa app in Chrome, Safari o Edge.',
		useLinux: 'Apri questa app in Chrome.',
		useAndroid: 'Apri questa app in Chrome.'
	}
};

const fa: MicText = {
	why: {
		unsupported: 'گفتار در این مرورگر کار نمی‌کند؛ نمی‌تواند گفتار را برای سایت‌ها به متن تبدیل کند.',
		stuck: 'مرورگر گوش دادن را آغاز نکرد.',
		setup: 'این مرورگر گفتار را فقط با مدل خودش می‌شنود و آن هنوز روی این دستگاه نیست.',
		denied: 'میکروفون برای این سایت مجاز نیست.',
		nomic: 'میکروفونی پیدا نشد.',
		nothing: 'چیزی شنیده نشد.',
		network: 'سرویس گفتار مرورگر در دسترس نیست. به اتصال نیاز دارد.',
		language: 'این مرورگر نمی‌تواند این زبان را بشنود.'
	},
	whyBrave: 'گفتار اینجا کار نمی‌کند؛ Brave فقط انگلیسی را می‌شنود.',
	title: 'چگونه در کادر جستجو صحبت کنید',
	browser: 'مرورگر',
	system: 'دستگاه',
	otherBrowser: 'مرورگری دیگر',
	otherLinux: 'لینوکس (میزکاری دیگر)',
	verdict: {
		yes: 'گفتار در {b} اینجا کار می‌کند. اگر چیزی شنیده نشد، میکروفون احتمالاً مسدود است.',
		brave: 'Brave فقط انگلیسی را می‌شنود، آن هم پس از آنکه یک بار روشنش کنید.',
		firefox: 'Firefox از نسخهٔ 160 گفتار را با مدلی که خودش دانلود می‌کند می‌شنود. این برنامه آن دانلود را آغاز نمی‌کند، پس گفتار هنوز در آن کار نمی‌کند.',
		no: '{b} روی این دستگاه نمی‌تواند گفتار را برای سایت‌ها به متن تبدیل کند.',
		unsure: 'سازندگان {b} نمی‌گویند که روی این دستگاه گفتار را به متن تبدیل می‌کند یا نه. شاید کار نکند.'
	},
	allow: 'اجازه دادن به میکروفون',
	other: 'راه‌های دیگر برای صحبت کردن',
	names: 'نام منوها به انگلیسی است.',
	guessed: 'از آنچه مرورگرتان می‌گوید انتخاب شده و روی همین دستگاه می‌ماند.',
	open: 'چگونه میکروفون را روشن کنید',
	close: 'بستن',
	steps: {
		siteChrome: 'در Chrome به [[More > Settings > Privacy and security > Site settings > Microphone]] بروید، این سایت را میان سایت‌های مسدود بزنید و میکروفون را [[Allow]] کنید.',
		siteChromeAndroid: 'در Chrome به [[More > Settings > Site settings > Microphone]] بروید، زیر [[Blocked]] این سایت را بزنید، سپس [[Allow]].',
		siteChromeIos: 'در Chrome میکروفون سمت چپ نوار نشانی را بزنید و روشنش کنید.',
		siteEdge: 'در Edge نشانی [[edge://settings/content/microphone]] را باز کنید و این سایت را زیر [[Allow]] بیفزایید.',
		siteSafariMac: 'در Safari منوی صفحه را در سمت چپ نوار نشانی بزنید، [[Website Settings]] را انتخاب کنید و به [[Microphone]] اجازه دهید.',
		siteFirefox: 'در Firefox نماد مجوزها را در سمت چپ نوار نشانی بزنید، سپس × کنار [[Blocked]]. Firefox بار بعد دوباره می‌پرسد.',
		siteBrave: 'در Brave تنظیمات سایت را در سمت چپ نوار نشانی باز کنید و به میکروفون اجازه دهید.',
		siteOpera: 'در Opera به [[Settings > Advanced > Privacy & security > Site settings > Microphone]] بروید و بگذارید سایت‌ها درخواستش کنند.',
		siteVivaldi: 'در Vivaldi نشان کنار نشانی را بزنید و به میکروفون اجازه دهید، یا [[Settings > Web Pages > Default Permissions]] را باز کنید.',
		siteAny: 'در مرورگر تنظیمات این سایت را، که معمولاً کنار نشانی است، باز کنید و به میکروفون اجازه دهید.',
		sysWindows: 'در ویندوز به [[Settings > Privacy & security > Microphone]] بروید. دسترسی به میکروفون و [[Let desktop apps access your microphone]] را روشن کنید.',
		sysMac: 'در مک به [[System Settings > Privacy & Security > Microphone]] بروید و آن را برای مرورگر روشن کنید.',
		sysGnome: 'در GNOME به [[Settings > Sound]] بروید. زیر [[Input]] میکروفون خود را انتخاب کنید؛ هنگام صحبت نشانگر حرکت می‌کند.',
		sysKde: 'در Plasma به [[System Settings]] و سپس صفحهٔ صدا بروید. میکروفون را زیر [[Recording]] و [[Input Devices]] بررسی کنید.',
		sysLinux: 'در تنظیمات صدای میزکار خود میکروفون را به‌عنوان ورودی انتخاب کنید و ببینید بی‌صدا نباشد.',
		sysChromeos: 'ساعت و سپس چرخ‌دنده را بزنید. [[Privacy and security > Privacy controls]] را باز کنید و [[Microphone access]] را روشن کنید.',
		sysAndroid: 'در گوشی به [[Settings > Security & privacy > Privacy > Privacy controls]] بروید و [[Microphone access]] را روشن کنید. مجوز خود مرورگر در [[Settings > Apps]] است.',
		sysIos: 'در آیفون یا آیپد به [[Settings > Apps]] بروید، مرورگر را انتخاب کنید و [[Microphone]] را روشن کنید.',
		braveOn: 'از Brave 1.100 به [[brave://settings/privacy]] بروید، [[On-device speech recognition]] را بیابید و [[English]] را انتخاب کنید. Brave سپس نزدیک 700 مگابایت دانلود می‌کند.',
		dictWindows: 'در کادر جستجو کلیک کنید و [[Windows key + H]] را بزنید، سپس صحبت کنید. انگلیسی و ایتالیایی را می‌فهمد، نه عربی و فارسی.',
		dictMac: '[[System Settings > Keyboard > Dictation]] را روشن کنید. سپس در کادر جستجو کلیک کنید و [[Edit > Start Dictation]] را بزنید. عربی، انگلیسی و ایتالیایی را می‌فهمد، نه فارسی.',
		dictAndroid: 'کادر جستجو و سپس میکروفون روی صفحه‌کلید را بزنید و صحبت کنید.',
		dictIos: 'کادر جستجو و سپس میکروفون روی صفحه‌کلید را بزنید و صحبت کنید. اگر نبود، [[Settings > General > Keyboard > Enable Dictation]] را روشن کنید. عربی، انگلیسی و ایتالیایی را می‌فهمد، نه فارسی.',
		dictNone: 'لینوکس دیکته‌ای که در همهٔ میزکارها باشد ندارد.',
		useWindows: 'این برنامه را در Chrome یا Edge باز کنید.',
		useMac: 'این برنامه را در Chrome، Safari یا Edge باز کنید.',
		useLinux: 'این برنامه را در Chrome باز کنید.',
		useAndroid: 'این برنامه را در Chrome باز کنید.'
	}
};

export const MIC_TEXT: Record<Locale, MicText> = { ar, en, it, fa };
