/**
 * TRIAL ONLY, on the branch where the logo is made: which small icon goes with it. LogoBar.svelte switches them.
 * Once one is picked, this file and the bar go before anything is merged.
 */
import { ICON_PICKS, type IconPick } from './logo-icons.ts';
import { IDEA_PICKS, type IdeaPick } from './logo-ideas.ts';
import { SOLIDS, type SolidPick, type Tip } from './logo-solids.ts';

/** '0' is today's icon: the two overlapping circles. */
export type AnyIcon = '0' | IconPick | SolidPick | IdeaPick;
export const ALL_ICONS: AnyIcon[] = ['0', ...ICON_PICKS, ...SOLIDS, ...IDEA_PICKS];
const KEPT = 'logo-icon-trial';

class LogoTrial {
	icon = $state<AnyIcon>('T1');
	tip = $state<Tip>('auto');
	/** The Arabic name's ظ: its upright in front of the circle, or the whole circle, ending at the upright's edge. */
	upright = $state<'front' | 'edge'>('front');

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
/** The ones with depth (logo-solids.ts) are pictures; the icons of circles are shapes. */
export const isSolid = (icon: AnyIcon): icon is SolidPick => icon[0] === 'S' || icon[0] === 'V';
export const isIdea = (icon: AnyIcon): icon is IdeaPick => 'NKPHT'.includes(icon[0]);
export const logoTrial = new LogoTrial();
