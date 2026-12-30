import { BROWSER_NAME, browserOf, SYSTEM_NAME, systemOf } from './mic';
import { cut, oneLine, REPORT_DETAILS, REPORT_MAX, type Details } from './report';

/** The browser's name and main version and the kind of device, e.g. "Chrome 143, Windows": not the long text a browser says of itself. */
export function browserLine(ua: string, brave = false, touch = 0): string {
	const b = browserOf(ua, brave);
	const s = systemOf(ua, touch);
	const at: Record<typeof b, RegExp> = {
		chrome: /(?:Chrome|Chromium|CriOS)\/(\d+)/,
		brave: /(?:Chrome|CriOS|Version)\/(\d+)/,
		edge: /Edg(?:e|A|iOS)?\/(\d+)/,
		safari: /Version\/(\d+)/,
		firefox: /(?:Firefox|FxiOS)\/(\d+)/,
		opera: /(?:OPR|OPT|OPiOS)\/(\d+)/,
		vivaldi: /Vivaldi\/(\d+)/,
		samsung: /SamsungBrowser\/(\d+)/,
		other: /$^/
	};
	const v = at[b].exec(ua)?.[1];
	return `${b === 'other' ? 'Other' : BROWSER_NAME[b]}${v ? ` ${v}` : ''}, ${s === 'linux' ? 'Linux' : SYSTEM_NAME[s]}`;
}

/** The words in view: the circles' own, and those of open cards, lists and word pages. Never a note or a title that a person wrote. */
export function wordsIn(root: ParentNode): string {
	const all = [...root.querySelectorAll('.bigword > bdi, .bigword > .g-text, #card-panel .hw, .card-host .hc-title .hw, .list-head bdi, h1 .hw')];
	return [...new Set(all.map((el) => oneLine(el.textContent ?? '')).filter(Boolean))].join(' · ');
}

/** When this copy of the app was built and which word data it has. */
export function versionLine(built: string, data: string): string {
	const t = new Date(Number(built));
	const when = Number.isNaN(t.getTime()) ? built : `${t.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
	return `${when}, words ${data}`;
}

/** An address as people read it, with the letters of its words. */
export function readable(address: string): string {
	try {
		// The : in every word's id too, which stays coded otherwise.
		return decodeURI(address).replace(/%3A/gi, ':');
	} catch {
		return address;
	}
}

/** What goes with a report from this page, as it is shown and sent. */
export function detailsHere(built: string, data: string): Details {
	const nav = navigator as Navigator & { brave?: unknown };
	const got: Details = {
		page: readable(location.pathname + location.search),
		words: wordsIn(document.getElementById('main') ?? document),
		browser: browserLine(nav.userAgent, !!nav.brave, nav.maxTouchPoints),
		version: versionLine(built, data)
	};
	for (const d of REPORT_DETAILS) got[d] = cut(oneLine(got[d]), REPORT_MAX[d]);
	return got;
}
