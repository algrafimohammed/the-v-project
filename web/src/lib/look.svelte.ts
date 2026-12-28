import { fonts } from './fonts.svelte';
import { keepSetting, onServer, readSetting, watchSettings } from './settings-store';

/**
 * How the app looks, kept on this device: how much the buttons say, the zoom buttons, the shade of
 * the dark and light themes, colours for colour blindness and the fonts. Each choice is set on
 * <html> as a data attribute, so the stylesheet does the rest; app.html sets them before the
 * first paint, so the page never flashes.
 */
export const LOOK_CHOICES = {
	/** The buttons at the top right: every name shown, some (the usual), or icons only. */
	buttonWords: ['full', 'some', 'none'],
	/** The zoom buttons at the bottom right: with the zoom level and names, small, or hidden. */
	navLevel: ['full', 'some', 'none'],
	/** The options put on the canvas: their names shown, only the names of those switched on, or icons only (the usual). */
	quickWords: ['full', 'some', 'none'],
	/** Where the options put on the canvas sit: beside the zoom buttons (the usual) or bottom center. */
	quickPlace: ['corner', 'center'],
	/** The mark of a machine translation: beside each meaning, one outside the word (the usual), or none. */
	aiMarks: ['full', 'some', 'none'],
	/** The dark theme's background: gray, dark (the usual) or black. */
	darkShade: ['gray', 'dark', 'black'],
	/** The light theme's background: soft gray, off-white (the usual) or pure white. */
	lightShade: ['soft', 'white', 'bright'],
	/** Colours that stay apart for red-green or blue-yellow colour blindness. */
	palette: ['standard', 'redgreen', 'blueyellow'],
	/** The fonts: the usual, sans, classic, easy to read, or one the person added (fonts.svelte.ts). */
	font: ['standard', 'sans', 'classic', 'readable', 'own']
} as const;

export type LookKey = keyof typeof LOOK_CHOICES;
export type LookValue<K extends LookKey> = (typeof LOOK_CHOICES)[K][number];
export const LOOK_KEYS = Object.keys(LOOK_CHOICES) as LookKey[];

const DEFAULTS: { [K in LookKey]: LookValue<K> } = {
	buttonWords: 'some',
	navLevel: 'some',
	quickWords: 'none',
	quickPlace: 'corner',
	aiMarks: 'some',
	darkShade: 'dark',
	lightShade: 'white',
	palette: 'standard',
	font: 'standard'
};

/** The key it is kept under (settings-store.ts); app.html reads the same one from localStorage. */
export const LOOK_STORE = 'look';

class Look {
	buttonWords = $state<LookValue<'buttonWords'>>(DEFAULTS.buttonWords);
	navLevel = $state<LookValue<'navLevel'>>(DEFAULTS.navLevel);
	quickWords = $state<LookValue<'quickWords'>>(DEFAULTS.quickWords);
	quickPlace = $state<LookValue<'quickPlace'>>(DEFAULTS.quickPlace);
	aiMarks = $state<LookValue<'aiMarks'>>(DEFAULTS.aiMarks);
	darkShade = $state<LookValue<'darkShade'>>(DEFAULTS.darkShade);
	lightShade = $state<LookValue<'lightShade'>>(DEFAULTS.lightShade);
	palette = $state<LookValue<'palette'>>(DEFAULTS.palette);
	font = $state<LookValue<'font'>>(DEFAULTS.font);
	/** The theme in use. Dark is the usual one; app.html applies the choice before the first paint. */
	dark = $state(true);
	loaded = false;

	private showDark(dark: boolean) {
		this.dark = dark;
		if (dark) delete document.documentElement.dataset.theme;
		else document.documentElement.dataset.theme = 'light';
	}

	setDark(dark: boolean) {
		this.showDark(dark);
		keepSetting('theme', dark ? 'dark' : 'light');
	}

	load() {
		if (this.loaded || onServer()) return;
		this.read();
		this.dark = document.documentElement.dataset.theme !== 'light';
		this.loaded = true;
		this.show();
		// The look is the same in every tab: another one changed it.
		const other = (key: string | null) => {
			if (key === 'theme' || key === null) this.showDark(readSetting('theme') !== 'light');
			if (key !== LOOK_STORE && key !== null) return;
			this.read();
			this.show();
		};
		window.addEventListener('storage', (e) => other(e.key));
		watchSettings(other);
	}

	private read() {
		let s: Partial<Record<LookKey, string>> = {};
		try {
			s = JSON.parse(readSetting(LOOK_STORE) ?? '{}');
		} catch {
			/* nothing kept */
		}
		for (const k of LOOK_KEYS) {
			const v = s[k];
			(this as Record<LookKey, string>)[k] = v && (LOOK_CHOICES[k] as readonly string[]).includes(v) ? v : DEFAULTS[k];
		}
	}

	private show() {
		this.apply();
		if (this.font === 'own') fonts.load();
	}

	set<K extends LookKey>(key: K, value: LookValue<K>) {
		// What other tabs have set first, or writing this tab's choices would undo it.
		this.read();
		(this as Record<LookKey, string>)[key] = value;
		const out: Partial<Record<LookKey, string>> = {};
		for (const k of LOOK_KEYS) if (this[k] !== DEFAULTS[k]) out[k] = this[k];
		keepSetting(LOOK_STORE, JSON.stringify(out));
		this.apply();
	}

	/** Sets each choice on <html>; the usual one leaves no attribute. */
	apply() {
		if (typeof document === 'undefined') return;
		const root = document.documentElement;
		for (const k of LOOK_KEYS) {
			if (this[k] === DEFAULTS[k]) delete root.dataset[k];
			else root.dataset[k] = this[k];
		}
	}
}

export const look = new Look();
