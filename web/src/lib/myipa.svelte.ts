import { keepSetting, onServer, readSetting, stillReading, watchSettings } from './settings-store';

/** Pronunciations the person wrote for words the dictionaries give none for: kept on this device, by the word's id. */
const KEY = 'my-ipa';
const LONGEST = 80;

class MyIpa {
	private all = $state.raw<Record<string, string>>({});
	private loaded = false;
	/** Written while the ones from before were still being read from the browser's bigger store; empty for one taken away. */
	private early: Record<string, string> = {};

	load() {
		if (this.loaded || onServer()) return;
		this.loaded = true;
		this.read();
		const other = (key: string | null) => (key === KEY || key === null) && this.read();
		window.addEventListener('storage', (e) => other(e.key));
		watchSettings(other);
	}
	private read() {
		try {
			const got: unknown = JSON.parse(readSetting(KEY) ?? '{}');
			this.all = this.with(Object.entries(got && typeof got === 'object' ? got : {}));
		} catch {
			this.all = this.with([]);
		}
	}
	private with(kept: [string, unknown][]): Record<string, string> {
		const all = [...kept.filter(([id]) => !Object.hasOwn(this.early, id)), ...Object.entries(this.early)];
		return Object.fromEntries(all.filter((x): x is [string, string] => typeof x[1] === 'string' && !!x[1]));
	}
	get(id: string): string | undefined {
		return Object.hasOwn(this.all, id) ? this.all[id] : undefined;
	}
	/** Keeps what was typed, between the slashes the dictionaries write; nothing typed takes it away. */
	set(id: string, text: string) {
		this.load();
		this.early = { ...this.early, [id]: tidyIpa(text) };
		// It shows at once, and is kept beside all the others: those that wait in the bigger store too.
		this.read();
		const wait = stillReading();
		if (wait) void wait.then(() => this.keep());
		else this.keep();
	}
	private keep() {
		if (!Object.keys(this.early).length) return;
		// What another tab added first, or this would undo it.
		this.read();
		this.early = {};
		keepSetting(KEY, Object.keys(this.all).length ? JSON.stringify(this.all) : null);
	}
}
export function tidyIpa(text: string): string {
	const t = text.replace(/\s+/g, ' ').trim();
	const bare = t.replace(/^[/[]+|[/\]]+$/g, '').trim().slice(0, LONGEST);
	return !bare ? '' : /^\[.*\]$/.test(t) ? `[${bare}]` : `/${bare}/`;
}
export const myIpa = new MyIpa();
