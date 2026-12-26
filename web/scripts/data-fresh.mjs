// Before `npm run dev` and `npm run build`: rebuild the word data in static/data when the
// files it is made from (../data and the pipeline) are newer than it, so a pulled change
// to the data always shows. Never stops the app from starting: on failure it says what to run.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(web, '..');
const manifest = join(web, 'static', 'data', 'manifest.json');
const sources = [join(root, 'data'), join(root, 'pipeline', 'wordpipe')];

function newest(path) {
	if (!existsSync(path)) return 0;
	const st = statSync(path);
	if (!st.isDirectory()) return st.mtimeMs;
	// A folder's own date changes when a file in it is added or deleted.
	let t = st.mtimeMs;
	for (const name of readdirSync(path)) {
		if (name === '__pycache__' || name.startsWith('.')) continue;
		t = Math.max(t, newest(join(path, name)));
	}
	return t;
}

// `--force` (npm run data): rebuild whatever the dates say, and fail loudly if it can't.
const force = process.argv.includes('--force');
if (!sources.every(existsSync)) process.exit(force ? 1 : 0);
const built = existsSync(manifest) ? statSync(manifest).mtimeMs : 0;
const source = Math.max(...sources.map(newest));
if (!force && built && built >= source) process.exit(0);

console.log(force ? 'Building the word data…' : built ? 'Word data is older than its sources: rebuilding it…' : 'No word data yet: building it…');
const tries = [
	['python3', []],
	['python', []],
	['py', ['-3']]
];
let last = '';
for (const [cmd, pre] of tries) {
	// Python's own version check first: on Windows "python3" can be a shortcut to the Store that
	// runs but isn't Python, and then the next name is tried.
	const v = spawnSync(cmd, [...pre, '--version'], { encoding: 'utf8' });
	if (v.error || v.status !== 0 || !/Python 3/.test(`${v.stdout}${v.stderr}`)) continue;
	const r = spawnSync(cmd, [...pre, '-m', 'wordpipe', 'build'], { cwd: join(root, 'pipeline'), encoding: 'utf8', stdio: force ? 'inherit' : 'pipe' });
	if (r.error) continue;
	if (r.status === 0) {
		console.log('Word data rebuilt.');
		process.exit(0);
	}
	last = (r.stderr || r.stdout || '').trim().split('\n').slice(-6).join('\n');
	break;
}
console.warn('\nCould not rebuild the word data, so the app may show old words.');
if (last) console.warn(last);
console.warn('Run `npm run data` in the web folder once Python and the pipeline are set up (see README).\n');
if (force) process.exit(1);
