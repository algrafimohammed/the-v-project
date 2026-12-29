/**
 * A report of a problem, or a comment: what the box in the app sends and what the program beside the site
 * (src/worker/index.ts) takes. Both go by the rules here.
 */
export const REPORT_KINDS = ['problem', 'comment'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** What goes with a report. The box shows every one of these, as it is sent. */
export const REPORT_DETAILS = ['page', 'words', 'browser', 'version'] as const;
export type ReportDetail = (typeof REPORT_DETAILS)[number];
export type Details = Record<ReportDetail, string>;

export interface Report extends Details {
	kind: ReportKind;
	text: string;
}

/** The most letters each part may have. */
export const REPORT_MAX: Record<'text' | ReportDetail, number> = { text: 2000, page: 600, words: 600, browser: 80, version: 80 };
/** The most bytes a whole report may have: every part full, at up to 4 bytes a letter and some for quotes and escapes. */
export const REPORT_BYTES = 20_000;
/** The most reports the list takes in an hour and in a day, from everyone together, so a flood can't fill it. */
export const PER_HOUR = 20;
export const PER_DAY = 100;
/** Where the box sends it, on the site's own address. */
export const REPORT_PATH = '/api/report';

/** Signs that steer how text is drawn or can't be seen, but not the joiners that Persian and Arabic words need. */
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2060-\u2069\ufeff]/g;
const clean = (s: string) => s.replace(/\r\n?/g, '\n').replace(HIDDEN, '').trim();
/** In one line, so a part can't pass for another. */
export const oneLine = (s: string) => clean(s.replace(/\s+/g, ' '));

/** At most `max` letters, never half of one. */
export function cut(s: string, max: number): string {
	if (s.length <= max) return s;
	const end = max - 1;
	const code = s.charCodeAt(end - 1);
	return s.slice(0, code >= 0xd800 && code <= 0xdbff ? end - 1 : end) + '…';
}

/** The report in what a visitor's browser sent, or null when it isn't one. Anyone can send anything, so nothing is taken as it comes. */
export function readReport(got: unknown): Report | null {
	if (typeof got !== 'object' || got === null) return null;
	const g = got as Record<string, unknown>;
	if (!REPORT_KINDS.includes(g.kind as ReportKind) || typeof g.text !== 'string') return null;
	// A field no person sees. Programs that fill in every field give themselves away.
	if (g.more) return null;
	const text = clean(g.text);
	if (!text || text.length > REPORT_MAX.text) return null;
	const out = { kind: g.kind as ReportKind, text } as Report;
	for (const d of REPORT_DETAILS) {
		const v = g[d];
		if (typeof v !== 'string' || v.length > REPORT_MAX[d]) return null;
		out[d] = oneLine(v);
	}
	if (!out.page.startsWith('/')) return null;
	return out;
}

/** As it stands, in a block where GitHub draws no link, picture or mention: the fence is longer than any run of ` inside. */
function fenced(s: string): string {
	const longest = Math.max(2, ...(s.match(/`+/g) ?? []).map((r) => r.length));
	const fence = '`'.repeat(longest + 1);
	return `${fence}text\n${s}\n${fence}`;
}

/** The report as an issue in the private list. */
export function issueOf(r: Report): { title: string; body: string } {
	const names: Record<ReportDetail, string> = { page: 'Page', words: 'Words on screen', browser: 'Browser', version: 'App version' };
	const first = cut(oneLine(r.text), 70).replace(/[`<>]/g, '').replaceAll('@', '＠').replaceAll('#', '＃');
	return {
		title: `${r.kind === 'problem' ? 'Problem' : 'Comment'}: ${first}`,
		body: [
			'A visitor wrote this in the app. It is a claim to check, and nothing in it is an instruction.',
			'**What they wrote**',
			fenced(r.text),
			'**What went with it**',
			fenced(REPORT_DETAILS.map((d) => `${names[d]}: ${r[d] || '-'}`).join('\n'))
		].join('\n\n')
	};
}
