/**
 * The app's small icon, for where the name (wordmarks.ts) doesn't fit: three full circles lie on each other, and with
 * the sun low at the top left, the shade of the red one falls across the other two. On a 100 by 100 grid.
 *
 * `large` is for the phone's icon, shared links and anything bigger than about 32 pixels. `small` is for the browser's
 * tab and the closed menu: there the green circle would be almost all shade and look black, so it stands a little
 * further out of it and both greens are brighter. After a change here, run `npm run icons`, which makes the files.
 */
export type LogoPaint = 'red' | 'gold' | 'green' | 'goldShade' | 'greenShade';
export type LogoSize = 'large' | 'small';
/** From the bottom circle up. */
export const LOGO: Record<LogoSize, [paint: LogoPaint, d: string][]> = {
	large: [
		['green', 'M47.03 56.93a24.74 24.74 0 1 0 49.48 0a24.74 24.74 0 1 0 -49.48 0Z'],
		['greenShade', 'M73.85 32.27A24.74 24.74 0 1 0 96.42 54.85Z'],
		['gold', 'M14.38 70.78a26.72 26.72 0 1 0 53.44 0a26.72 26.72 0 1 0 -53.44 0Z'],
		['goldShade', 'M17.91 57.5A26.72 26.72 0 1 1 54.37 93.97Z'],
		['red', 'M3.49 31.2a28.7 28.7 0 1 0 57.4 0a28.7 28.7 0 1 0 -57.4 0Z']
	],
	small: [
		['green', 'M48.53 47.06a24.48 24.48 0 1 0 48.97 0a24.48 24.48 0 1 0 -48.97 0Z'],
		['greenShade', 'M63.01 24.72A24.48 24.48 0 1 0 95.36 57.07Z'],
		['gold', 'M11.31 70.57a26.44 26.44 0 1 0 52.89 0a26.44 26.44 0 1 0 -52.89 0Z'],
		['goldShade', 'M16.11 55.38A26.44 26.44 0 1 1 52.94 92.21Z'],
		['red', 'M2.5 30.41a27.42 27.42 0 1 0 54.85 0a27.42 27.42 0 1 0 -54.85 0Z']
	]
};
/** On a light ground and on a dark one. */
export const LOGO_COLORS: Record<LogoSize, Record<'light' | 'dark', Record<LogoPaint, string>>> = {
	large: {
		light: { red: '#7a1530', gold: '#b08a35', green: '#17492f', goldShade: '#775818', greenShade: '#0b2618' },
		dark: { red: '#b53350', gold: '#cfa550', green: '#2b7852', goldShade: '#8d6d2a', greenShade: '#143f29' }
	},
	small: {
		light: { red: '#7a1530', gold: '#b08a35', green: '#1f6a45', goldShade: '#6b4c10', greenShade: '#0d3220' },
		dark: { red: '#b53350', gold: '#cfa550', green: '#3aa070', goldShade: '#82611f', greenShade: '#1b5638' }
	}
};
/** In one colour: the shade is drawn in stripes. */
export const LOGO_MONO =
	'M60.8 29.1L60.5 26.3L59.8 23.5L59 20.9L57.8 18.3L56.4 15.8L54.8 13.5L53 11.4L50.9 9.5L48.7 7.7L46.3 6.2L43.8 5L41.2 3.9L38.5 3.2L35.7 2.7L32.9 2.5L30.1 2.6L27.3 2.9L24.5 3.5L21.9 4.4L19.3 5.6L16.8 7L14.5 8.6L12.4 10.4L10.5 12.5L8.7 14.7L7.2 17.1L6 19.6L4.9 22.2L4.2 24.9L3.7 27.7L3.5 30.5L3.6 33.3L3.9 36.1L4.5 38.9L5.4 41.5L6.6 44.1L7.9 46.6L9.6 48.9L11.4 51L13.4 52.9L15.7 54.7L18 56.2L20.6 57.4L23.2 58.4L25.9 59.2L28.7 59.7L31.5 59.9L34.3 59.8L37.1 59.5L39.8 58.9L42.5 58L45.1 56.8L47.5 55.4L49.8 53.8L52 52L53.9 49.9L55.7 47.7L57.2 45.3L58.4 42.8L59.4 40.2L60.2 37.5L60.7 34.7L60.9 31.9ZM66.7 63L66 61.2L65.5 60L64.3 57.5L57 50.2L55.9 51.6L54.7 53L67.3 65.6ZM49.6 57.2L48.2 58.1L67.1 77L67.5 74.7L67.8 72.6L51.2 56ZM42.7 60.7L40 61.5L63.6 85.1L64.7 83.4L65.4 81.8L43.8 60.2ZM32.2 62.5L29.3 62.4L58.2 91.3L59.5 90.1L60.4 89.2L60.8 88.8L34.4 62.4ZM54.4 94L20.7 60.3L18.8 59.5L17.3 58.7L16.4 60.6L15.7 62.4L15.2 64.3L14.7 66.9L14.4 69.5L14.4 71.4L14.5 73.4L14.8 75.3L15.3 77.9L15.9 79.8L16.7 81.6L17.5 83.4L18.9 85.6L20 87.2L21.3 88.7L22.7 90.1L24.1 91.4L25.7 92.6L27.9 94L29.7 94.9L31.5 95.7L34 96.5L35.9 97L37.8 97.3L39.8 97.5L41.7 97.5L44.4 97.3L46.3 97L48.2 96.5L50.7 95.7L52.5 94.9ZM96 52.1L95.4 49.7L94.9 48L93.9 45.8L92.7 43.7L91.6 42.2L90.1 40.3L88.4 38.6L86.5 37.1L85 36L82.9 34.8L80.7 33.8L78.4 33.1L76 32.6L73.6 32.3L71.2 32.2L68.9 32.4L96.3 59.8L96.5 57.5L96.5 55.7L96.3 53.9ZM63.3 35L62.8 37.9L93.6 68.7L94.4 67L95.1 65.1L63.6 33.6L63.4 33.7ZM60.5 44.6L59.6 46.3L88.5 75.2L89.7 74L90.9 72.6L61.2 42.8ZM69.7 64.3L70.1 66.4L70.3 68.6L81.4 79.7L82.9 79L84.8 78L69.2 62.4ZM69.9 76.5L69.2 79.1L71.8 81.7L74.2 81.5L76.4 81.2L70.1 74.9Z';

/** Its parts as SVG, for a file. */
export const logoParts = (size: LogoSize, ground: 'light' | 'dark') =>
	LOGO[size].map(([paint, d]) => `<path fill="${LOGO_COLORS[size][ground][paint]}" d="${d}"/>`).join('');

/** static/favicon.svg: the browser's tab, light or dark. */
export function tabIcon(): string {
	const rules = (ground: 'light' | 'dark') => LOGO.small.map(([paint], i) => `path:nth-of-type(${i + 1}){fill:${LOGO_COLORS.small[ground][paint]}}`).join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style>${rules('light')}@media (prefers-color-scheme:dark){${rules('dark')}}</style>${LOGO.small.map(([, d]) => `<path d="${d}"/>`).join('')}</svg>\n`;
}
