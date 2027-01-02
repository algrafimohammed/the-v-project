import type { Lang } from '../i18n';
import type { Order, Part } from '../sentences';
import { read, type Place } from './files.ts';
import { key, link, readForms, readTable, type Forms, type Table, type WordLink } from './links.ts';
import { WASM } from '../fast/judge-wasm.ts';
import { choose, weighed } from './choose.ts';
import { Judge, judged, Taught } from './judge.ts';
import type { Pair } from './orders.ts';
import { text as textOf } from './pack.ts';
import { ArabicForms, Reader, tokens, type Read } from './reader.ts';
import { Scorer } from './scorer.ts';
import { ending, parts, sentencesIn, wholeOrders } from './sentence.ts';

/** Links the words of a typed sentence to those of its translations, and works out the orders a translation can be said in. */
export type StudyAsk = { n: number; place: Place } & (
	| { do: 'links'; from: Lang; text: string; l: Lang; to: string }
	/** `en`: the same sentence in English, which the order rules are checked against. `source`: what the translation was made from, in `from`. */
	| { do: 'orders'; l: Lang; text: string; en: string; from: Lang; source: string }
	/** The sentence's own words, its first without the capital it has only as the first. */
	| { do: 'words'; l: Lang; text: string }
);
export type StudySays = { n: number } & ({ got: number } | { links: WordLink[] } | { words: Part[]; orders: Order[] } | { failed: string });

const say = (x: StudySays) => postMessage(x);
const once = new Map<string, Promise<unknown>>();
/** Read on the first use, and again after a failure. */
function kept<T>(name: string, get: () => Promise<T>): Promise<T> {
	const had = once.get(name) as Promise<T> | undefined;
	if (had) return had;
	const now = get();
	once.set(name, now);
	now.catch(() => once.delete(name));
	return now;
}

async function links(p: Place, got: (n: number) => void, x: Lang, tx: string, y: Lang, ty: string): Promise<WordLink[]> {
	const [a, b, ta, tb] = x < y ? [x, y, tx, ty] : [y, x, ty, tx];
	const forms = (l: Lang) => kept<Forms>(`lex-${l}`, async () => readForms(await read(p, `lex-${l}.bin`, got)));
	const [table, fa, fb] = await Promise.all([kept<Table>(`links-${a}${b}`, async () => readTable(await read(p, `links-${a}${b}.bin`, got))), forms(a), forms(b)]);
	return link(ta, tb, a, b, table, fa, fb);
}

const code = () => Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0));
/** The model that made the translation, as the judge of its orders; none where the browser can't run it, or it was not taught on these two languages. */
async function judgeOf(p: Place, got: (n: number) => void, from: Lang, l: Lang): Promise<{ judge: Judge; taught: Taught } | null> {
	if (!judged(from, l)) return null;
	try {
		const [taught, model, vocab] = await Promise.all([kept(`judge-${l}`, async () => new Taught(await read(p, `judge-${l}.bin`, got))), read(p, `${from}-${l}-model.bin`, got), read(p, `${from}-${l}-vocab.bin`, got)]);
		const judge = new Judge(code(), model, vocab);
		await judge.ready();
		return { judge, taught };
	} catch {
		return null;
	}
}

async function reader(p: Place, got: (n: number) => void, langs: Lang[]): Promise<Reader> {
	const r = await kept('reader', async () => {
		const r = new Reader(await read(p, 'reader.bin', got));
		// A browser without the fast sums does them in JavaScript.
		await r.quicken(code()).catch(() => {});
		return r;
	});
	await Promise.all(
		langs.map((l) =>
			kept(`words-${l}`, async () => {
				const [w, f] = await Promise.all([read(p, `words-${l}.bin`, got), l === 'ar' ? read(p, 'forms-ar.bin', got) : null]);
				if (f) r.forms = new ArabicForms(f);
				r.learn(l, w);
			})
		)
	);
	return r;
}
const readOne = (r: Reader, text: string, l: Lang): Read[] => r.read(tokens(text, l), l);

async function ways(p: Place, got: (n: number) => void, l: Lang, text: string, en: string, from: Lang, source: string): Promise<{ words: Part[]; orders: Order[] }> {
	const [r, scorer, ties] = await Promise.all([reader(p, got, l === 'en' ? ['en'] : ['en', l]), kept(`orders-${l}`, async () => new Scorer(await read(p, `orders-${l}.bin`, got))), l === 'fa' ? kept('pairs-fa', async () => new Set(textOf(await read(p, 'pairs-fa.bin', got)).split('\n'))) : null]);
	const know = { forms: r.forms, tied: (a: string, b: string) => !!ties?.has(`${key(a)} ${key(b)}`) };
	const by = await judgeOf(p, got, from, l);
	const one = async (text: string, en: string, source: string) => {
		const T = readOne(r, text, l);
		const pairs = l === 'en' ? [] : (await links(p, got, 'en', en, l, text)).map((q): Pair => (l < 'en' ? [q.b, q.a] : [q.a, q.b]));
		const side = l === 'en' ? undefined : { read: readOne(r, en, 'en'), pairs };
		return (by && (await weighed(text, l, T, r, know, scorer, side, source, by.judge, by.taught))) || choose(text, l, T, r, know, scorer, side);
	};
	const [mine, theirs, whence] = [text, en, source].map(sentencesIn);
	if (mine.length < 2 || mine.length !== theirs.length || mine.length !== whence.length) return one(text, en, source);
	const each = [];
	for (let i = 0; i < mine.length; i++) each.push(await one(mine[i], theirs[i], whence[i]));
	const all = parts(ending(text).said, l, readOne(r, mine[0], l), l === 'en' ? undefined : readOne(r, theirs[0], 'en'));
	return { words: all, orders: wholeOrders(all, each, l) };
}

onmessage = async ({ data: q }: MessageEvent<StudyAsk>) => {
	const got = (bytes: number) => say({ n: q.n, got: bytes });
	try {
		if (q.do === 'links') say({ n: q.n, links: await links(q.place, got, q.from, q.text, q.l, q.to) });
		else if (q.do === 'orders') say({ n: q.n, ...(await ways(q.place, got, q.l, q.text, q.en, q.from, q.source)) });
		else {
			const T = readOne(await reader(q.place, got, [q.l]), q.text, q.l);
			say({ n: q.n, words: parts(q.text.replace(/[.!?؟…۔]+$/u, ''), q.l, T), orders: [] });
		}
	} catch (e) {
		say({ n: q.n, failed: String(e) });
	}
};
