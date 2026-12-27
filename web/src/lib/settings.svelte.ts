import { keepSetting, onServer, readSetting, watchSettings } from './settings-store';

/**
 * Advanced settings kept on this device, and which of them sit on the screen as quick settings.
 * Only options that change what the canvas shows can be put on the screen.
 */
export type QuickOption = 'ipaUnder' | 'hideOld' | 'compactEty' | 'showOriginal' | 'fullTrees' | 'bubbles' | 'hideOffensive' | 'allStepMeanings' | 'ownPathOnly' | 'edgePointers' | 'markHelp';
export const QUICK_OPTIONS: QuickOption[] = ['ipaUnder', 'hideOld', 'compactEty', 'showOriginal', 'fullTrees', 'bubbles', 'hideOffensive', 'allStepMeanings', 'ownPathOnly', 'edgePointers', 'markHelp'];
/** Each option's value on a device that hasn't changed it. */
const DEFAULTS: Record<QuickOption, boolean> = {
	ipaUnder: false,
	hideOld: false,
	compactEty: false,
	showOriginal: false,
	fullTrees: false,
	bubbles: true,
	hideOffensive: false,
	allStepMeanings: true,
	ownPathOnly: false,
	edgePointers: true,
	markHelp: true
};

/** Use tags that "Hide old and dead meanings" leaves out. */
export const OLD_KEYS = ['usage:old', 'usage:dead'];
/** Use tags that mark a meaning as rarely used. */
export const RARE_KEYS = ['usage:rare'];
/** Use tags that "Hide offensive words" leaves out. */
export const OFFENSIVE_KEYS = ['usage:offensive'];

const KEY = 'advanced-settings';

/** Accessibility options; they change no canvas, so they can't be put on the screen. */
export type AccessOption = 'readAloud' | 'voiceInput';
export const ACCESS_OPTIONS: AccessOption[] = ['readAloud', 'voiceInput'];

type Stored = Partial<Record<QuickOption | AccessOption, boolean>> & { quick?: QuickOption[]; v?: number };

function read(): Stored {
	try {
		return JSON.parse(readSetting(KEY) ?? '{}') as Stored;
	} catch {
		return {};
	}
}

class Settings {
	ipaUnder = $state(false);
	hideOld = $state(false);
	/** Etymologies as the top-to-bottom cards rather than circles laid out sideways. */
	compactEty = $state(false);
	/** Meanings in the dictionary's own wording, never machine translated. */
	showOriginal = $state(false);
	/** Etymology trees open with every step of every branch, not "…" for the steps to other words. */
	fullTrees = $state(false);
	/** A word's meanings grouped in bubbles under their headings. */
	bubbles = $state(true);
	/** Leaves out meanings tagged offensive. */
	hideOffensive = $state(false);
	/** Etymology steps list all their meanings, not the first two. */
	allStepMeanings = $state(true);
	/** Etymology trees show only the way to their own word, with no branches to other words. */
	ownPathOnly = $state(false);
	/** Pointers on the canvas edge to things out of view. */
	edgePointers = $state(true);
	/** Pointing at a machine-translated meaning says what its letter stands for. */
	markHelp = $state(true);
	/** A speaker button beside words and meanings reads them aloud. */
	readAloud = $state(false);
	/** A microphone button in word search boxes. */
	voiceInput = $state(false);
	/** Options on the screen, in the order they were added. */
	quick = $state<QuickOption[]>([]);
	/** The option just put on the screen, for the hint beside the quick settings. */
	justAdded = $state<QuickOption | null>(null);
	loaded = false;

	load() {
		if (this.loaded || onServer()) return;
		this.read();
		this.loaded = true;
		// Another tab changed one: the settings are the same in every tab.
		const other = (key: string | null) => (key === KEY || key === null) && this.read();
		if (typeof window !== 'undefined') window.addEventListener('storage', (e) => other(e.key));
		watchSettings(other);
	}

	private read() {
		const s = read();
		for (const o of QUICK_OPTIONS) this[o] = s[o] ?? DEFAULTS[o];
		// Kept before every meaning showed by default: the old default isn't a choice the person made.
		if ((s.v ?? 1) < 2) this.allStepMeanings = true;
		for (const o of ACCESS_OPTIONS) this[o] = s[o] ?? false;
		this.quick = (s.quick ?? []).filter((q) => QUICK_OPTIONS.includes(q));
	}

	/** Before a change: takes in what other tabs have set, or writing this tab's settings would undo it. */
	private fresh() {
		if (this.loaded) this.read();
		else this.load();
	}

	private write() {
		const out: Stored = { quick: this.quick, v: 2 };
		for (const o of QUICK_OPTIONS) out[o] = this[o];
		for (const o of ACCESS_OPTIONS) out[o] = this[o];
		keepSetting(KEY, JSON.stringify(out));
	}

	set(option: QuickOption | AccessOption, on: boolean) {
		this.fresh();
		this[option] = on;
		this.write();
	}

	toggle(option: QuickOption) {
		this.set(option, !this[option]);
	}

	/** Moves an option on the screen to another place in the row. */
	moveQuick(option: QuickOption, to: number) {
		this.fresh();
		const rest = this.quick.filter((q) => q !== option);
		const at = Math.max(0, Math.min(rest.length, to));
		if (rest.length === this.quick.length || this.quick.indexOf(option) === at) return;
		this.quick = [...rest.slice(0, at), option, ...rest.slice(at)];
		this.write();
	}

	/** Puts an option on the screen, or takes it off. */
	setQuick(option: QuickOption, on: boolean) {
		this.fresh();
		if (on === this.quick.includes(option)) return;
		this.quick = on ? [...this.quick, option] : this.quick.filter((q) => q !== option);
		this.justAdded = on ? option : this.justAdded === option ? null : this.justAdded;
		this.write();
	}
}

export const settings = new Settings();
