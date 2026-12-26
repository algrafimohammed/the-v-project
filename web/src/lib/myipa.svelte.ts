import { keepSetting, onServer, readSetting, watchSettings } from './settings-store';

/** Pronunciations the person wrote for words the dictionaries give none for: kept on this device, by the word's id. */
const KEY = 'my-ipa';
const LONGEST = 80;

class MyIpa {
	private all = $state.raw<Record<string, string>>({});
	private loaded = false;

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
			this.all = Object.fromEntries(Object.entries(got && typeof got === 'object' ? got : {}).filter((x): x is [string, string] => typeof x[1] === 'string'));
		} catch {
			this.all = {};
		}
	}
	get(id: string): string | undefined {
		return Object.hasOwn(this.all, id) ? this.all[id] : undefined;
	}
	/** Keeps what was typed, between the slashes the dictionaries write; nothing typed takes it away. */
	set(id: string, text: string) {
		this.load();
		// What another tab added first, or this would undo it.
		this.read();
		const { [id]: _, ...rest } = this.all;
		const t = tidyIpa(text);
		this.all = t ? { ...rest, [id]: t } : rest;
		keepSetting(KEY, Object.keys(this.all).length ? JSON.stringify(this.all) : null);
	}
}
export function tidyIpa(text: string): string {
	const t = text.replace(/\s+/g, ' ').trim();
	const bare = t.replace(/^[/[]+|[/\]]+$/g, '').trim().slice(0, LONGEST);
	return !bare ? '' : /^\[.*\]$/.test(t) ? `[${bare}]` : `/${bare}/`;
}
export const myIpa = new MyIpa();
