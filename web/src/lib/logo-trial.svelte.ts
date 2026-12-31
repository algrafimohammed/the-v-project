/**
 * TRIAL ONLY, on the branch where the new logos are compared: which of the numbered logos shows. LogoBar.svelte
 * switches them. Once one is picked, it moves into Logo.svelte and static/favicon.svg, and this file, the bar and
 * static/logos go before anything is merged.
 *
 * Every shape here is drawn by hand from arcs and lines on a 32 by 32 grid; no font's letters are used.
 * Colours: the app's two word colours, so a logo follows the theme and the colours chosen in the settings.
 */
const line = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
const C1 = 'var(--logo-1)';
const C2 = 'var(--logo-2)';

export const LOGOS = {
	'0': {
		name: 'Today’s logo',
		art: `<circle cx="12" cy="16" r="9" fill="${C1}" opacity=".85"/><circle cx="20" cy="16" r="9" fill="${C2}" opacity=".85"/>`
	},
	'1': {
		name: 'Resting in the shade, the letter ظ',
		art:
			`<path fill="${C1}" d="M6 12.5C6 6 11 2 18.3 2 24.6 2 29.2 5 30.7 10A2 2 0 0 1 27.2 11.8C25 8.7 22 7 18.3 7 13 7 10 9 10 13V28H4a2 2 0 0 1 0-4h2z"/>` +
			`<circle cx="19" cy="13" r="3.5" fill="${C2}"/><path fill="${C2}" d="M13 28c0-6 3.5-9.7 8-9.7a4.85 4.85 0 0 1 0 9.7z"/>`
	},
	'2': {
		name: 'Two domes, one doorway',
		art: `<path fill="${C1}" d="M1 28V15A9 9 0 0 1 16 8.29A9 9 0 0 0 13 15V28z"/><path fill="${C2}" d="M31 28V15A9 9 0 0 0 16 8.29A9 9 0 0 1 19 15V28z"/>`
	},
	'3': {
		name: 'One root under one shade',
		art:
			`<path fill="${C1}" d="M1.2 14.5C1.2 7 7.5 2 16 2S30.8 7 30.8 14.5A2.1 2.1 0 0 1 27 15.7C24.7 12 20.7 10.5 16 10.5S7.3 12 5 15.7A2.1 2.1 0 0 1 1.2 14.5z"/>` +
			`<path ${line} stroke="${C2}" stroke-width="3.7" d="M16 28.2V15.5M16 27C16 21.5 9 22.5 8.8 17.5M16 27c0-5.5 7-4.5 7.2-9.5"/>`
	},
	'4': {
		name: 'The word ظل, shade',
		art:
			`<g ${line} stroke="${C1}" stroke-width="4"><path d="M20 4V26M20 15.5H25a3 3 0 0 1 3 3v4.5a3 3 0 0 1-3 3H16a3.5 3.5 0 0 1-3.5-3.5V4"/><path d="M12.5 21.5a4.25 4.5 0 0 1-8.5 0V19.5"/></g>` +
			`<circle cx="27" cy="7.5" r="3" fill="${C2}"/>`
	}
} as const;
/** The name itself as the logo, in four styles (wordmarks.ts). They go on from the symbols' numbers. */
export const TEXTS = {
	'5': 'The roof',
	'6': 'Sun and shade',
	'7': 'The pen’s dot',
	'8': 'The grid'
} as const;
export type SymbolPick = keyof typeof LOGOS;
export type TextPick = keyof typeof TEXTS;
export type LogoPick = SymbolPick | TextPick;
export const SYMBOLS = Object.keys(LOGOS) as SymbolPick[];
export const TEXT_PICKS = Object.keys(TEXTS) as TextPick[];
const PICKS: LogoPick[] = [...SYMBOLS, ...TEXT_PICKS];

class LogoTrial {
	pick = $state<LogoPick>('5');
	/** The style of the drawn name, when that is what shows. */
	text = $derived(this.pick in TEXTS ? (this.pick as TextPick) : null);
	/** The symbol: today's where the name doesn't fit (the closed menu, the browser's tab), until a small one is chosen. */
	symbol = $derived(this.pick in LOGOS ? (this.pick as SymbolPick) : '0');

	load() {
		let kept: string | null = null;
		try {
			kept = localStorage.getItem('logo-trial');
		} catch {
			/* private mode */
		}
		const asked = new URLSearchParams(location.search).get('logo');
		for (const v of [kept, asked]) if (v && (PICKS as string[]).includes(v)) this.pick = v as LogoPick;
	}
	set(v: LogoPick) {
		this.pick = v;
		try {
			localStorage.setItem('logo-trial', v);
		} catch {
			/* private mode */
		}
	}
}
export const logoTrial = new LogoTrial();
