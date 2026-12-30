import { afterEach, describe, expect, it, vi } from 'vitest';
import { assignKin, EtymologySource, formKey, formsOf, languageName, layoutTree, type EtyForm, type EtyStep } from './etymology';

const chain = (...forms: [string, string][]): EtyStep[] => {
	let steps: EtyStep[] = [];
	for (const [l, t] of [...forms].reverse()) steps = [{ k: ['bor'], n: [{ l, t, ...(steps.length ? { e: steps } : {}) }] }];
	return steps;
};
const label = (f: EtyForm) => [f.t, f.l];

describe('reading etymologies', () => {
	afterEach(() => vi.unstubAllGlobals());
	const manifest = { version: 'v1', words: 1, tb: { count: 1 }, kin: { count: 1 }, gl: { count: 1 } };
	const from = (answer: () => Response) => {
		const asked: string[] = [];
		const source = new EtymologySource(() => '', () => manifest, (async (url: string) => (asked.push(url), answer())) as typeof fetch);
		return { source, asked };
	};

	it('says when a tree could not be read, apart from having none, and asks again the next time', async () => {
		let up = false;
		const { source, asked } = from(() => (up ? new Response(JSON.stringify({ 'en:eye': [{ p: ['noun'], e: [] }] })) : new Response('no', { status: 503 })));
		await expect(source.trees('en:eye')).rejects.toThrow();
		// What only adds to a tree is left out instead.
		expect(await source.kin('x|y')).toEqual([]);
		expect(await source.meanings('x|y')).toBeUndefined();
		expect(await source.names()).toEqual({});
		up = true;
		expect(await source.trees('en:eye')).toHaveLength(1);
		expect(await source.trees('en:other')).toEqual([]);
		expect(asked.filter((x) => x.includes('/tb/'))).toHaveLength(2);
	});

	it('finds the files of a newer version of the site when the ones it knew are gone', async () => {
		let now = manifest;
		let looked = 0;
		const files: Record<string, unknown> = { '/data/ety/v2/tb/0.json': { 'en:eye': [{ p: ['noun'], e: [] }] } };
		const fetcher = (async (url: string) => (files[url] ? new Response(JSON.stringify(files[url])) : new Response('no', { status: 404 }))) as typeof fetch;
		const source = new EtymologySource(() => '', () => now, fetcher, async () => (looked++, (now = { ...manifest, version: 'v2' })));
		expect(await source.trees('en:eye')).toHaveLength(1);
		// Gone from the new one too: a failure, asked about once.
		await expect(new EtymologySource(() => '', () => now, fetcher, async () => looked++).kin('x|y')).resolves.toEqual([]);
		expect(looked).toBe(2);
	});

	it('reads trees early, once, and not for someone saving data', async () => {
		const { source, asked } = from(() => new Response('{}'));
		vi.stubGlobal('navigator', { connection: { saveData: true } });
		source.early(['en:eye']);
		expect(asked).toHaveLength(0);
		vi.stubGlobal('navigator', {});
		source.early(['en:eye', 'en:ear']);
		await source.trees('en:eye');
		expect(asked).toHaveLength(1);
	});
});

describe('etymology tree layout', () => {
	const tree = { p: ['noun'], e: chain(['ota', 'مغازه'], ['gkm', 'μαγαζίον'], ['vec', 'magazén'], ['ar', 'مَخَازِن']) };
	const word: EtyForm = { l: 'fa', t: 'مغازه', e: tree.e };

	it('puts the word at the bottom and the oldest form at the top, arrows from older to newer', () => {
		const lay = layoutTree({ word, tree, label });
		const w = lay.nodes.find((n) => n.kind === 'word')!;
		const oldest = lay.nodes.filter((n) => n.oldest);
		expect(oldest.map((n) => n.form!.t)).toEqual(['مَخَازِن']);
		expect(oldest[0].y).toBeLessThan(w.y);
		const last = lay.edges.find((e) => e.to === w.id)!;
		expect(lay.nodes.find((n) => n.id === last.from)!.form!.t).toBe('مغازه');
		expect(last.kinds).toEqual(['bor']);
	});

	it('folds a deep branch by default, but never to hide only a step or two', () => {
		const deep = chain(...Array.from({ length: 10 }, (_, i) => ['la', `f${i}`] as [string, string]));
		const lay = layoutTree({ word: { l: 'en', t: 'x', e: deep }, tree: { p: [], e: deep }, label });
		const stub = lay.nodes.find((n) => n.kind === 'stub')!;
		expect(stub.count).toBe(4);
		expect(lay.nodes.filter((n) => n.kind === 'form' || n.kind === 'root')).toHaveLength(6);
		const seven = chain(...Array.from({ length: 7 }, (_, i) => ['la', `f${i}`] as [string, string]));
		expect(layoutTree({ word: { l: 'en', t: 'x', e: seven }, tree: { p: [], e: seven }, label }).nodes.some((n) => n.kind === 'stub')).toBe(false);
		// Unfolded by the user.
		const open = layoutTree({ word: { l: 'en', t: 'x', e: deep }, tree: { p: [], e: deep }, label, fold: { [stub.id.slice(0, -1)]: false } });
		expect(open.nodes.some((n) => n.kind === 'stub')).toBe(false);
	});

	it('hangs kin words in a column on the right, each pill pushed below an opened list', () => {
		const kin = { [formKey('ar', 'مَخَازِن')]: [{ id: 'ar:مخازن', label: 'مخازن' }, { id: 'fa:مخزن', label: 'مخزن' }], [formKey('vec', 'magazén')]: [{ id: 'it:magazzino', label: 'magazzino' }] };
		const shut = layoutTree({ word, tree, label, kin });
		const pills = shut.nodes.filter((n) => n.kind === 'more');
		expect(pills.map((p) => p.count)).toEqual([2, 1]);
		const treeRight = Math.max(...shut.nodes.filter((n) => n.kind !== 'more').map((n) => n.x + n.w));
		expect(pills.every((p) => p.x > treeRight)).toBe(true);
		const open = layoutTree({ word, tree, label, kin, open: [pills[0].id] });
		const items = open.nodes.filter((n) => n.kind === 'kin');
		expect(items.map((n) => n.word)).toEqual(['ar:مخازن', 'fa:مخزن']);
		const second = open.nodes.filter((n) => n.kind === 'more')[1];
		expect(second.y).toBeGreaterThanOrEqual(items[1].y + items[1].h);
	});
});

describe('kin', () => {
	it('puts each word under the nearest form it shares, once, and leaves out other languages', () => {
		const steps = chain(['ang', 'ēage'], ['gem-pro', '*augô']);
		const forms = formsOf(steps);
		expect(forms.map((f) => [f.key, f.depth])).toEqual([
			['ang|ēage', 1],
			['gem-pro|*augô', 2]
		]);
		const got = assignKin(forms, { 'ang|ēage': ['en:eye', 'en:eyelet'], 'gem-pro|*augô': ['en:eyelet', 'it:x', 'fa:y'] }, 'en:eye', new Set(), (id) => !id.startsWith('fa:'));
		expect(got).toEqual({ 'ang|ēage': ['en:eyelet'], 'gem-pro|*augô': ['it:x'] });
	});
	it('names languages in the reader’s language when it can', () => {
		expect(languageName('ar', 'en', {})).toBe('Arabic');
		expect(languageName('ira-pro', 'en', { 'ira-pro': 'Proto-Iranian' })).toBe('Proto-Iranian');
	});
});

import { branchOf, layoutCircles, mirror, pickBranches, wiktionaryUrl, type EtyForm as F } from './etymology';

describe('circle style', () => {
	const sugar: F = {
		l: 'en',
		t: 'sugar',
		e: [{ k: ['inh'], n: [{ l: 'enm', t: 'sugre', e: [{ k: ['bor'], n: [{ l: 'fro', t: 'çucre', e: [{ k: ['bor'], n: [{ l: 'ar', t: 'سُكَّر' }] }] }] }] }] }]
	};
	const tree = { p: ['noun'], e: sugar.e! };
	const base = { word: sugar, tree, label: (f: F) => [f.t], radius: () => 50 };

	it('lays the oldest form on the left and the word on the right', () => {
		const l = layoutCircles(base);
		const x = (t: string) => l.nodes.find((n) => n.form?.t === t)!.x;
		expect(x('سُكَّر')).toBeLessThan(x('çucre'));
		expect(x('çucre')).toBeLessThan(x('sugre'));
		expect(x('sugre')).toBeLessThan(x('sugar'));
		expect(l.edges.map((e) => e.kinds[0]).sort()).toEqual(['bor', 'bor', 'inh']);
	});

	it('mirrors for right-to-left reading', () => {
		const l = mirror(layoutCircles(base));
		const x = (t: string) => l.nodes.find((n) => n.form?.t === t)!.x;
		expect(x('سُكَّر')).toBeGreaterThan(x('sugar'));
	});

	it('keeps the oldest form in view when the steps between are folded', () => {
		const l = layoutCircles({ ...base, fold: { 'w.0.0': true } });
		expect(l.nodes.find((n) => n.kind === 'stub')?.count).toBe(1);
		expect(l.nodes.some((n) => n.form?.t === 'سُكَّر' && n.oldest)).toBe(true);
		expect(l.nodes.some((n) => n.form?.t === 'çucre')).toBe(false);
	});

	it('draws a cousin as a branch from the form they share, with the steps between', () => {
		const zucchero = { p: ['noun'], e: [{ k: ['bor'], n: [{ l: 'ar', t: 'سُكَّر' }] }] };
		const got = branchOf('it:zucchero', { l: 'it', t: 'zucchero', i: 'it:zucchero' }, [zucchero], 'ar|سُكَّر', () => false);
		expect(got?.at).toBe('ar|سُكَّر');
		expect(got?.branch.path.map((p) => [p.form.t, p.kinds[0]])).toEqual([['zucchero', 'bor']]);
		const l = layoutCircles({ ...base, branches: { 'ar|سُكَّر': [got!.branch] } });
		const z = l.nodes.find((n) => n.word === 'it:zucchero')!;
		const root = l.nodes.find((n) => n.form?.t === 'سُكَّر')!;
		expect(z.x).toBeGreaterThan(root.x);
		expect(l.edges.some((e) => e.from === root.id && e.to === z.id && e.kinds[0] === 'bor')).toBe(true);
	});

	it('hangs a word that grew from the shown word from the word itself', () => {
		const sugary = { p: ['adj'], e: [{ k: ['formed'], n: [{ l: 'en', t: 'sugar', e: sugar.e }] }] };
		const got = branchOf('en:sugary', { l: 'en', t: 'sugary', i: 'en:sugary' }, [sugary], 'enm|sugre', (f) => f.t === 'sugar');
		expect(got?.at).toBe('self');
		expect(got?.branch.path.map((p) => p.form.t)).toEqual(['sugary']);
	});

	it('draws one branch per first step and at most two of a language', () => {
		const b = (id: string, ...ts: string[]) => ({ id, path: ts.map((t) => ({ form: { l: id.slice(0, 2), t }, kinds: ['bor'] })) });
		const got = pickBranches([b('it:aminozucchero', 'zucchero', 'aminozucchero'), b('it:zucchero', 'zucchero'), b('fa:شکر', 'شکر'), b('it:zuccherare', 'zuccherare')]);
		expect(got.map((x) => x.id)).toEqual(['fa:شکر', 'it:zuccherare', 'it:zucchero']);
	});

	it('links a form to its Wiktionary page', () => {
		expect(wiktionaryUrl({ l: 'gem-pro', t: '*bakaną' }, 'Proto-Germanic')).toBe(`https://en.wiktionary.org/wiki/Reconstruction:Proto-Germanic/${encodeURIComponent('bakaną')}#Proto-Germanic`);
		expect(wiktionaryUrl({ l: 'ar', t: 'مَخْزَن' }, 'Arabic')).toBe(`https://en.wiktionary.org/wiki/${encodeURIComponent('مخزن')}#Arabic`);
		expect(wiktionaryUrl({ l: 'enm', t: 'sugre' }, 'Middle English')).toBe('https://en.wiktionary.org/wiki/sugre#Middle_English');
	});
});

describe('the search for earlier forms', () => {
	const source = (st: Record<string, unknown>) =>
		new EtymologySource(
			() => '',
			() => ({ version: 'v', words: 1, tb: { count: 1 }, kin: { count: 1 }, st: { count: 1 } }) as never,
			(async () => ({ ok: true, status: 200, json: async () => st })) as unknown as typeof fetch
		);
	const row = (t: string, n: number, ...more: unknown[]) => ['ang', t, 'en:x', n, ...more];

	it('answers from the second letter on', async () => {
		const s = source({ fu: [row('fūl', 9), row('fugol', 4)], ful: [row('fūl', 9)] });
		expect((await s.steps('fu')).map((x) => x.t)).toEqual(['fūl', 'fugol']);
		expect((await s.steps('ful')).map((x) => x.t)).toEqual(['fūl']);
	});

	it('says which have only offensive meanings, and finds as many beside them', async () => {
		const s = source({ abc: [...Array.from({ length: 5 }, (_, i) => row(`abc${i}`, 50 - i, 0, '', 1)), ...Array.from({ length: 12 }, (_, i) => row(`abcd${i}`, 20 - i, 0, 'fine'))] });
		const got = await s.steps('abc', 8);
		expect(got.filter((x) => x.rude)).toHaveLength(5);
		expect(got.filter((x) => !x.rude).map((x) => x.g)).toEqual(Array(8).fill('fine'));
		expect(got[0]).toEqual({ l: 'ang', t: 'abc0', word: 'en:x', n: 50, rude: true });
	});
});
