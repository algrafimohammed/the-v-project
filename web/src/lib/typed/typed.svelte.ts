import type { Lang } from '../i18n';
import type { Sentence, Way } from '../sentences';
import type { EngineAsk, EngineSays } from './engine.worker.ts';
import { dropOthers, have, type Manifest, type Place } from './files.ts';
import { judged } from './judge.ts';
import { begun, ending, joined, printed, tidy } from './sentence.ts';
import type { StudyAsk, StudySays } from './study.worker.ts';

const ENGINE = ['engine.js', 'engine.bin'];
/** What one sentence needs: translating first, then the links, then the word orders. */
function filesFor(from: Lang, to: Lang[]): string[] {
	const ways = [...(from === 'en' ? [] : [`${from}-en`]), ...to.filter((l) => l !== 'en').map((l) => `en-${l}`)];
	const table = (a: Lang, b: Lang) => `links-${[a, b].sort().join('')}.bin`;
	return [
		...new Set([
			...ENGINE,
			...ways.flatMap((w) => ['model', 'lex', 'vocab'].map((x) => `${w}-${x}.bin`)),
			...to.map((l) => table(from, l)),
			...to.filter((l) => l !== 'en').map((l) => table('en', l)),
			...new Set([from, 'en', ...to].map((l) => `lex-${l}.bin`)),
			'reader.bin',
			...to.map((l) => `orders-${l}.bin`),
			...to.filter((l) => judged(from, l)).map((l) => `judge-${l}.bin`),
			...new Set([from, 'en', ...to].map((l) => `words-${l}.bin`)),
			...(to.includes('ar') || from === 'ar' ? ['forms-ar.bin'] : []),
			...(to.includes('fa') ? ['pairs-fa.bin'] : [])
		])
	];
}
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** What a typed sentence is waiting for. */
export type Step = 'load' | 'translate' | 'order';
/** A newer sentence took its place. */
export class Stopped extends Error {}

/** Translates a typed sentence on the device, one at a time. */
class Typed {
	/** Bytes that have come and that will, while files are downloaded. */
	got = $state(0);
	due = $state(0);
	private place: Promise<Place & Manifest> | null = null;
	private study: Worker | null = null;
	private engine: Worker | null = null;
	private idle: ReturnType<typeof setTimeout> | undefined;
	private asks = new Map<number, { ok: (x: StudySays) => void; no: (e: Error) => void }>();
	private n = 0;
	private run = 0;

	/** Which files the site has; rejects when it can't be reached, or was built without them. */
	private where(base: string): Promise<Place & Manifest> {
		this.place ??= fetch(`${base}/typed/manifest.json`, { cache: 'no-cache' })
			.then((r) => (r.ok ? (r.json() as Promise<Manifest>) : Promise.reject(new Error(String(r.status)))))
			.then((m) => ({ ...m, at: `${base}/typed` }));
		this.place.catch(() => (this.place = null));
		return this.place;
	}
	/** Bytes still to download before a sentence can be translated. */
	async missing(base: string, from: Lang, to: Lang[]): Promise<number> {
		const p = await this.where(base);
		const names = filesFor(from, to);
		const on = await have(p, names);
		return names.filter((n) => !on.has(n)).reduce((n, f) => n + (p.files[f] ?? 0), 0);
	}

	private translate(ask: EngineAsk): Promise<string> {
		return new Promise((ok, no) => {
			const w = (this.engine = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' }));
			const end = () => {
				w.terminate();
				if (this.engine === w) this.engine = null;
			};
			w.onmessage = ({ data }: MessageEvent<EngineSays>) => {
				if ('got' in data) return void (this.got += data.got);
				end();
				if ('text' in data) ok(data.text);
				else no(new Error(data.failed));
			};
			w.onerror = (e) => (end(), no(new Error(e.message || 'the translator could not start')));
			w.postMessage(ask);
		});
	}
	private ask(q: StudyAsk extends infer A ? (A extends StudyAsk ? Omit<A, 'n'> : never) : never): Promise<StudySays> {
		clearTimeout(this.idle);
		if (!this.study) {
			const w = (this.study = new Worker(new URL('./study.worker.ts', import.meta.url), { type: 'module' }));
			w.onmessage = ({ data }: MessageEvent<StudySays>) => {
				if ('got' in data) return void (this.got += data.got);
				const a = this.asks.get(data.n);
				this.asks.delete(data.n);
				// Its tables take memory: gone when nobody has typed for a while.
				if (!this.asks.size) this.idle = setTimeout(() => this.rest(), 90_000);
				if ('failed' in data) a?.no(new Error(data.failed));
				else a?.ok(data);
			};
			w.onerror = (e) => {
				const open = [...this.asks.values()];
				this.rest();
				for (const a of open) a.no(new Error(e.message));
			};
		}
		const n = ++this.n;
		return new Promise((ok, no) => {
			this.asks.set(n, { ok, no });
			this.study!.postMessage({ ...q, n });
		});
	}
	private rest() {
		this.study?.terminate();
		this.study = null;
		this.asks.clear();
	}
	/** Gives up on the sentence being translated. */
	stop() {
		this.run++;
		this.engine?.terminate();
		this.engine = null;
	}

	/**
	 * The sentence with its translations, as each is ready, and once more when the word orders are.
	 * `show` gets the whole sentence every time.
	 */
	async go(base: string, text: string, from: Lang, to: Lang[], show: (s: Sentence, step: Step, l: Lang | null) => void): Promise<void> {
		this.stop();
		const run = this.run;
		const on = <T>(x: T): T => {
			if (run !== this.run) throw new Stopped();
			return x;
		};
		const place = on(await this.where(base));
		this.got = 0;
		this.due = on(await this.missing(base, from, to));
		void dropOthers(place);
		const { at, version } = place;
		const p: Place = { at, version };
		const { said, end } = ending(tidy(text));
		// The translator and the reader both learned from sentences that end with a sign.
		const whole = (t: string) => t + (end || '.');
		let s = begun(`own-${Date.now().toString(36)}`, text, from);
		const put = (next: Sentence, step: Step, l: Lang | null) => show((s = next), step, l);
		put(s, 'translate', from === 'en' ? (to[0] ?? null) : 'en');
		const said_ = new Map<Lang, string>();
		const english = from === 'en' ? said : ending(tidy(on(await this.translate({ place: p, from, to: 'en', text: whole(said) })))).said;
		for (const l of to) {
			const out = l === 'en' ? english : ending(printed(on(await this.translate({ place: p, from: 'en', to: l, text: whole(english) })), l)).said;
			if (!out) continue;
			said_.set(l, out);
			const r = on(await this.ask({ place: p, do: 'links', from, text: said, l, to: out }));
			if (!('links' in r)) continue;
			const next = to[to.indexOf(l) + 1];
			put(joined(s, l, out, r.links), next ? 'translate' : 'order', next ?? null);
		}
		// The word orders last: a sentence is worth reading before they are known, and without them.
		const own = on(await this.ask({ place: p, do: 'words', l: from, text: whole(said) }));
		if ('words' in own && same(own.words.map((w) => w.t.toLowerCase()), s.words.map((w) => w.t.toLowerCase()))) s = { ...s, words: s.words.map((w, i) => ({ ...w, t: own.words[i].t })) };
		for (const [l, out] of said_) {
			const r = on(await this.ask({ place: p, do: 'orders', l, text: whole(out), en: whole(english), from: l === 'en' ? from : 'en', source: whole(l === 'en' ? said : english) }));
			const way = s.to[l]?.[0];
			if (!way || !('orders' in r) || r.words.length !== way.words.length) continue;
			const now: Way = { ...way, words: way.words.map((w, i) => ({ ...w, t: r.words[i].t })), orders: r.orders };
			s = { ...s, to: { ...s.to, [l]: [now] } };
		}
		show(s, 'order', null);
		this.due = 0;
	}
}
export const typed = new Typed();
