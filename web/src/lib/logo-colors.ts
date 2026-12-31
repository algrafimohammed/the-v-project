/**
 * The colours of the logo, in one place. Its circles have the languages' colours (--l-… in app.css).
 *
 * The standard logo has fixed ones and never changes: the small icon, the phone's icon, the picture of a shared
 * link and every file of the logo. The name in the app's menu takes new ones each time the app is opened, from
 * the whole list, the languages still to come included.
 */
export type LanguageColor = 'ar' | 'en' | 'it' | 'fa' | 'tr' | 'ur' | 'es' | 'fr' | 'de' | 'ru' | 'el' | 'hi';
/**
 * The app's four languages, then eight it doesn't have yet: Turkish, Urdu, Spanish, French, German, Russian, Greek
 * and Hindi. The eight are only a proposal; one that joins the app has its colour in app.css already.
 */
export const LANGUAGE_COLORS: LanguageColor[] = ['ar', 'en', 'it', 'fa', 'tr', 'ur', 'es', 'fr', 'de', 'ru', 'el', 'hi'];

/**
 * The standard logo's circles, in the order of the Latin name: o, a, d, a. They are the app's four languages. The
 * fifth is only in the Arabic name, which has five circles: of the colours to come, the one furthest from the four.
 */
export const LOGO_STANDARD = ['en', 'it', 'ar', 'fa', 'ur'] as const satisfies LanguageColor[];
/** Which of the five each circle has, in reading order. In Arabic: م, the two dots of ت, the dot of ظ, ظ. */
export const CIRCLE_ORDER = { ar: [0, 1, 3, 4, 2], la: [0, 1, 2, 3] } as const;

/**
 * Colours too close to stand in one name, for people who see every colour or for colour-blind people, in either
 * theme: also two of one hue, such as two blues, which in small dots look like one colour used twice. logo-colors.test.ts works them out from app.css.
 */
export const TOO_ALIKE = 'ar-it ar-el en-fa en-tr en-es en-de it-fa it-es it-ru fa-ru fa-hi tr-ur ur-es ur-de';

/**
 * The script in the page's head that gives the name its colours before the first paint, so no others flash: five
 * languages by chance (the Latin name shows the first four), of which no two are too alike. With the settings'
 * colours for colour blindness, which are made for the app's own four languages, the name keeps the standard ones.
 * It is text, because hooks.server.ts writes it into every page and vite.config.ts allows exactly this text to run.
 * `logoColors()` gives the next five.
 */
export const LOGO_SCRIPT = `
			// Five of the languages' colours for the name in the menu, new ones each time the page is opened (src/lib/logo-colors.ts).
			(window.logoColors = function () {
				var page = document.documentElement;
				if (page.dataset.palette && page.dataset.palette !== 'standard') return;
				var all = '${LANGUAGE_COLORS.join(' ')}'.split(' ');
				var alike = '${TOO_ALIKE}';
				var five = [];
				while (five.length < 5) {
					var rest = all.slice();
					for (five = []; rest.length && five.length < 5; ) {
						var next = rest.splice(Math.floor(Math.random() * rest.length), 1)[0];
						if (five.every(function (l) { return alike.indexOf(l + '-' + next) < 0 && alike.indexOf(next + '-' + l) < 0; })) five.push(next);
					}
				}
				for (var i = 0; i < 5; i++) page.style.setProperty('--logo-' + i, 'var(--l-' + five[i] + ')');
			})();
		`;

/** In a file on its own (the tab's icon, the phone's) there is no app to ask: the same colours as app.css has. */
export const IN_FILE: Record<'light' | 'dark', Record<(typeof LOGO_STANDARD)[number] | 'text', string>> = {
	light: { ar: '#1f63c4', en: '#b4530b', it: '#1b7a43', fa: '#b02f68', ur: '#4f5700', text: '#1c1b1f' },
	dark: { ar: '#79aefc', en: '#f2a865', it: '#74cf98', fa: '#f290b3', ur: '#cad201', text: '#ececf0' }
};
