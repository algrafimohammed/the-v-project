/**
 * TRIAL ONLY, on the branch where the new logos are compared: which of the numbered logos shows. LogoBar.svelte
 * switches them. Once one is picked, its drawing stays in wordmarks.ts, and this file and the bar go before anything
 * is merged. 1 to 8 were earlier tries and are gone; the numbers go on from them.
 */
export const TEXTS = {
	'9': 'Thin lines, circles in one color',
	'10': 'A circle for each language',
	'11': 'The app’s own circles',
	'12': 'Solid shapes'
} as const;
export type TextPick = keyof typeof TEXTS;
/** '0' is today's: the two circles beside the typed name. */
export type LogoPick = '0' | TextPick;
export const TEXT_PICKS: TextPick[] = ['9', '10', '11', '12'];

class LogoTrial {
	pick = $state<LogoPick>('10');
	/** The style of the drawn name, when that is what shows. */
	text = $derived(this.pick === '0' ? null : this.pick);

	load() {
		let kept: string | null = null;
		try {
			kept = localStorage.getItem('logo-trial');
		} catch {
			/* private mode */
		}
		const asked = new URLSearchParams(location.search).get('logo');
		for (const v of [kept, asked]) if (v && ['0', ...TEXT_PICKS].includes(v)) this.pick = v as LogoPick;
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
