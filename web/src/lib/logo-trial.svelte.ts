/**
 * TRIAL ONLY, on the branch where the logo is made: which small icon goes with it. LogoBar.svelte switches them.
 * Once one is picked, this file and the bar go before anything is merged.
 */
import { ICON_PICKS, type IconPick } from './logo-icons.ts';
import { PEAK_PICKS, type PeakPick } from './logo-peaks.ts';

/** '0' is today's icon: the two overlapping circles. */
export type AnyIcon = '0' | IconPick | PeakPick;
export const ALL_ICONS: AnyIcon[] = ['0', ...ICON_PICKS, ...PEAK_PICKS];
const KEPT = 'logo-icon-trial';

class LogoTrial {
	icon = $state<AnyIcon>('P3');

	load() {
		let kept: string | null = null;
		try {
			kept = localStorage.getItem(KEPT);
		} catch {
			/* private mode */
		}
		const asked = new URLSearchParams(location.search).get('logo-icon');
		for (const v of [kept, asked]) if (v && (ALL_ICONS as string[]).includes(v)) this.icon = v as AnyIcon;
	}
	set(v: AnyIcon) {
		this.icon = v;
		try {
			localStorage.setItem(KEPT, v);
		} catch {
			/* private mode */
		}
	}
}
/** The peaks (logo-peaks.ts) have their colours with them; the icons of circles take the app's. */
export const isPeak = (icon: AnyIcon): icon is PeakPick => icon[0] === 'P';
export const logoTrial = new LogoTrial();
