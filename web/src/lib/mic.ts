import type { Lang } from './i18n';

/**
 * Which browser and system the person is on, as far as the browser tells, and what makes speaking
 * into a search box work there. Read on the device only: nothing is sent or kept.
 *
 * The steps come from each maker's own help pages, read on 24 December 2026. A pair those pages
 * don't settle says so and gives the general way.
 */
export const BROWSERS = ['chrome', 'edge', 'safari', 'firefox', 'brave', 'opera', 'vivaldi', 'samsung', 'other'] as const;
export const SYSTEMS = ['windows', 'mac', 'gnome', 'kde', 'linux', 'chromeos', 'android', 'ios'] as const;
export type Browser = (typeof BROWSERS)[number];
export type System = (typeof SYSTEMS)[number];

export const BROWSER_NAME: Record<Exclude<Browser, 'other'>, string> = {
	chrome: 'Chrome',
	edge: 'Edge',
	safari: 'Safari',
	firefox: 'Firefox',
	brave: 'Brave',
	opera: 'Opera',
	vivaldi: 'Vivaldi',
	samsung: 'Samsung Internet'
};
export const SYSTEM_NAME: Record<Exclude<System, 'linux'>, string> = {
	windows: 'Windows',
	mac: 'Mac',
	gnome: 'Linux (GNOME)',
	kde: 'Linux (KDE Plasma)',
	chromeos: 'ChromeOS',
	android: 'Android',
	ios: 'iPhone, iPad'
};

export function browserOf(ua: string, brave = false): Browser {
	if (brave) return 'brave';
	if (/SamsungBrowser/.test(ua)) return 'samsung';
	if (/Vivaldi/.test(ua)) return 'vivaldi';
	if (/OPR\/|OPT\/|OPiOS/.test(ua)) return 'opera';
	if (/Edg(e|A|iOS)?\//.test(ua)) return 'edge';
	if (/Firefox\/|FxiOS/.test(ua)) return 'firefox';
	if (/Chrome\/|Chromium\/|CriOS/.test(ua)) return 'chrome';
	if (/Safari\//.test(ua)) return 'safari';
	return 'other';
}
/** `touch` tells an iPad, which says it is a Mac, from a Mac. */
export function systemOf(ua: string, touch = 0): System {
	if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'ios';
	if (/Android/.test(ua)) return 'android';
	if (/CrOS/.test(ua)) return 'chromeos';
	if (/Windows/.test(ua)) return 'windows';
	if (/Macintosh|Mac OS X/.test(ua)) return 'mac';
	// No browser says which Linux desktop it runs on.
	return 'linux';
}
export function here(): { browser: Browser; system: System } {
	if (typeof navigator === 'undefined') return { browser: 'other', system: 'windows' };
	const nav = navigator as Navigator & { brave?: unknown };
	return { browser: browserOf(nav.userAgent, !!nav.brave), system: systemOf(nav.userAgent, nav.maxTouchPoints) };
}

const isLinux = (s: System) => s === 'linux' || s === 'gnome' || s === 'kde';
const isPhone = (s: System) => s === 'android' || s === 'ios';

/**
 * Whether the browser turns speech into text for a website: yes; only once set up (Brave, English
 * only; Firefox, with a model it downloads); no; or not settled by its makers' pages.
 */
export type Verdict = 'yes' | 'brave' | 'firefox' | 'no' | 'unsure';
export function verdict(b: Browser, s: System): Verdict {
	// Every browser on an iPhone or iPad runs on Safari's engine, and only Safari itself is known to listen there.
	if (s === 'ios') return b === 'safari' ? 'yes' : b === 'brave' ? 'no' : 'unsure';
	switch (b) {
		case 'chrome':
			return 'yes';
		case 'edge':
			return s === 'windows' || s === 'mac' ? 'yes' : s === 'android' ? 'no' : 'unsure';
		case 'safari':
			return s === 'mac' ? 'yes' : 'unsure';
		case 'brave':
			return s === 'android' ? 'yes' : 'brave';
		case 'firefox':
			return s === 'android' ? 'no' : 'firefox';
		default:
			return 'unsure';
	}
}

/** The steps, by their key in the messages. */
export type StepKey =
	| 'siteChrome' | 'siteChromeAndroid' | 'siteChromeIos' | 'siteEdge' | 'siteSafariMac' | 'siteFirefox' | 'siteBrave' | 'siteOpera' | 'siteVivaldi' | 'siteAny'
	| 'sysWindows' | 'sysMac' | 'sysGnome' | 'sysKde' | 'sysLinux' | 'sysChromeos' | 'sysAndroid' | 'sysIos'
	| 'braveOn'
	| 'dictWindows' | 'dictMac' | 'dictAndroid' | 'dictIos' | 'dictNone'
	| 'useWindows' | 'useMac' | 'useLinux' | 'useAndroid';

function siteStep(b: Browser, s: System): StepKey {
	if (s === 'android') return b === 'chrome' ? 'siteChromeAndroid' : 'siteAny';
	if (s === 'ios') return b === 'chrome' ? 'siteChromeIos' : 'siteAny';
	const of: Partial<Record<Browser, StepKey>> = { chrome: 'siteChrome', edge: 'siteEdge', safari: 'siteSafariMac', firefox: 'siteFirefox', opera: 'siteOpera', vivaldi: 'siteVivaldi', brave: 'siteBrave' };
	return of[b] ?? 'siteAny';
}
const SYS: Record<System, StepKey> = { windows: 'sysWindows', mac: 'sysMac', gnome: 'sysGnome', kde: 'sysKde', linux: 'sysLinux', chromeos: 'sysChromeos', android: 'sysAndroid', ios: 'sysIos' };

/** Ways to speak that don't need the browser's own ear: the system's dictation, the phone's keyboard, or another browser. */
function otherWays(b: Browser, s: System): StepKey[] {
	const v = verdict(b, s);
	if (s === 'ios') return ['dictIos'];
	if (s === 'android') return v === 'yes' ? ['dictAndroid'] : ['dictAndroid', 'useAndroid'];
	const dict: StepKey = s === 'windows' ? 'dictWindows' : s === 'mac' ? 'dictMac' : 'dictNone';
	if (v === 'yes') return isLinux(s) || s === 'chromeos' ? [] : [dict];
	const use: StepKey = s === 'windows' ? 'useWindows' : s === 'mac' ? 'useMac' : 'useLinux';
	return s === 'chromeos' ? [use] : isLinux(s) ? ['dictNone', use] : [dict, use];
}

export interface MicGuide {
	verdict: Verdict;
	/** What to do so the browser's own microphone button works; empty when nothing would. */
	allow: StepKey[];
	other: StepKey[];
}
export function micGuide(b: Browser, s: System): MicGuide {
	const v = verdict(b, s);
	const allow: StepKey[] = v === 'no' ? [] : v === 'firefox' ? [] : [...(v === 'brave' ? (['braveOn'] as const) : []), siteStep(b, s), SYS[s]];
	return { verdict: v, allow, other: otherWays(b, s) };
}

/** Where speaking can't work, so the app says so at once instead of listening to nothing. */
export function cantHear(b: Browser, s: System, lang: Lang | string): boolean {
	const v = verdict(b, s);
	return v === 'no' || (v === 'brave' && lang !== 'en');
}
export { isPhone };
