/**
 * TRIAL ONLY until one is picked: the small icon, where the name doesn't fit (the browser's tab, the closed menu, the
 * phone's screen, shared links). The same solid shapes as the name (wordmarks.ts), on a 32 by 32 grid.
 *
 * A part is in the text's colour ('ink'), or in one of the two circle colours of logo-colors.ts: 'disc' for the main
 * circle, 'dot' for what stands out beside it, 'shared' for a part two shapes share. So an icon follows any colours.
 */
import { IN_FILE, type LogoColor, type LogoColors } from './logo-colors.ts';

export type IconPart = [paint: 'ink' | 'disc' | 'dot' | 'shared', d: string];
export type IconPick = 'A' | 'B' | 'C' | 'D';
export const ICONS: Record<IconPick, { name: string; parts: IconPart[] }> = {
	A: {
		name: 'Two shapes, one shared part',
		parts: [
			['ink', 'M13 1 16.85 10.19C12.56 11.78 9.5 15.91 9.5 20.75C9.5 26.96 14.54 32 20.75 32C22.47 32 24.09 31.62 25.55 30.93L26 32H0Z'],
			['disc', 'M16.85 10.19C18.07 9.74 19.38 9.5 20.75 9.5C26.96 9.5 32 14.54 32 20.75C32 25.25 29.36 29.13 25.55 30.93L16.85 10.19Z'],
			['shared', 'M9.5 20.75C9.5 15.91 12.56 11.78 16.85 10.19L25.55 30.93C24.09 31.62 22.47 32 20.75 32C14.54 32 9.5 26.96 9.5 20.75Z']
		]
	},
	B: {
		name: 'A circle in the shade',
		parts: [
			['ink', 'M0 16A16 15 0 0 1 32 16Z'],
			['disc', 'M9 24.75a7 7 0 1 1 14 0a7 7 0 1 1 -14 0z']
		]
	},
	C: {
		name: 'The Arabic letter ظ',
		parts: [
			['ink', 'M2 0h8v32H2z'],
			['disc', 'M8 20.5a11.5 11.5 0 1 1 23 0a11.5 11.5 0 1 1 -23 0z'],
			['dot', 'M17 4a4 4 0 1 1 8 0a4 4 0 1 1 -8 0z']
		]
	},
	D: {
		name: 'The Latin letter M',
		parts: [
			['ink', 'M0 32V4L16 23 32 4V32z'],
			['disc', 'M8.5 8a7.5 7.5 0 1 1 15 0a7.5 7.5 0 1 1 -15 0z']
		]
	}
};
export const ICON_PICKS = Object.keys(ICONS) as IconPick[];

/** What a part is painted with. A shared part takes the second colour, or half of the first where there is only one. */
export function paintOf(paint: IconPart[0], colors: LogoColors): { color: LogoColor; opacity: number } {
	if (paint === 'ink') return { color: 'text', opacity: 1 };
	if (paint === 'shared' && colors.dot === colors.disc) return { color: colors.disc, opacity: 0.5 };
	return { color: paint === 'disc' ? colors.disc : colors.dot, opacity: 1 };
}

/** The icon as a file of its own, for the browser's tab: it turns light on a dark tab by itself. */
export function iconFile(pick: IconPick, colors: LogoColors): string {
	const parts = ICONS[pick].parts.map(([paint, d]) => ({ ...paintOf(paint, colors), d }));
	const used = [...new Set(parts.map((p) => p.color))];
	const rules = (theme: 'light' | 'dark') => used.map((c) => `.${c}{fill:${IN_FILE[theme][c]}}`).join('');
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>${rules('light')}@media (prefers-color-scheme:dark){${rules('dark')}}</style>` +
		parts.map(({ color, opacity, d }) => `<path class="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''} d="${d}"/>`).join('') +
		'</svg>'
	);
}
