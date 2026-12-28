// Turns src/lib/fast/rings.c into WebAssembly, kept as text in src/lib/fast/rings-wasm.ts so that it is there
// with the page. Run it after a change to rings.c: npm run rings. Needs clang and wasm-ld (LLVM 15 or newer).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (name) => fileURLToPath(new URL(`../src/lib/fast/${name}`, import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'rings-'));
try {
	const out = join(dir, 'rings.wasm');
	execFileSync(
		'clang',
		// (No fused multiply-add: the numbers have to come out as JavaScript's do.)
		['--target=wasm32', '-O2', '-ffp-contract=off', '-fno-builtin', '-fno-unroll-loops', '-fno-vectorize', '-fno-slp-vectorize', '-nostdlib', '-Wl,--no-entry', '-Wl,--strip-all', '-Wl,-z,stack-size=65536', '-o', out, at('rings.c')],
		{ stdio: 'inherit' }
	);
	const wasm = readFileSync(out);
	const from = createHash('sha256').update(readFileSync(at('rings.c'), 'utf8').replaceAll('\r\n', '\n')).digest('hex');
	writeFileSync(at('rings-wasm.ts'), `// Made by scripts/rings-wasm.mjs from rings.c; not to be edited.\nexport const FROM = '${from}';\nexport const WASM =\n\t'${wasm.toString('base64')}';\n`);
	console.log(`rings-wasm.ts: ${wasm.length} bytes`);
} finally {
	rmSync(dir, { recursive: true, force: true });
}
