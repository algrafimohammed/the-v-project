import type { Locale } from './i18n';
import { NAME_AR, NAME_LATIN } from './name.ts';

/**
 * The privacy page, in the four interface languages. It describes only what the public version does:
 * no accounts, no analytics, no contribution form that sends anything, and a report box that sends
 * only what its visitor writes (src/worker/index.ts). Keep it true to the code: when the app starts
 * sending or keeping anything new, change this page first. The address people write to is the one on
 * the About tab (contact.ts).
 */
export interface PrivacySection {
	id: string;
	title: string;
	body: string[];
}

export interface Privacy {
	/** Page title and menu label. */
	title: string;
	/** Link text on the About page. */
	link: string;
	/** Shown at the top until the owner has read and approved the text. */
	draft: string;
	/** "Last updated" label before the date. */
	updated: string;
	intro: string;
	sections: PrivacySection[];
	/** The sentence that holds the contact address, with {a} where the address goes. */
	contact: string;
	/** Used in place of intro, account and rights once Google sign-in is live (PRIVACY_SIGNIN). */
	signin: { intro: string; account: PrivacySection; rights: PrivacySection };
}

/** The day this text last changed (shown on the page). */
export const PRIVACY_UPDATED = '2027-01-01';

/** True while the owner has not yet read and approved the text. */
export const PRIVACY_DRAFT = true;

/**
 * True once Google sign-in is live. The account section, and the intro and rights that go with it, show
 * only then. Their text is a draft for the owner: the list of what is kept must match what the sign-in
 * really stores, and the idle period is still to be chosen.
 */
export const PRIVACY_SIGNIN = false;

export const PRIVACY: Record<Locale, Privacy> = {
	en: {
		title: 'Privacy',
		link: 'Privacy',
		draft: 'Draft: this page is waiting for the site owner’s review.',
		updated: 'Last updated',
		intro:
			`${NAME_LATIN} has no accounts, no ads, no analytics and no tracking. What you look up, save or type stays in your browser. We receive nothing unless you choose to send a report or a comment.`,
		sections: [
			{
				id: 'device',
				title: 'What stays on your device',
				body: [
					'The app keeps these in your browser’s own storage on this device: your settings (such as theme, look, interface language, menu, card size and the language of voice search), the canvases you save with their circles, notes, shapes and etymology trees, pronunciations you write for words, words you suggest on the words page, a report you have started but not sent, how long you have used the app (so that help hints come at the right time), the dictionaries you download, word files kept so the app works offline, and any fonts you add from your own files.',
					'None of this is sent to us or to anyone else, except a report once you press Send. To delete it, clear this site’s data in your browser’s settings. That also deletes what you saved, so keep a copy of anything you need first.'
				]
			},
			{
				id: 'host',
				title: 'What the host sees',
				body: [
					'The site is served by Cloudflare. Like any web host, Cloudflare receives your IP address, the address of each page or file your browser asks for (which can include a word you look up) and basic details of your browser, so that it can deliver the site and protect it from attacks.',
					'We have not turned on visitor logs or analytics, so we do not receive this information. Cloudflare handles it under its own privacy policy, and its servers can be outside Saudi Arabia.',
					'Everything the app needs, including its fonts, loads from this site itself. No outside scripts, fonts or images are loaded.'
				]
			},
			{
				id: 'speech',
				title: 'Microphone and reading aloud',
				body: [
					'Search by voice and reading aloud use your browser’s own speech features. The microphone is used only after you press the microphone button, and your browser asks your permission first.',
					'Depending on your browser, the sound or the text may go to the company that makes it to be turned into text or speech: for example Google in Chrome, Microsoft in Edge or Apple in Safari. On a computer, Brave listens on your device, in English only, once you turn this on in its settings. In Firefox, voice search doesn’t work in the app yet. The app itself never receives, keeps or sends any recording.'
				]
			},
			{
				id: 'links',
				title: 'Links to other sites',
				body: [
					'Some cards link to other sites, such as Wiktionary, Wikidata, Forvo, Tatoeba (for example sentences) and the dictionaries the data comes from. They open in a new tab, only when you choose them, and those sites have their own privacy policies. The app does not tell them which page you came from.'
				]
			},
			{
				id: 'contribute',
				title: 'The contributions page',
				body: [
					'The contributions page is a preview. What you type there stays on the open page and is gone when you leave it. Nothing is saved or sent.',
					'If the app later starts accepting contributions, this page will be updated first and the form will ask for your consent before anything is sent.'
				]
			},
			{
				id: 'reports',
				title: 'Reports and comments',
				body: [
					'The settings have a box for reporting a problem or sending a comment. It sends something only when you press Send: what you wrote, and the details the box shows under it, which are the page you were on, the words on the screen, your browser and kind of device (such as “Chrome 143, Windows”) and the app’s version. It sends no name, email address or IP address.',
					'Reports go through this site’s own small program on Cloudflare, which keeps and logs nothing, to a private list on GitHub, a Microsoft company with servers in the United States. The app’s maker reads them there with the help of an AI assistant, Claude, made by Anthropic in the United States. Please don’t write personal details in a report. Each report is deleted one year after it arrives.',
					'To have a report deleted sooner, write to us at the address below and quote its words, because a report carries nothing that says who sent it.'
				]
			},
			{
				id: 'rights',
				title: 'Your data and your rights',
				body: [
					'We keep no account or profile about you. The only personal data that can reach us is what you write in a report yourself. What is stored on your device is under your control.',
					'The site is run by Mohammed Algrafi from Saudi Arabia, and this policy is written with the Saudi Personal Data Protection Law in mind.'
				]
			}
		],
		contact: 'For any question about privacy, write to {a}.',
		signin: {
			intro:
				`${NAME_LATIN} has no ads, no analytics and no tracking. You can use it without an account, and then what you look up, save or type stays in your browser. If you sign in with Google, we keep only what the section “Your account” lists, to bring your saved work to each device where you sign in.`,
			account: {
				id: 'account',
				title: 'Your account (only if you sign in)',
				body: [
					'When you sign in with Google, Google sends us your account’s ID, your email address and your name. We keep these, and the diagrams, canvases and notes you save, so that they appear on every device where you sign in. We ask for your consent first, and we use them for nothing else: no ads, no emails you didn’t ask for, and no sharing with anyone.',
					'This data is stored on Google Cloud servers in Dammam, Saudi Arabia. Google signs you in under its own privacy policy, so Google knows that you used this site.',
					'You can download everything we keep about you, or delete your account, at any time in Settings. Deleting your account removes this data from our servers. An account not used for [period not chosen yet] is deleted after a warning.',
					'If this data ever leaks in a way that could harm you, we will tell the Saudi Data and AI Authority (SDAIA) within 72 hours and tell you without delay.'
				]
			},
			rights: {
				id: 'rights',
				title: 'Your data and your rights',
				body: [
					'Under the Saudi Personal Data Protection Law you can ask what we keep about you, get a copy, have it corrected and have it deleted. Most of this is in Settings. For anything else, write to us at the address below, and we answer within 30 days. You can withdraw your consent at any time by deleting your account.',
					'The site is run by Mohammed Algrafi from Saudi Arabia.'
				]
			}
		}
	},
	ar: {
		title: 'الخصوصية',
		link: 'الخصوصية',
		draft: 'مسودة: هذه الصفحة بانتظار مراجعة صاحب الموقع.',
		updated: 'آخر تحديث',
		intro:
			`لا يوجد في ${NAME_AR} حسابات ولا إعلانات ولا أدوات تحليل ولا تتبع. ما تبحث عنه أو تحفظه أو تكتبه يبقى في متصفحك، ولا يصل إلينا شيء إلا إن اخترت أن ترسل بلاغًا أو تعليقًا.`,
		sections: [
			{
				id: 'device',
				title: 'ما يبقى على جهازك',
				body: [
					'يحفظ التطبيق في مساحة التخزين الخاصة بمتصفحك على هذا الجهاز: إعداداتك (مثل السمة والمظهر ولغة الواجهة والقائمة وحجم البطاقات ولغة البحث بالصوت)، واللوحات التي تحفظها بما فيها من دوائر وملاحظات وأشكال وأشجار تأصيل، والنطق الذي تكتبه للكلمات، والكلمات التي تقترحها في صفحة الكلمات، والبلاغ الذي بدأت كتابته ولم ترسله، والمدة التي استعملت فيها التطبيق (لتظهر تلميحات المساعدة في وقتها)، والمعاجم التي تنزّلها، وملفات الكلمات المحفوظة ليعمل التطبيق دون اتصال، وأي خطوط تضيفها من ملفاتك.',
					'لا يُرسل شيء من ذلك إلينا ولا إلى غيرنا، إلا البلاغ حين تضغط «إرسال». ولحذفه امسح بيانات هذا الموقع من إعدادات متصفحك. سيحذف ذلك ما حفظته أيضًا، فاحتفظ بنسخة مما تحتاجه قبل ذلك.'
				]
			},
			{
				id: 'host',
				title: 'ما يراه مزوّد الاستضافة',
				body: [
					'تقدّم شركة Cloudflare هذا الموقع. وكأي مزوّد استضافة، تتلقى Cloudflare عنوان IP الخاص بك، وعنوان كل صفحة أو ملف يطلبه متصفحك (وقد يتضمن كلمة تبحث عنها)، وبيانات أساسية عن متصفحك، لتوصل الموقع إليك وتحميه من الهجمات.',
					'لم نفعّل سجلات الزوار ولا أدوات التحليل، فلا تصل إلينا هذه البيانات. وتتعامل Cloudflare معها وفق سياسة الخصوصية الخاصة بها، وقد تكون خوادمها خارج المملكة العربية السعودية.',
					'كل ما يحتاجه التطبيق، ومنه خطوطه، يُحمَّل من هذا الموقع نفسه. لا تُحمَّل أي نصوص برمجية أو خطوط أو صور من مواقع أخرى.'
				]
			},
			{
				id: 'speech',
				title: 'الميكروفون والقراءة بصوت مسموع',
				body: [
					'يستخدم البحث بالصوت والقراءة بصوت مسموع ميزات الكلام في متصفحك نفسه. ولا يُستخدم الميكروفون إلا بعد أن تضغط زر الميكروفون، ويطلب متصفحك إذنك أولًا.',
					'بحسب متصفحك، قد يُرسل الصوت أو النص إلى الشركة المطوِّرة للمتصفح لتحويله إلى نص أو كلام: مثل Google في Chrome، وMicrosoft في Edge، وApple في Safari. أما Brave على الحاسوب فيتعرّف على الكلام على جهازك، وبالإنجليزية وحدها، بعد أن تفعّل ذلك في إعداداته. وفي Firefox لا يعمل البحث بالصوت في التطبيق بعد. والتطبيق نفسه لا يتلقى أي تسجيل ولا يحفظه ولا يرسله.'
				]
			},
			{
				id: 'links',
				title: 'الروابط إلى مواقع أخرى',
				body: [
					'تحتوي بعض البطاقات على روابط إلى مواقع أخرى، مثل ويكاموس (Wiktionary) وويكي بيانات (Wikidata) وForvo وTatoeba (لأمثلة الجمل) والمعاجم التي أُخذت منها البيانات. تُفتح في علامة تبويب جديدة، ولا تُفتح إلا حين تختارها، ولتلك المواقع سياسات خصوصية خاصة بها. ولا يخبرها التطبيق بالصفحة التي جئت منها.'
				]
			},
			{
				id: 'contribute',
				title: 'صفحة المساهمات',
				body: [
					'صفحة المساهمات معاينة فقط. ما تكتبه فيها يبقى في الصفحة المفتوحة ويزول حين تغادرها. لا يُحفظ شيء ولا يُرسل.',
					'إن بدأ التطبيق لاحقًا باستقبال المساهمات، فستُحدَّث هذه الصفحة أولًا، وسيطلب النموذج موافقتك قبل إرسال أي شيء.'
				]
			},
			{
				id: 'reports',
				title: 'البلاغات والتعليقات',
				body: [
					'في الإعدادات مربع للإبلاغ عن مشكلة أو إرسال تعليق. لا يرسل شيئًا إلا حين تضغط «إرسال»، فيرسل ما كتبته مع التفاصيل التي يعرضها تحته: الصفحة التي كنت فيها، والكلمات الظاهرة على الشاشة، ومتصفحك ونوع جهازك (مثل «Chrome 143, Windows»)، وإصدار التطبيق. ولا يرسل اسمًا ولا بريدًا إلكترونيًا ولا عنوان IP.',
					'تمرّ البلاغات عبر برنامج صغير خاص بهذا الموقع على Cloudflare، لا يحفظ شيئًا ولا يسجّله، إلى قائمة خاصة على GitHub، وهي شركة تابعة لـ Microsoft وخوادمها في الولايات المتحدة. يقرؤها هناك صاحب التطبيق بمساعدة مساعد ذكاء اصطناعي هو Claude من شركة Anthropic في الولايات المتحدة. فنرجو ألا تكتب في البلاغ بيانات شخصية. ويُحذف كل بلاغ بعد سنة من وصوله.',
					'لحذف بلاغ أرسلته قبل ذلك، راسلنا على العنوان أدناه واذكر نصه، لأن البلاغ لا يحمل ما يدل على مرسله.'
				]
			},
			{
				id: 'rights',
				title: 'بياناتك وحقوقك',
				body: [
					'لا نحتفظ بحساب ولا ملف تعريفي عنك. والبيانات الشخصية الوحيدة التي قد تصل إلينا هي ما تكتبه بنفسك في بلاغ. وما يُخزَّن على جهازك تحت تصرفك.',
					'يدير الموقع محمد القرافي من المملكة العربية السعودية، وقد كُتبت هذه السياسة مع مراعاة نظام حماية البيانات الشخصية في المملكة.'
				]
			}
		],
		contact: 'لأي سؤال عن الخصوصية، راسلنا على {a}.',
		signin: {
			intro:
				`لا يوجد في ${NAME_AR} إعلانات ولا أدوات تحليل ولا تتبع. يمكنك استخدامه دون حساب، وعندها يبقى ما تبحث عنه أو تحفظه أو تكتبه في متصفحك. وإن سجّلت الدخول بحساب Google فلا نحتفظ إلا بما يذكره قسم «حسابك»، لنوصل ما حفظته إلى كل جهاز تسجّل الدخول منه.`,
			account: {
				id: 'account',
				title: 'حسابك (إن سجّلت الدخول فقط)',
				body: [
					'حين تسجّل الدخول بحساب Google، ترسل إلينا Google معرّف حسابك وبريدك الإلكتروني واسمك. نحتفظ بها مع المخططات واللوحات والملاحظات التي تحفظها، لتظهر على كل جهاز تسجّل الدخول منه. نطلب موافقتك أولًا، ولا نستخدمها لأي غرض آخر: لا إعلانات، ولا رسائل لم تطلبها، ولا مشاركة مع أحد.',
					'تُخزَّن هذه البيانات على خوادم Google Cloud في الدمام بالمملكة العربية السعودية. وتتولى Google تسجيل دخولك وفق سياسة الخصوصية الخاصة بها، فتعلم Google أنك استخدمت هذا الموقع.',
					'يمكنك في أي وقت من الإعدادات تنزيل كل ما نحتفظ به عنك، أو حذف حسابك. وحذف الحساب يزيل هذه البيانات من خوادمنا. والحساب الذي لا يُستخدم مدة [لم تُحدَّد المدة بعد] يُحذف بعد تنبيه.',
					'إن تسرّبت هذه البيانات يومًا على نحو قد يضرّك، فسنبلغ الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا) خلال 72 ساعة، ونبلغك دون تأخير.'
				]
			},
			rights: {
				id: 'rights',
				title: 'بياناتك وحقوقك',
				body: [
					'بموجب نظام حماية البيانات الشخصية في المملكة، يحق لك أن تعرف ما نحتفظ به عنك، وأن تحصل على نسخة منه، وأن تطلب تصحيحه وحذفه. معظم ذلك متاح في الإعدادات. ولأي طلب آخر راسلنا على العنوان أدناه، ونرد خلال 30 يومًا. ويمكنك سحب موافقتك في أي وقت بحذف حسابك.',
					'يدير الموقع محمد القرافي من المملكة العربية السعودية.'
				]
			}
		}
	},
	fa: {
		title: 'حریم خصوصی',
		link: 'حریم خصوصی',
		draft: 'پیش‌نویس: این صفحه در انتظار بازبینی صاحب سایت است.',
		updated: 'آخرین به‌روزرسانی',
		intro:
			`${NAME_AR} حساب کاربری، تبلیغ، ابزار آمارگیری و ردیابی ندارد. آنچه جست‌وجو می‌کنید، ذخیره می‌کنید یا می‌نویسید در مرورگر شما می‌ماند و چیزی به دست ما نمی‌رسد، مگر اینکه خودتان گزارش یا نظری بفرستید.`,
		sections: [
			{
				id: 'device',
				title: 'آنچه روی دستگاه شما می‌ماند',
				body: [
					'برنامه این‌ها را در فضای ذخیره‌سازی خود مرورگرتان روی همین دستگاه نگه می‌دارد: تنظیمات شما (مانند پوسته، ظاهر، زبان رابط، منو، اندازهٔ کارت‌ها و زبان جست‌وجوی صوتی)، بوم‌هایی که ذخیره می‌کنید با دایره‌ها، یادداشت‌ها، شکل‌ها و درخت‌های ریشه‌شناسی‌شان، تلفظ‌هایی که برای واژه‌ها می‌نویسید، واژه‌هایی که در صفحهٔ واژه‌ها پیشنهاد می‌کنید، گزارشی که شروع کرده‌اید و هنوز نفرستاده‌اید، مدتی که از برنامه استفاده کرده‌اید (تا راهنماها به‌موقع بیایند)، واژه‌نامه‌هایی که دانلود می‌کنید، فایل‌های واژه‌ای که برای کار بدون اینترنت نگه داشته می‌شوند، و هر قلمی که از فایل‌های خودتان اضافه کنید.',
					'هیچ‌کدام از این‌ها برای ما یا هیچ کس دیگری فرستاده نمی‌شود، جز گزارشی که پس از زدن دکمهٔ «ارسال» فرستاده می‌شود. برای پاک کردنشان، داده‌های این سایت را از تنظیمات مرورگرتان پاک کنید. این کار آنچه را ذخیره کرده‌اید هم پاک می‌کند، پس پیش از آن از هر چه لازم دارید نسخه‌ای نگه دارید.'
				]
			},
			{
				id: 'host',
				title: 'آنچه میزبان سایت می‌بیند',
				body: [
					'این سایت را Cloudflare ارائه می‌کند. Cloudflare نیز مانند هر میزبان وب، نشانی IP شما، نشانی هر صفحه یا فایلی که مرورگرتان درخواست می‌کند (که ممکن است واژه‌ای را که جست‌وجو می‌کنید در بر داشته باشد) و اطلاعات پایه‌ای از مرورگرتان را دریافت می‌کند تا سایت را به شما برساند و از آن در برابر حمله‌ها محافظت کند.',
					'ما گزارش بازدیدکنندگان و ابزار آمارگیری را فعال نکرده‌ایم، پس این اطلاعات به دست ما نمی‌رسد. Cloudflare آن را طبق سیاست حریم خصوصی خودش نگه می‌دارد و سرورهایش ممکن است بیرون از عربستان سعودی باشند.',
					'هر چه برنامه لازم دارد، از جمله قلم‌هایش، از خود همین سایت بارگیری می‌شود. هیچ اسکریپت، قلم یا تصویری از سایت دیگری بارگیری نمی‌شود.'
				]
			},
			{
				id: 'speech',
				title: 'میکروفون و خواندن با صدای بلند',
				body: [
					'جست‌وجوی صوتی و خواندن با صدای بلند از امکانات گفتار خود مرورگر شما استفاده می‌کنند. میکروفون فقط پس از آنکه دکمهٔ میکروفون را بزنید به کار می‌رود و مرورگرتان پیش از آن از شما اجازه می‌گیرد.',
					'بسته به مرورگرتان، صدا یا متن ممکن است برای تبدیل به نوشته یا گفتار به شرکت سازندهٔ مرورگر فرستاده شود: برای نمونه Google در Chrome، Microsoft در Edge یا Apple در Safari. Brave روی رایانه، پس از آنکه این کار را در تنظیماتش روشن کنید، گفتار را روی دستگاه خودتان و فقط به انگلیسی تشخیص می‌دهد. در Firefox جست‌وجوی صوتی هنوز در برنامه کار نمی‌کند. خود برنامه هیچ صدای ضبط‌شده‌ای را دریافت، نگهداری یا ارسال نمی‌کند.'
				]
			},
			{
				id: 'links',
				title: 'پیوند به سایت‌های دیگر',
				body: [
					'برخی کارت‌ها به سایت‌های دیگری پیوند دارند، مانند ویکی‌واژه (Wiktionary)، ویکی‌داده (Wikidata)، Forvo، Tatoeba (برای جمله‌های نمونه) و واژه‌نامه‌هایی که داده‌ها از آن‌ها آمده است. این پیوندها در زبانهٔ تازه و فقط وقتی باز می‌شوند که خودتان انتخابشان کنید و آن سایت‌ها سیاست حریم خصوصی خودشان را دارند. برنامه به آن‌ها نمی‌گوید از کدام صفحه آمده‌اید.'
				]
			},
			{
				id: 'contribute',
				title: 'صفحهٔ مشارکت',
				body: [
					'صفحهٔ مشارکت فقط یک پیش‌نمایش است. آنچه در آن می‌نویسید در همان صفحهٔ باز می‌ماند و با بستن آن از بین می‌رود. چیزی ذخیره یا فرستاده نمی‌شود.',
					'اگر برنامه بعدها پذیرش مشارکت را آغاز کند، نخست این صفحه به‌روز می‌شود و فرم پیش از فرستادن هر چیزی از شما رضایت می‌خواهد.'
				]
			},
			{
				id: 'reports',
				title: 'گزارش‌ها و نظرها',
				body: [
					'در تنظیمات کادری برای گزارش یک مشکل یا فرستادن نظر هست. این کادر فقط وقتی دکمهٔ «ارسال» را بزنید چیزی می‌فرستد: آنچه نوشته‌اید و جزئیاتی که زیر آن نشان می‌دهد، یعنی صفحه‌ای که در آن بودید، واژه‌های روی صفحه، مرورگر و نوع دستگاهتان (مانند «Chrome 143, Windows») و نسخهٔ برنامه. هیچ نام، نشانی ایمیل یا نشانی IP فرستاده نمی‌شود.',
					'گزارش‌ها از راه برنامهٔ کوچک خود این سایت روی Cloudflare، که چیزی نگه نمی‌دارد و ثبت نمی‌کند، به فهرستی خصوصی در GitHub می‌رسند؛ GitHub شرکتی از Microsoft با سرورهایی در ایالات متحده است. سازندهٔ برنامه آن‌ها را آنجا با کمک یک دستیار هوش مصنوعی به نام Claude، ساخت شرکت Anthropic در ایالات متحده، می‌خواند. لطفاً در گزارش اطلاعات شخصی ننویسید. هر گزارش یک سال پس از رسیدنش پاک می‌شود.',
					'برای پاک شدن زودتر گزارشی که فرستاده‌اید، به نشانی زیر نامه بنویسید و متن آن را بیاورید، چون گزارش چیزی دربارهٔ فرستنده‌اش ندارد.'
				]
			},
			{
				id: 'rights',
				title: 'داده‌ها و حقوق شما',
				body: [
					'ما هیچ حساب یا نمایه‌ای از شما نگه نمی‌داریم. تنها دادهٔ شخصی که ممکن است به ما برسد چیزی است که خودتان در یک گزارش می‌نویسید. آنچه روی دستگاه شما ذخیره می‌شود در اختیار خود شماست.',
					'این سایت را محمد القرافی از عربستان سعودی اداره می‌کند و این سیاست با در نظر گرفتن قانون حمایت از داده‌های شخصی عربستان سعودی نوشته شده است.'
				]
			}
		],
		contact: 'برای هر پرسشی دربارهٔ حریم خصوصی به {a} نامه بنویسید.',
		signin: {
			intro:
				`${NAME_AR} تبلیغ، ابزار آمارگیری و ردیابی ندارد. می‌توانید بدون حساب کاربری از آن استفاده کنید؛ در این صورت آنچه جست‌وجو می‌کنید، ذخیره می‌کنید یا می‌نویسید در مرورگر شما می‌ماند. اگر با Google وارد شوید، فقط آنچه در بخش «حساب شما» آمده است را نگه می‌داریم تا کارهای ذخیره‌شده‌تان را به هر دستگاهی که با آن وارد می‌شوید برسانیم.`,
			account: {
				id: 'account',
				title: 'حساب شما (فقط اگر وارد شوید)',
				body: [
					'وقتی با Google وارد می‌شوید، Google شناسهٔ حساب، نشانی ایمیل و نام شما را برای ما می‌فرستد. این‌ها را همراه با نمودارها، بوم‌ها و یادداشت‌هایی که ذخیره می‌کنید نگه می‌داریم تا در هر دستگاهی که با آن وارد می‌شوید نمایان شوند. پیش از آن از شما رضایت می‌خواهیم و از این داده‌ها برای هیچ کار دیگری استفاده نمی‌کنیم: نه تبلیغ، نه ایمیلی که نخواسته‌اید و نه سپردن آن به کسی.',
					'این داده‌ها روی سرورهای Google Cloud در دمام، عربستان سعودی، نگهداری می‌شوند. Google شما را طبق سیاست حریم خصوصی خودش وارد می‌کند، پس Google می‌داند که از این سایت استفاده کرده‌اید.',
					'هر زمان بخواهید می‌توانید از تنظیمات همهٔ آنچه دربارهٔ شما نگه می‌داریم را دانلود کنید یا حساب خود را پاک کنید. پاک کردن حساب این داده‌ها را از سرورهای ما پاک می‌کند. حسابی که [مدت آن هنوز انتخاب نشده است] استفاده نشود، پس از هشدار پاک می‌شود.',
					'اگر روزی این داده‌ها به گونه‌ای درز کند که ممکن است به شما آسیب برساند، ظرف 72 ساعت به سازمان داده و هوش مصنوعی عربستان (سدایا) اطلاع می‌دهیم و بی‌درنگ به شما هم خبر می‌دهیم.'
				]
			},
			rights: {
				id: 'rights',
				title: 'داده‌ها و حقوق شما',
				body: [
					'طبق قانون حمایت از داده‌های شخصی عربستان سعودی می‌توانید بپرسید چه چیزی دربارهٔ شما نگه می‌داریم، نسخه‌ای از آن بگیرید و اصلاح یا پاک شدنش را بخواهید. بیشتر این کارها در تنظیمات است. برای هر درخواست دیگری به نشانی زیر بنویسید؛ ظرف 30 روز پاسخ می‌دهیم. هر زمان بخواهید می‌توانید با پاک کردن حساب خود رضایتتان را پس بگیرید.',
					'این سایت را محمد القرافی از عربستان سعودی اداره می‌کند.'
				]
			}
		}
	},
	it: {
		title: 'Privacy',
		link: 'Privacy',
		draft: 'Bozza: questa pagina è in attesa della revisione del proprietario del sito.',
		updated: 'Ultimo aggiornamento',
		intro:
			`${NAME_LATIN} non ha account, pubblicità, strumenti di analisi né tracciamento. Ciò che cerchi, salvi o scrivi resta nel tuo browser: non ci arriva nulla, a meno che tu non scelga di inviare una segnalazione o un commento.`,
		sections: [
			{
				id: 'device',
				title: 'Cosa resta sul tuo dispositivo',
				body: [
					'L’app conserva nella memoria del tuo browser, su questo dispositivo: le tue impostazioni (come tema, aspetto, lingua dell’interfaccia, menu, dimensione delle schede e lingua della ricerca vocale), le lavagne che salvi con i loro cerchi, note, forme e alberi etimologici, le pronunce che scrivi per le parole, le parole che suggerisci nella pagina delle parole, una segnalazione iniziata ma non inviata, per quanto tempo hai usato l’app (perché i suggerimenti di aiuto arrivino al momento giusto), i dizionari che scarichi, i file delle parole conservati perché l’app funzioni offline e i caratteri che aggiungi dai tuoi file.',
					'Nulla di tutto ciò viene inviato a noi o ad altri, tranne una segnalazione quando premi Invia. Per eliminarlo, cancella i dati di questo sito dalle impostazioni del browser. In questo modo elimini anche ciò che hai salvato, quindi prima conserva una copia di ciò che ti serve.'
				]
			},
			{
				id: 'host',
				title: 'Cosa vede chi ospita il sito',
				body: [
					'Il sito è servito da Cloudflare. Come qualsiasi servizio di hosting, Cloudflare riceve il tuo indirizzo IP, l’indirizzo di ogni pagina o file richiesto dal tuo browser (che può contenere una parola che cerchi) e alcuni dati di base sul tuo browser, per consegnarti il sito e proteggerlo dagli attacchi.',
					'Non abbiamo attivato registri dei visitatori né strumenti di analisi, quindi queste informazioni non arrivano a noi. Cloudflare le tratta secondo la propria informativa sulla privacy e i suoi server possono trovarsi fuori dall’Arabia Saudita.',
					'Tutto ciò che serve all’app, caratteri compresi, viene caricato da questo stesso sito. Non vengono caricati script, caratteri o immagini da altri siti.'
				]
			},
			{
				id: 'speech',
				title: 'Microfono e lettura ad alta voce',
				body: [
					'La ricerca vocale e la lettura ad alta voce usano le funzioni vocali del tuo browser. Il microfono si usa solo dopo che premi il pulsante del microfono, e il browser ti chiede prima il permesso.',
					'A seconda del browser, l’audio o il testo possono essere inviati all’azienda che lo produce per trasformarli in testo o in voce: per esempio Google in Chrome, Microsoft in Edge o Apple in Safari. Sul computer, Brave riconosce la voce sul tuo dispositivo, solo in inglese, dopo che lo attivi nelle sue impostazioni. In Firefox la ricerca vocale non funziona ancora nell’app. L’app stessa non riceve, non conserva e non invia alcuna registrazione.'
				]
			},
			{
				id: 'links',
				title: 'Link ad altri siti',
				body: [
					'Alcune schede rimandano ad altri siti, come Wiktionary, Wikidata, Forvo, Tatoeba (per le frasi di esempio) e i dizionari da cui provengono i dati. Si aprono in una nuova scheda, solo quando li scegli, e quei siti hanno le proprie informative sulla privacy. L’app non comunica loro da quale pagina arrivi.'
				]
			},
			{
				id: 'contribute',
				title: 'La pagina dei contributi',
				body: [
					'La pagina dei contributi è un’anteprima. Ciò che vi scrivi resta nella pagina aperta e scompare quando la lasci. Nulla viene salvato o inviato.',
					'Se in futuro l’app inizierà ad accettare contributi, questa pagina verrà aggiornata prima, e il modulo chiederà il tuo consenso prima di inviare qualsiasi cosa.'
				]
			},
			{
				id: 'reports',
				title: 'Segnalazioni e commenti',
				body: [
					'Nelle impostazioni c’è un riquadro per segnalare un problema o inviare un commento. Invia qualcosa solo quando premi Invia: ciò che hai scritto e i dettagli che il riquadro mostra sotto, cioè la pagina in cui eri, le parole sullo schermo, il tuo browser e il tipo di dispositivo (per esempio «Chrome 143, Windows») e la versione dell’app. Non invia nomi, indirizzi email né indirizzi IP.',
					'Le segnalazioni passano da un piccolo programma di questo sito su Cloudflare, che non conserva né registra nulla, e arrivano in un elenco privato su GitHub, un’azienda di Microsoft con server negli Stati Uniti. Lì le legge chi ha creato l’app, con l’aiuto di un assistente di IA, Claude, di Anthropic, negli Stati Uniti. Per favore non scrivere dati personali in una segnalazione. Ogni segnalazione viene cancellata un anno dopo il suo arrivo.',
					'Per far cancellare prima una segnalazione, scrivici all’indirizzo qui sotto citandone il testo, perché una segnalazione non contiene nulla che dica chi l’ha inviata.'
				]
			},
			{
				id: 'rights',
				title: 'I tuoi dati e i tuoi diritti',
				body: [
					'Non conserviamo alcun account o profilo su di te. Gli unici dati personali che possono arrivarci sono quelli che scrivi tu stesso in una segnalazione. Ciò che è memorizzato sul tuo dispositivo è sotto il tuo controllo.',
					'Il sito è gestito da Mohammed Algrafi dall’Arabia Saudita, e questa informativa è scritta tenendo conto della legge saudita sulla protezione dei dati personali.'
				]
			}
		],
		contact: 'Per qualsiasi domanda sulla privacy, scrivi a {a}.',
		signin: {
			intro:
				`${NAME_LATIN} non ha pubblicità, strumenti di analisi né tracciamento. Puoi usarlo senza un account, e allora ciò che cerchi, salvi o scrivi resta nel tuo browser. Se accedi con Google, conserviamo solo ciò che elenca la sezione «Il tuo account», per portare il tuo lavoro salvato su ogni dispositivo da cui accedi.`,
			account: {
				id: 'account',
				title: 'Il tuo account (solo se accedi)',
				body: [
					'Quando accedi con Google, Google ci invia l’ID del tuo account, il tuo indirizzo email e il tuo nome. Li conserviamo, insieme ai diagrammi, alle lavagne e alle note che salvi, perché compaiano su ogni dispositivo da cui accedi. Prima ti chiediamo il consenso, e non li usiamo per nient’altro: niente pubblicità, niente email che non hai chiesto e nessuna condivisione con altri.',
					'Questi dati sono conservati sui server di Google Cloud a Dammam, in Arabia Saudita. Google gestisce l’accesso secondo la propria informativa sulla privacy, quindi Google sa che hai usato questo sito.',
					'In qualsiasi momento puoi scaricare dalle impostazioni tutto ciò che conserviamo su di te, oppure eliminare il tuo account. Eliminare l’account cancella questi dati dai nostri server. Un account non usato per [periodo non ancora scelto] viene eliminato dopo un avviso.',
					'Se questi dati dovessero mai trapelare in un modo che possa danneggiarti, lo comunicheremo entro 72 ore all’Autorità saudita per i dati e l’intelligenza artificiale (SDAIA) e lo diremo a te senza ritardo.'
				]
			},
			rights: {
				id: 'rights',
				title: 'I tuoi dati e i tuoi diritti',
				body: [
					'In base alla legge saudita sulla protezione dei dati personali puoi chiedere cosa conserviamo su di te, averne una copia, farlo correggere e farlo cancellare. Quasi tutto si trova nelle impostazioni. Per qualsiasi altra richiesta scrivici all’indirizzo qui sotto: rispondiamo entro 30 giorni. Puoi ritirare il consenso in qualsiasi momento eliminando il tuo account.',
					'Il sito è gestito da Mohammed Algrafi dall’Arabia Saudita.'
				]
			}
		}
	}
};
