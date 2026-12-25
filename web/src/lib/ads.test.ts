import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ADS, LOOK_ONLY, adsOn, ANSWER_VERSION, isAdCookie, isAdStorage, placeFor, readAnswer, sizeFor, writeAnswer, type Screen } from './ads';
import { adsPolicy, newNonce, OPEN_META, openForAds, openPage } from './ads-policy';
import { ADS_TEXT } from './i18n-ads';

const at = (s: Partial<Screen>): Screen => ({ locale: 'en', path: '/en/', words: 'fine', width: 1280, height: 800, ...s });

describe('switching ads on', () => {
	it('is never left in the trial that draws boxes', () => expect(LOOK_ONLY).toBe(false));

	it('takes an account and an ad unit', () => {
		const client = 'ca-pub-1234567890123456';
		expect(adsOn({ client: '', canvas: '', page: '' })).toBe(false);
		expect(adsOn({ client, canvas: '', page: '' })).toBe(false);
		expect(adsOn({ client: 'pub-1234567890123456', canvas: '1', page: '1' })).toBe(false);
		expect(adsOn({ client, canvas: '', page: '1' })).toBe(true);
	});

	it('goes with the same account in ads.txt, and with none while there is no account', () => {
		const file = 'static/ads.txt';
		if (!ADS.client) expect(existsSync(file)).toBe(false);
		else expect(readFileSync(file, 'utf8')).toContain(`google.com, ${ADS.client.replace('ca-', '')}, DIRECT`);
	});

	it('goes with a privacy page, which Google and the Saudi law both ask for', () => {
		if (adsOn()) expect(existsSync('src/routes/[locale]/privacy/+page.svelte')).toBe(true);
	});
});

describe('where an ad may stand', () => {
	it('beside words: under the canvas on a computer, at the end of a word’s page anywhere', () => {
		for (const path of ['/en/', '/en/across/', '/en/meaning/']) expect(placeFor(at({ path }))).toBe('canvas');
		expect(placeFor(at({ path: '/en/word/en/eye/' }))).toBe('page');
		expect(placeFor(at({ path: '/en/word/en/eye/', width: 390 }))).toBe('page');
	});
	it('not under the canvas on a phone or in a low window', () => {
		expect(placeFor(at({ width: 390, height: 844 }))).toBeNull();
		expect(placeFor(at({ height: 500 }))).toBeNull();
	});
	it('not on Persian pages, an empty canvas, or beside an offensive word', () => {
		expect(placeFor(at({ locale: 'fa', path: '/fa/' }))).toBeNull();
		expect(placeFor(at({ words: 'none' }))).toBeNull();
		expect(placeFor(at({ words: 'offensive', path: '/en/word/en/eye/' }))).toBeNull();
	});
	it('not on the study board or on screens with nothing of their own to read', () => {
		for (const p of ['canvas', 'saved', 'languages', 'about', 'credits', 'contribute', 'privacy', 'words']) expect(placeFor(at({ path: `/en/${p}/` }))).toBeNull();
	});
	it('in a size that fits', () => {
		expect(sizeFor('canvas', 1000)).toEqual({ width: 728, height: 90 });
		expect(sizeFor('page', 330)).toEqual({ width: 320, height: 100 });
		expect(sizeFor('page', 200)).toBeNull();
	});
});

describe('the answer', () => {
	it('is kept with its date', () => {
		expect(JSON.parse(writeAnswer('yes', new Date('2027-01-02T03:04:05Z')))).toEqual({ answer: 'yes', v: ANSWER_VERSION, at: '2027-01-02T03:04:05.000Z' });
		expect(readAnswer(writeAnswer('yes'))).toBe('yes');
		expect(readAnswer(writeAnswer('no'))).toBe('no');
	});
	it('is no answer when nothing, or something else, is kept', () => {
		for (const raw of [null, '', 'yes', '{}', '{"answer":"maybe"}', '[]']) expect(readAnswer(raw)).toBeNull();
	});
	it('to an earlier text: a yes is asked for again, a no still stands', () => {
		expect(readAnswer(JSON.stringify({ answer: 'yes', v: ANSWER_VERSION - 1 }))).toBeNull();
		expect(readAnswer(JSON.stringify({ answer: 'no', v: ANSWER_VERSION - 1 }))).toBe('no');
	});
	it('taken back removes the ads’ own cookies and nothing of the app’s', () => {
		expect(['__gads', '__gpi', '__eoi'].every(isAdCookie)).toBe(true);
		expect(['theme', 'locale', 'ads-answer'].some(isAdCookie)).toBe(false);
		expect(['theme', 'locale', 'look', 'nav-collapsed', 'advanced-settings', 'ads-answer', 'dl-auto'].some(isAdStorage)).toBe(false);
	});
});

describe('the policy of a page with ads', () => {
	const html =
		'<!doctype html><html><head><meta http-equiv="content-security-policy" content="script-src \'self\' \'sha256-x=\'"><meta name="referrer" content="same-origin" /><link rel="modulepreload" href="/a.js"><link rel="stylesheet" href="/a.css"><script>1</script></head><body><script type="module">2</script></body></html>';

	it('puts its number on every script and takes the strict one out', () => {
		const out = openPage(html, 'N');
		expect(out).not.toMatch(/http-equiv/i);
		expect(out.match(/<script nonce="N"/g)).toHaveLength(2);
		expect(out).toContain('<link nonce="N" rel="modulepreload"');
		expect(out).toContain('<link rel="stylesheet"');
		expect(out).toContain(`<meta name="${OPEN_META}" content="yes" />`);
	});
	it('is new for each page, and leaves everything that isn’t a page alone', async () => {
		const page = () => new Response(html, { headers: { 'content-type': 'text/html', 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'self'" } });
		const [a, b] = await Promise.all([openForAds(page()), openForAds(page())]);
		const policy = a.headers.get('content-security-policy')!;
		expect(policy).not.toBe(b.headers.get('content-security-policy'));
		expect(policy).toContain("'strict-dynamic'");
		expect(policy).toContain("frame-ancestors 'none'");
		expect(a.headers.get('x-frame-options')).toBe('DENY');
		expect(await a.text()).toContain(/'nonce-([^']+)'/.exec(policy)![1]);
		const json = new Response('{}', { headers: { 'content-type': 'application/json' } });
		expect(await openForAds(json)).toBe(json);
		const missing = new Response(html, { status: 404, headers: { 'content-type': 'text/html' } });
		expect(await openForAds(missing)).toBe(missing);
	});
	it('has a number nobody can guess', () => {
		expect(new Set(Array.from({ length: 50 }, newNonce)).size).toBe(50);
		expect(adsPolicy(newNonce())).toMatch(/'nonce-[A-Za-z0-9+/]{24}'/);
	});
});

describe('the texts', () => {
	it('use only the words Google allows above its ads, and never ask anyone to click', () => {
		expect(Object.fromEntries(Object.entries(ADS_TEXT).map(([l, t]) => [l, t.label]))).toMatchObject({ en: 'Advertisements', ar: 'إعلانات', it: 'Pubblicità' });
		expect(JSON.stringify(ADS_TEXT)).not.toMatch(/support us|click|ادعم|sostienici|حمایت/i);
	});
	it('say the same things in every language', () => {
		for (const t of Object.values(ADS_TEXT)) {
			expect(t.body).toHaveLength(ADS_TEXT.en.body.length);
			for (const s of [t.saidYes, t.saidNo]) expect(s).toMatch(/\{settings\}.*\{tab\}/);
		}
	});
});
