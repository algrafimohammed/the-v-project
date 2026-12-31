/**
 * TRIAL ONLY, on the branch where the logo is made: which small icon goes with it. LogoBar.svelte switches them.
 * Once one is picked, this file and the bar go before anything is merged.
 */
import { ICON_PICKS, type IconPick } from './logo-icons.ts';

/** '0' is today's icon: the two overlapping circles. */
export type AnyIcon = '0' | IconPick;
export const ALL_ICONS: AnyIcon[] = ['0', ...ICON_PICKS];
const KEPT = 'logo-icon-trial';

class LogoTrial {
	icon = $state<AnyIcon>('B2');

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
export const logoTrial = new LogoTrial();
