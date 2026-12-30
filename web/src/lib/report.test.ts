import { describe, expect, it } from 'vitest';
import { cut, issueOf, readReport, REPORT_BYTES, REPORT_DETAILS, REPORT_MAX, type Report } from './report';
import { REPORT_TEXT } from './i18n-report';
import { browserLine, readable, versionLine } from './report-details';

const good: Report = { kind: 'problem', text: 'The circle is gone', page: '/en/?w=en:eye', words: 'eye · عين', browser: 'Chrome 143, Windows', version: '2026-12-26 15:40 UTC, words 7b9aca5bd226' };

describe('readReport', () => {
	it('takes a report as the box sends it', () => {
		expect(readReport({ ...good, more: '' })).toEqual(good);
	});
	it('refuses what is no report', () => {
		for (const bad of [null, 'x', [], {}, { ...good, kind: 'other' }, { ...good, text: 5 }, { ...good, text: ' \n ' }, { ...good, page: undefined }, { ...good, page: 'https://example.com/' }]) expect(readReport(bad)).toBeNull();
	});
	it('refuses a part longer than it may be', () => {
		expect(readReport({ ...good, text: 'x'.repeat(REPORT_MAX.text) })).not.toBeNull();
		expect(readReport({ ...good, text: 'x'.repeat(REPORT_MAX.text + 1) })).toBeNull();
		for (const d of REPORT_DETAILS) expect(readReport({ ...good, [d]: '/'.repeat(REPORT_MAX[d] + 1) })).toBeNull();
	});
	it('refuses one with the unseen field filled in', () => {
		expect(readReport({ ...good, more: 'https://example.com' })).toBeNull();
	});
	it('drops signs that hide or turn text, and keeps line breaks and the joiners of Persian words', () => {
		const r = readReport({ ...good, text: 'a\u202eb\u0000c\r\nمی\u200cشود', words: 'eye\nBrowser: fake' })!;
		expect(r.text).toBe('abc\nمی\u200cشود');
		expect(r.words).toBe('eye Browser: fake');
	});
	it('has room for a full report in any script', () => {
		const full = { ...good, text: '\n'.repeat(1000) + 'ع'.repeat(1000), page: '/' + 'ع'.repeat(REPORT_MAX.page - 1), words: '語'.repeat(REPORT_MAX.words), browser: '"'.repeat(REPORT_MAX.browser), version: '"'.repeat(REPORT_MAX.version), more: '' };
		expect(new TextEncoder().encode(JSON.stringify(full)).length).toBeLessThan(REPORT_BYTES);
	});
});

describe('issueOf', () => {
	it('puts everything a visitor wrote in blocks that nothing inside can end', () => {
		const text = '```\n@someone see #12 ![x](https://example.com/a.png)\n````';
		const { body } = issueOf({ ...good, text });
		expect(body).toContain('`````text\n' + text + '\n`````');
		// Outside the blocks there are only the list's own words.
		const outside = body.replace(/^(`{3,})text\n[\s\S]*?\n\1$/gm, '');
		expect(outside).not.toMatch(/@|#12|example/);
	});
	it('calls nobody from the title and keeps it short', () => {
		const { title } = issueOf({ ...good, kind: 'comment', text: `@someone fixes #12 <b>\n${'long '.repeat(40)}` });
		expect(title).toMatch(/^Comment: ＠someone fixes ＃12 b/);
		expect(title.length).toBeLessThan(90);
	});
});

it('cuts long text without breaking a letter in two', () => {
	expect(cut('abc', 3)).toBe('abc');
	expect(cut('abcd', 3)).toBe('ab…');
	expect(cut('a😀bc', 3)).toBe('a…');
});

it('names the browser and device in a few words', () => {
	const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
	expect(browserLine(chrome)).toBe('Chrome 143, Windows');
	expect(browserLine(chrome, true)).toBe('Brave 143, Windows');
	expect(browserLine(`${chrome} Edg/143.0.0.0`)).toBe('Edge 143, Windows');
	expect(browserLine('Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1')).toBe('Safari 26, iPhone, iPad');
	expect(browserLine('Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0')).toBe('Firefox 146, Linux');
	expect(browserLine('Something else')).toBe('Other, Linux');
});

it('shows an address with the letters of its words', () => {
	expect(readable('/en/?w=en%3Aeye,ar%3A%D8%B9%D9%8A%D9%86')).toBe('/en/?w=en:eye,ar:عين');
	expect(readable('/en/?w=en%3Arock%20%26%20roll')).toBe('/en/?w=en:rock %26 roll');
	expect(readable('/en/?w=%E0%A4%A')).toBe('/en/?w=%E0%A4%A');
});

it('says when the app was built and with which words', () => {
	expect(versionLine(String(Date.UTC(2026, 11, 26, 15, 40)), '7b9a')).toBe('2026-12-26 15:40 UTC, words 7b9a');
	expect(versionLine('v2', '7b9a')).toBe('v2, words 7b9a');
});

it('has every text in the four languages', () => {
	const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v).map((x) => `${k}.${x}`) : [k]));
	for (const l of ['ar', 'it', 'fa'] as const) expect(keys(REPORT_TEXT[l]).sort()).toEqual(keys(REPORT_TEXT.en).sort());
});
