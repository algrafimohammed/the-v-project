/**
 * TRIAL ONLY, on the branch where the logo is made: which colours its circles have and which small icon goes with
 * it. LogoBar.svelte switches them. Once both are picked, this file and the bar go before anything is merged.
 */
import { COLOR_PICKS, LOGO_COLORS, type ColorPick } from './logo-colors.ts';
import { ICON_PICKS, type IconPick } from './logo-icons.ts';

/** '0' is today's icon: the two overlapping circles. */
export type AnyIcon = '0' | IconPick;
export const ALL_ICONS: AnyIcon[] = ['0', ...ICON_PICKS];

function kept(name: string, allowed: string[]) {
	const asked = new URLSearchParams(location.search).get(name);
	if (asked && allowed.includes(asked)) return asked;
	try {
		const v = localStorage.getItem(`${name}-trial`);
		return v && allowed.includes(v) ? v : null;
	} catch {
		return null; /* private mode */
	}
}
function keep(name: string, v: string) {
	try {
		localStorage.setItem(`${name}-trial`, v);
	} catch {
		/* private mode */
	}
}

class LogoTrial {
	colorPick = $state<ColorPick>('two');
	icon = $state<AnyIcon>('A');
	colors = $derived(LOGO_COLORS[this.colorPick]);

	load() {
		this.colorPick = (kept('logo-colors', COLOR_PICKS) as ColorPick | null) ?? this.colorPick;
		this.icon = (kept('logo-icon', ALL_ICONS) as AnyIcon | null) ?? this.icon;
	}
	setColors(v: ColorPick) {
		this.colorPick = v;
		keep('logo-colors', v);
	}
	setIcon(v: AnyIcon) {
		this.icon = v;
		keep('logo-icon', v);
	}
}
export const logoTrial = new LogoTrial();
