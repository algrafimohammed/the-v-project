/**
 * The colours of the logo's circles: the one place that says them. The name (wordmarks.ts), the small icon
 * (logo-icons.ts) and every file made from them take theirs from here.
 *
 * TRIAL: the colours are not chosen yet, so there are four sets. The chosen one stays and the others go.
 */
export type LogoColor = 'ar' | 'en' | 'it' | 'fa' | 'text';
export type LogoColors = {
	name: string;
	/** The circles of the Arabic name in reading order: م, the two dots of ت, the dot of ظ, ظ. */
	ar: LogoColor[];
	/** The circles of the Latin name in reading order: o, a, d, a. A name with more circles starts over. */
	la: LogoColor[];
	/** The small icon: its main circle, and what stands out beside it. */
	disc: LogoColor;
	dot: LogoColor;
};
export type ColorPick = 'two' | 'four' | 'one' | 'none';
export const LOGO_COLORS: Record<ColorPick, LogoColors> = {
	two: { name: 'Blue and orange', ar: ['en', 'en', 'en', 'ar', 'ar'], la: ['en', 'ar'], disc: 'ar', dot: 'en' },
	four: { name: 'Four languages', ar: ['en', 'it', 'fa', 'ar', 'ar'], la: ['en', 'it', 'ar', 'fa'], disc: 'ar', dot: 'en' },
	one: { name: 'Blue', ar: ['ar'], la: ['ar'], disc: 'ar', dot: 'ar' },
	none: { name: 'No color', ar: ['text'], la: ['text'], disc: 'text', dot: 'text' }
};
export const COLOR_PICKS = Object.keys(LOGO_COLORS) as ColorPick[];

/** Inside the app: the languages' colours, so the logo follows the theme and the colours chosen in the settings. */
export const inApp = (color: LogoColor) => (color === 'text' ? 'currentColor' : `var(--l-${color})`);

/** In a file on its own (the tab's icon, the phone's) there is no app to ask: the same colours as app.css has. */
export const IN_FILE: Record<'light' | 'dark', Record<LogoColor, string>> = {
	light: { ar: '#1f63c4', en: '#b4530b', it: '#1b7a43', fa: '#b02f68', text: '#1c1b1f' },
	dark: { ar: '#79aefc', en: '#f2a865', it: '#74cf98', fa: '#f290b3', text: '#ececf0' }
};
