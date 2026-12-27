/**
 * Google's ads: the account they belong to, and the rules on where one may show. Off as long as the
 * account is empty: nobody is asked anything, and nothing of Google's is loaded.
 *
 * To switch them on, once Google has approved the site:
 *  1. put the account's id and the two ad units' numbers in ACCOUNT below;
 *  2. put the line Google gives for ads.txt in static/ads.txt (ads.test.ts checks that the two agree).
 * The id alone, without the ad units, is enough while Google reviews the site: still no ad and no question.
 */
const ACCOUNT = {
	/** The account's id, "ca-pub-" and 16 digits. Every site with ads shows its id in its pages: it's no secret. */
	client: '',
	/** The ad unit under the canvas, on computers. */
	canvas: '',
	/** The ad unit at the end of a word's page. */
	page: ''
};

/**
 * For trying it out: `VITE_ADS_TRIAL=look npm run build` puts a plain box where each ad would be and asks
 * Google for nothing. Tests give a made-up account instead: "client,canvas,page" (tests-ads/ads.spec.ts).
 */
const asked = (import.meta.env.VITE_ADS_TRIAL as string | undefined) ?? '';
export const LOOK_ONLY = asked === 'look';
const trial = (LOOK_ONLY ? 'ca-pub-0000000000000000,1,1' : asked).split(',');
export const ADS = trial.length === 3 ? { client: trial[0], canvas: trial[1], page: trial[2] } : ACCOUNT;

export type Place = 'canvas' | 'page';
export const adsOn = (ads = ADS) => /^ca-pub-\d{16}$/.test(ads.client) && !!(ads.canvas || ads.page);

export const ADS_SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

/** What the rules below look at. */
export interface Screen {
	locale: string;
	/** The page's path from its language on: "/en/", "/ar/word/ar/…/". */
	path: string;
	/** What is on it: nothing yet, words, or words one of which a dictionary marks offensive. */
	words: 'none' | 'fine' | 'offensive';
	width: number;
	height: number;
}

/** The smallest window that leaves the canvas enough room above the strip. */
export const CANVAS_MIN = { width: 1000, height: 640 };

/**
 * Where an ad may stand on a screen, or null for no ad there.
 *  - Persian isn't one of the languages Google allows ads in, so its pages never have one.
 *  - Only beside words and their meanings: Google bars ads on screens with little of their own to read
 *    (menus, settings, downloads, an empty canvas), and the study board holds people's own notes.
 *  - Never beside a word marked offensive.
 *  - Under the canvas only on a computer: Google allows ads that stay in view there alone, and a phone
 *    has no room to give.
 */
export function placeFor(s: Screen): Place | null {
	if (s.locale === 'fa' || s.words !== 'fine') return null;
	const rest = s.path.split('/').slice(2).join('/');
	if (rest === '' || rest === 'across/' || rest === 'meaning/') {
		return s.width >= CANVAS_MIN.width && s.height >= CANVAS_MIN.height ? 'canvas' : null;
	}
	return rest.startsWith('word/') ? 'page' : null;
}

/** The ad's size: a fixed one, so nothing on the page moves when it comes. `room` is the width it can have. */
export function sizeFor(place: Place, room: number): { width: number; height: number } | null {
	const sizes = [
		{ width: 728, height: 90 },
		{ width: 468, height: 60 },
		{ width: 320, height: place === 'canvas' ? 50 : 100 },
		{ width: 300, height: place === 'canvas' ? 50 : 100 }
	];
	return sizes.find((s) => s.width <= room) ?? null;
}

/* ---- The visitor's answer ---- */

export type Answer = 'yes' | 'no';
export const ANSWER_KEY = 'ads-answer';
/** Goes up when what people agree to changes: an earlier yes no longer counts then, and an earlier no still does. */
export const ANSWER_VERSION = 1;

export function readAnswer(raw: string | null): Answer | null {
	try {
		const a = JSON.parse(raw ?? 'null') as { answer?: unknown; v?: unknown } | null;
		if (a?.answer === 'no') return 'no';
		return a?.answer === 'yes' && a.v === ANSWER_VERSION ? 'yes' : null;
	} catch {
		return null;
	}
}
export const writeAnswer = (answer: Answer, at = new Date()) => JSON.stringify({ answer, v: ANSWER_VERSION, at: at.toISOString() });

/** What Google's code keeps under this site's own address; it goes when the yes is taken back. */
export const isAdCookie = (name: string) => /^(__gads|__gpi|__gpi_optout|__eoi|FCCDCF|FCNEC|FCOEC)$/.test(name);
export const isAdStorage = (key: string) => /^(google_|goog_|__lsv)/.test(key);
