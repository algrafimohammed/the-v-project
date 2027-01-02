// Puts what typed sentences need into static/typed (never in the repository): our own packed files from
// ../data/typed, the engine from its npm package, and Mozilla's translation models, fetched once from where
// Firefox gets them and checked against the hashes in ../data/typed/translator.json. Runs before
// `npm run dev` and `npm run build`; when the models can't be fetched the app works without typed sentences.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const ours = join(web, '..', 'data', 'typed');
const kept = join(web, '..', 'build', 'translator');
const out = join(web, 'static', 'typed');
const engine = join(web, 'node_modules', '@browsermt', 'bergamot-translator', 'worker', 'bergamot-translator-worker');
const sha = (b) => createHash('sha256').update(b).digest('hex');

async function main() {
	const list = JSON.parse(readFileSync(join(ours, 'translator.json'), 'utf8'));
	mkdirSync(kept, { recursive: true });
	const missing = list.files.filter((f) => !existsSync(join(kept, f.sha256)));
	if (missing.length) console.log(`Fetching the translator for typed sentences, once: ${Math.round(missing.reduce((n, f) => n + f.size, 0) / 1e6)} MB…`);
	for (const f of missing) {
		const res = await fetch(`${list.from}/${f.path}`);
		if (!res.ok) throw new Error(`${f.name}: ${res.status}`);
		const b = Buffer.from(await res.arrayBuffer());
		if (sha(b) !== f.sha256) throw new Error(`${f.name} is not the file that was checked`);
		// Under its whole name only once it is whole.
		writeFileSync(join(kept, `${f.sha256}.part`), b);
		renameSync(join(kept, `${f.sha256}.part`), join(kept, f.sha256));
		console.log(`  ${f.name}`);
	}

	// The engine is a classic script that fills a global: made a module that fills the object it is given.
	const glue = readFileSync(`${engine}.js`, 'utf8').replace('var global_object = this;', 'var global_object = globalThis;');
	if (!glue.includes('= globalThis;')) throw new Error('the engine is another version than the one tested');
	const files = new Map([
		['engine.js', Buffer.from(`export default function (Module) {\n${glue}\n}\n`)],
		['engine.bin', gzipSync(readFileSync(`${engine}.wasm`), { level: 9 })],
		...readdirSync(ours).filter((f) => f.endsWith('.bin')).map((f) => [f, readFileSync(join(ours, f))]),
		...list.files.map((f) => [f.name, readFileSync(join(kept, f.sha256))])
	]);
	const names = [...files.keys()].sort();
	const version = sha(names.map((n) => `${n} ${sha(files.get(n))}`).join('\n')).slice(0, 12);
	const manifest = JSON.stringify({ version, files: Object.fromEntries(names.map((n) => [n, files.get(n).length])) });
	const at = join(out, 'manifest.json');
	if (existsSync(at) && readFileSync(at, 'utf8') === manifest && names.every((n) => existsSync(join(out, version, n)))) return;
	rmSync(out, { recursive: true, force: true });
	mkdirSync(join(out, version), { recursive: true });
	for (const n of names) writeFileSync(join(out, version, n), files.get(n));
	writeFileSync(at, manifest);
	console.log('Typed sentences are ready.');
}

main().catch((e) => {
	console.warn(`\nTyped sentences won't work in this build: ${e.cause?.message ?? e.message}`);
	console.warn('The rest of the app does. Run `node scripts/typed-files.mjs` in the web folder to try again.\n');
});
