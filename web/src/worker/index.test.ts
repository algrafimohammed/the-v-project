import { afterEach, describe, expect, it, vi } from 'vitest';
import { PER_DAY, PER_HOUR } from '../lib/report';
import * as entry from './index';
import site, { type Env } from './index';

const AT = 'https://example.com';
const env: Env = { REPORTS_REPO: 'someone/reports', REPORTS_KEY: 'the-key' };
const report = { kind: 'problem', text: 'The circle is gone', page: '/en/', words: 'eye', browser: 'Chrome 143, Windows', version: 'now', more: '' };

/** GitHub as far as the program asks it: the time of the n-th newest report, and adding one. */
function github({ newest = (_n: number): number | null => null, list = 200, add = 201, addHeaders = {} as Record<string, string> } = {}) {
	const asked: { url: URL; init: RequestInit }[] = [];
	vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
		const at = new URL(url);
		asked.push({ url: at, init });
		if (init.method === 'POST') return new Response('{}', { status: add, headers: addHeaders });
		const t = newest(Number(at.searchParams.get('page')));
		return Response.json(t === null ? [] : [{ created_at: new Date(t).toISOString() }], { status: list });
	});
	return asked;
}
const post = (body: unknown = report, headers: Record<string, string> = {}, e: Env = env, path = '/api/report') =>
	site.fetch(new Request(AT + path, { method: 'POST', headers: { Origin: AT, 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }), e);

afterEach(() => vi.unstubAllGlobals());

describe('the program that takes reports', () => {
	it('exports only itself: Cloudflare refuses to start with anything else', () => {
		expect(Object.keys(entry)).toEqual(['default']);
	});

	it('adds a report to the private list, with the key and nothing about the visitor', async () => {
		const asked = github();
		const res = await post(report, { 'CF-Connecting-IP': '203.0.113.7', 'User-Agent': 'visitor', Cookie: 'a=1' });
		expect(res.status).toBe(201);
		expect(await res.json()).toEqual({ answer: 'sent' });
		const sent = asked.find((x) => x.init.method === 'POST')!;
		expect(sent.url.href).toBe('https://api.github.com/repos/someone/reports/issues');
		expect(sent.init.headers).toMatchObject({ Authorization: 'Bearer the-key' });
		expect(JSON.parse(sent.init.body as string)).toEqual({ title: 'Problem: The circle is gone', body: expect.stringContaining('Page: /en/') });
		expect(JSON.stringify(asked)).not.toMatch(/203\.0\.113\.7|visitor"|a=1/);
	});

	it('takes nothing from another site, a plain form or a program that fills in every field', async () => {
		const asked = github();
		expect((await post(report, { Origin: 'https://elsewhere.example' })).status).toBe(403);
		expect((await post(report, { 'Content-Type': 'text/plain' })).status).toBe(400);
		expect((await post({ ...report, more: 'x' })).status).toBe(400);
		expect((await post('{not json')).status).toBe(400);
		expect((await post(`"${'x'.repeat(30_000)}"`)).status).toBe(400);
		expect(asked).toEqual([]);
	});

	it('takes no more than so many an hour and a day', async () => {
		const ago = (ms: number) => Date.now() - ms;
		let asked = github({ newest: (n) => (n === PER_HOUR ? ago(50 * 60_000) : null) });
		expect((await post()).status).toBe(429);
		expect(asked.some((x) => x.init.method === 'POST')).toBe(false);
		asked = github({ newest: (n) => (n === PER_DAY ? ago(23 * 3_600_000) : ago(2 * 3_600_000)) });
		expect((await post()).status).toBe(429);
		github({ newest: (n) => (n === PER_DAY ? ago(25 * 3_600_000) : ago(2 * 3_600_000)) });
		expect((await post()).status).toBe(201);
	});

	it('never says sent when it was not', async () => {
		expect((await post(report, {}, { REPORTS_REPO: 'someone/reports' })).status).toBe(503);
		github({ list: 401 });
		expect((await post()).status).toBe(502);
		github({ add: 404 });
		expect((await post()).status).toBe(502);
		github({ add: 403, addHeaders: { 'Retry-After': '60' } });
		expect((await post()).status).toBe(429);
		vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('no way through')));
		expect((await post()).status).toBe(502);
	});

	it('answers 404 for any other address without a file, as before', async () => {
		expect((await site.fetch(new Request(`${AT}/nothing/here`), env)).status).toBe(404);
		expect((await site.fetch(new Request(`${AT}/api/report`), env)).status).toBe(405);
	});
});
