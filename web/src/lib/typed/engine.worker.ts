import type { Lang } from '../i18n';
import { read, script, type Place } from './files.ts';
import { sentencesIn } from './sentence.ts';

/**
 * Firefox's own translator (Bergamot with Mozilla's models), translating what was written in one direction.
 * A model takes about 360 MB of memory while it is loaded, and the engine gives none of it back: so the
 * page starts one of these for each direction and ends it once it has answered.
 */
export interface EngineAsk {
	place: Place;
	from: Lang;
	to: Lang;
	text: string;
}
export type EngineSays = { got: number } | { text: string } | { failed: string };

/* The little of the engine that is used here. */
interface Gone {
	delete(): void;
}
interface Engine {
	asm: Record<string, (...a: number[]) => number>;
	AlignedMemory: new (size: number, align: number) => { getByteArrayView(): Uint8Array };
	AlignedMemoryList: new () => { push_back(m: unknown): void };
	VectorString: new () => Gone & { push_back(t: string): void };
	VectorResponseOptions: new () => Gone & { push_back(o: object): void };
	BlockingService: new (o: object) => { translate(model: unknown, input: unknown, options: unknown): Gone & { get(i: number): { getTranslatedText(): string } } };
	TranslationModel: new (config: string, model: unknown, lex: unknown, vocabs: unknown, quality: null) => unknown;
}

const say = (x: EngineSays) => postMessage(x);
const got = (n: number) => say({ got: n });

/** The fast multiplying Firefox does in the browser itself is done by the engine's own code elsewhere. */
const OWN: Record<string, string> = {
	int8_prepare_a: 'int8PrepareAFallback',
	int8_prepare_b: 'int8PrepareBFallback',
	int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback',
	int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback',
	int8_prepare_bias: 'int8PrepareBiasFallback',
	int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback',
	int8_select_columns_of_b: 'int8SelectColumnsOfBFallback'
};
async function start(place: Place): Promise<Engine> {
	const [wasm, at] = await Promise.all([read(place, 'engine.bin', got), script(place, 'engine.js', got)]);
	const { default: run } = (await import(/* @vite-ignore */ new URL(at, location.href).href)) as { default: (m: object) => void };
	return new Promise((ok, no) => {
		const engine = {
			print() {},
			printErr() {},
			onAbort: () => no(new Error('the translator stopped')),
			instantiateWasm(info: WebAssembly.Imports, ready: (i: WebAssembly.Instance) => void) {
				const multiply = Object.fromEntries(Object.entries(OWN).map(([k, n]) => [k, (...a: number[]) => (engine as unknown as Engine).asm[n](...a)]));
				WebAssembly.instantiate(wasm, { ...info, wasm_gemm: multiply }).then((r) => ready(r.instance), no);
				return {};
			},
			onRuntimeInitialized: () => ok(engine as unknown as Engine)
		};
		run(engine);
	});
}

onmessage = async ({ data }: MessageEvent<EngineAsk>) => {
	try {
		const { place, from, to, text } = data;
		const way = `${from}-${to}`;
		const [E, model, lex, vocab] = await Promise.all([start(place), read(place, `${way}-model.bin`, got), read(place, `${way}-lex.bin`, got), read(place, `${way}-vocab.bin`, got)]);
		const put = (b: Uint8Array, align: number) => {
			const m = new E.AlignedMemory(b.byteLength, align);
			m.getByteArrayView().set(b);
			return m;
		};
		const vocabs = new E.AlignedMemoryList();
		vocabs.push_back(put(vocab, 64));
		const config = ['beam-size: 1', 'normalize: 1.0', 'word-penalty: 0', 'max-length-break: 128', 'mini-batch-words: 1024', 'workspace: 128', 'max-length-factor: 2.0', 'skip-cost: true', 'cpu-threads: 0', 'quiet: true', 'quiet-translation: true', 'gemm-precision: int8shiftAlphaAll', 'alignment: soft', ''].join('\n');
		const translator = new E.TranslationModel(config, put(model, 256), put(lex, 64), vocabs, null);
		// One sentence at a time: together, the sign between two of them is sometimes lost.
		const service = new E.BlockingService({ cacheSize: 0 });
		const out = sentencesIn(text).map((sentence) => {
			const [input, options] = [new E.VectorString(), new E.VectorResponseOptions()];
			input.push_back(sentence);
			options.push_back({ qualityScores: false, alignment: false, html: false });
			const t = service.translate(translator, input, options).get(0).getTranslatedText().trim();
			return /[.!?؟…۔]["»”]?$/u.test(t) ? t : t + (/[.!?؟…۔]+$/u.exec(sentence)?.[0] ?? '');
		});
		say({ text: out.join(' ') });
	} catch (e) {
		say({ failed: String(e) });
	}
};
