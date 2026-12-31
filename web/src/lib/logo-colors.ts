/**
 * The colours of the logo, in one place. Its circles have the languages' colours (--l-… in app.css).
 *
 * The standard logo has fixed ones and never changes: the small icon, the phone's icon, the picture of a shared
 * link and every file of the logo. The name in the app's menu takes four new ones each time the app is opened, from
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
/** Which of them each circle has, in reading order. In Arabic: م, the two dots of ت, the dot of ظ, ظ. */
export const STANDARD_ORDER = { ar: [0, 1, 3, 4, 2], la: [0, 1, 2, 3] } as const;
/** The same for the four of a visit. */
export const CIRCLE_ORDER = { ar: [0, 1, 3, 2, 2], la: [0, 1, 2, 3] } as const;

/**
 * Colours too close to stand in one name, for people who see every colour or for colour-blind people, in either
 * theme. logo-colors.test.ts works them out from app.css.
 */
export const TOO_ALIKE = 'ar-it en-fa en-es it-fa it-es it-ru fa-ru tr-ur ur-de';

/**
 * The script in the page's head that gives the name its four colours before the first paint, so no others flash:
 * four languages by chance, of which no two are too alike. With the settings' colours for colour blindness, which are
 * made for the app's own four languages, the name keeps the standard four. It is text, because hooks.server.ts writes it into every
 * page and vite.config.ts allows exactly this text to run. `logoColors()` gives the next four.
 */
export const LOGO_SCRIPT = `
			// Four of the languages' colours for the name in the menu, new ones each time the page is opened (src/lib/logo-colors.ts).
			(window.logoColors = function () {
				var page = document.documentElement;
				if (page.dataset.palette && page.dataset.palette !== 'standard') return;
				var all = '${LANGUAGE_COLORS.join(' ')}'.split(' ');
				var alike = '${TOO_ALIKE}';
				var four = [];
				while (four.length < 4) {
					var rest = all.slice();
					for (four = []; rest.length && four.length < 4; ) {
						var next = rest.splice(Math.floor(Math.random() * rest.length), 1)[0];
						if (four.every(function (l) { return alike.indexOf(l + '-' + next) < 0 && alike.indexOf(next + '-' + l) < 0; })) four.push(next);
					}
				}
				for (var i = 0; i < 4; i++) page.style.setProperty('--logo-' + i, 'var(--l-' + four[i] + ')');
			})();
		`;

/** In a file on its own (the tab's icon, the phone's) there is no app to ask: the same colours as app.css has. */
export const IN_FILE: Record<'light' | 'dark', Record<(typeof LOGO_STANDARD)[number] | 'text', string>> = {
	light: { ar: '#1f63c4', en: '#b4530b', it: '#1b7a43', fa: '#b02f68', ur: '#4f5700', text: '#1c1b1f' },
	dark: { ar: '#79aefc', en: '#f2a865', it: '#74cf98', fa: '#f290b3', ur: '#cad201', text: '#ececf0' }
};
