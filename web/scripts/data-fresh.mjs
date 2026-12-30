// Before `npm run dev` and `npm run build`: rebuild the word data in static/data when the
// files it is made from (../data and the pipeline) are newer than it, so a pulled change
// to the data always shows. Never stops the app from starting: on failure it says what to run.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(web, '..');
const manifest = join(web, 'static', 'data', 'manifest.json');
// (The word files are written with the code that reads them.)
const sources = [join(root, 'data'), join(root, 'pipeline', 'wordpipe'), join(web, 'src', 'lib', 'db', 'store.js')];

// The names of the files the data was made from: a missing one shows only by its name.
const kept = join(root, 'build', 'word-data-sources.txt');

const files = [];
const folders = [];
function look(path) {
	if (!existsSync(path)) return;
	const st = statSync(path);
	if (!st.isDirectory()) return void files.push({ name: relative(root, path), t: st.mtimeMs });
	folders.push(st.mtimeMs);
	for (const name of readdirSync(path).sort()) if (name !== '__pycache__' && !name.startsWith('.')) look(join(path, name));
}
const names = () => files.map((f) => f.name).join('\n');
function keepNames() {
	try {
		mkdirSync(dirname(kept), { recursive: true });
		writeFileSync(kept, names());
	} catch {
		/* next time goes by the folders' dates */
	}
}

// `--force` (npm run data): rebuild whatever the dates say, and fail loudly if it can't.
const force = process.argv.includes('--force');
if (!sources.slice(0, 2).every(existsSync)) process.exit(force ? 1 : 0);
const built = existsSync(manifest) ? statSync(manifest).mtimeMs : 0;
sources.forEach(look);
/** The list, or null where there is none or it can't be read. */
function knownNames() {
	try {
		return readFileSync(kept, 'utf8');
	} catch {
		return null;
	}
}
const known = knownNames();
// Without the list, a folder's own date, which changes when a file in it is deleted (and for Python's own files too).
const source = Math.max(...files.map((f) => f.t), ...(known !== null ? [] : folders));
if (!force && built && built >= source && (known === null || known === names())) {
	if (known === null) keepNames();
	process.exit(0);
}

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
	const r = spawnSync(cmd, [...pre, '-m', 'wordpipe', 'build'], { cwd: join(root, 'pipeline'), encoding: 'utf8', stdio: force ? 'inherit' : 'pipe', env: { ...process.env, NODE: process.execPath } });
	if (r.error) continue;
	if (r.status === 0) {
		keepNames();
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
