// Turns src/lib/fast/judge.c into WebAssembly, kept as text in src/lib/fast/judge-wasm.ts. Run it after a
// change to judge.c: npm run judge. Needs clang and wasm-ld (LLVM 15 or newer).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (name) => fileURLToPath(new URL(`../src/lib/fast/${name}`, import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'judge-'));
try {
	const out = join(dir, 'judge.wasm');
	execFileSync(
		'clang',
		['--target=wasm32', '-O3', '-msimd128', '-mbulk-memory', '-nostdlib', '-fvisibility=hidden', '-Wall', '-Wl,--no-entry', '-Wl,--export-dynamic', '-Wl,--export=__heap_base', '-Wl,--strip-all', '-Wl,-z,stack-size=65536', '-o', out, at('judge.c')],
		{ stdio: 'inherit' }
	);
	const wasm = readFileSync(out);
	const from = createHash('sha256').update(readFileSync(at('judge.c'), 'utf8').replaceAll('\r\n', '\n')).digest('hex');
	writeFileSync(at('judge-wasm.ts'), `// Made by scripts/judge-wasm.mjs from judge.c; not to be edited.\nexport const FROM = '${from}';\nexport const WASM =\n\t'${wasm.toString('base64')}';\n`);
	console.log(`judge-wasm.ts: ${wasm.length} bytes`);
} finally {
	rmSync(dir, { recursive: true, force: true });
}
