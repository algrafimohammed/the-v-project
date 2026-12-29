import { issueOf, PER_DAY, PER_HOUR, readReport, REPORT_BYTES, REPORT_PATH } from '../lib/report';

/**
 * The one part of the site that runs on Cloudflare instead of in the browser. Cloudflare serves the built
 * files itself and asks this program only for an address that has no file. It takes the reports of the app's
 * box and adds each to a private list, the issues of a private GitHub repository.
 *
 * Export nothing else from here but types: Cloudflare takes every other export for a program of its own and
 * stops. It keeps and logs nothing, and passes on only what the box shows: no address of the visitor, no headers.
 */
export interface Env {
	/** The private repository, "owner/name" (wrangler.jsonc). */
	REPORTS_REPO?: string;
	/** A GitHub token for that repository's issues and nothing else: a secret set on Cloudflare. */
	REPORTS_KEY?: string;
}

const HOUR = 3_600_000;

/** What the box is told; it has its own words for each in the four languages. */
type Answer = 'sent' | 'bad' | 'foreign' | 'busy' | 'off' | 'failed';
const STATUS: Record<Answer, number> = { sent: 201, bad: 400, foreign: 403, busy: 429, off: 503, failed: 502 };
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const say = (answer: Answer) => Response.json({ answer }, { status: STATUS[answer], headers: HEADERS });

/** The text of a request, or null as soon as it is longer than it may be. */
async function textOf(request: Request, max: number): Promise<string | null> {
	const reader = request.body?.getReader();
	if (!reader) return null;
	const read = new TextDecoder();
	let size = 0;
	let out = '';
	for (;;) {
		const { done, value } = await reader.read();
		if (done) return out + read.decode();
		size += value.byteLength;
		if (size > max) {
			await reader.cancel();
			return null;
		}
		out += read.decode(value, { stream: true });
	}
}

async function take(request: Request, env: Env): Promise<Answer> {
	// Only the site's own pages may send here, not a page of another site in a visitor's browser.
	if (request.headers.get('Origin') !== new URL(request.url).origin) return 'foreign';
	if (!/^application\/json\b/i.test(request.headers.get('Content-Type') ?? '')) return 'bad';
	const text = await textOf(request, REPORT_BYTES);
	let got: unknown;
	try {
		got = JSON.parse(text ?? '');
	} catch {
		return 'bad';
	}
	const report = readReport(got);
	if (!report) return 'bad';
	if (!env.REPORTS_KEY || !env.REPORTS_REPO) return 'off';

	const issues = `https://api.github.com/repos/${env.REPORTS_REPO}/issues`;
	const headers = {
		Authorization: `Bearer ${env.REPORTS_KEY}`,
		Accept: 'application/vnd.github+json',
		'X-GitHub-Api-Version': '2022-11-28',
		'User-Agent': 'word-comparison-reports'
	};
	/** Whether the n-th newest report came within this time: then there have been n already. */
	const full = async (n: number, within: number) => {
		const res = await fetch(`${issues}?state=all&sort=created&direction=desc&per_page=1&page=${n}`, { headers });
		if (!res.ok) throw new Error(`GitHub ${res.status}`);
		const [nth] = (await res.json()) as { created_at: string }[];
		return !!nth && Date.now() - Date.parse(nth.created_at) < within;
	};
	try {
		if ((await Promise.all([full(PER_HOUR, HOUR), full(PER_DAY, 24 * HOUR)])).includes(true)) return 'busy';
		const res = await fetch(issues, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(issueOf(report)) });
		return res.status === 201 ? 'sent' : res.status === 429 || (res.status === 403 && res.headers.has('retry-after')) ? 'busy' : 'failed';
	} catch {
		return 'failed';
	}
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		if (new URL(request.url).pathname !== REPORT_PATH) return new Response(null, { status: 404 });
		if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...HEADERS, Allow: 'POST' } });
		return say(await take(request, env));
	}
};
