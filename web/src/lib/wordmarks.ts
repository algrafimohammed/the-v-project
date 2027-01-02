/**
 * The app's name as its logo, in outlines: solid shapes only (triangles, bars, half circles), and the round part of
 * every letter is a filled circle, like the circles the words stand in on the canvas. Drawn for it; no font is used.
 *
 * `up` and `down` are how far it goes above and below the line the letters stand on, 100 units to the font size.
 * `ink` is everything in the text's colour, the dots of the Arabic letters too. `circles`
 * ([x, y, radius], in reading order) get theirs from logo-colors.ts, the one place that says which circle has which colour.
 *
 * In ظ the circle goes into the upright and ends where it ends: beside it, the letter would read as غ.
 *
 * `small` is for the menu and anything as small: thinner bars and wider gaps, so that nothing closes up.
 */
export type Script = 'ar' | 'la';
export type Drawing = { w: number; up: number; down: number; ink: string; circles: [x: number, y: number, r: number][] };
export const WORDMARK: Record<'large' | 'small', Record<Script, Drawing>> = {
	large: {
		ar: {
			w: 338.8, up: 81, down: 27,
			ink: 'M0 -15H39V-74H54V-15H71.8V-74H86.8V-15H137.9V-39H152.9V-15H167.9V-32.5H182.9V-20.5C182.9 -17.5 185.3 -15 188.4 -15C191.4 -15 193.9 -17.5 193.9 -20.5V-32.5H208.9V-20.5C208.9 -17.5 211.3 -15 214.4 -15C217.4 -15 219.9 -17.5 219.9 -20.5V-32.5H234.9V-15H296.7V-74H311.7V0H54C54 14.9 41.9 27 27 27C12.1 27 0 14.9 0 0ZM323.8 -74H338.8V0H323.8ZM147.2 -59a9 9 0 1 0 18 0a9 9 0 1 0 -18 0ZM125.6 -59a9 9 0 1 0 18 0a9 9 0 1 0 -18 0ZM97.2 -72a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z',
			circles: [[265.8, -20, 20], [98.8, -27, 27]]
		},
		la: {
			w: 573.8, up: 74, down: 0,
			ink: 'M132.3 0V-74L170.1 -25.2L207.8 -74V0ZM0 0 36.3 -74 72.5 0ZM308.4 -37.5H290.6Q288.5 -37.5 288.5 -35.4Q288.5 -33.3 290.6 -33.3H291.8Q298.7 -33.3 303.6 -28.4Q308.4 -23.5 308.4 -16.6Q308.4 -9.7 303.6 -4.9Q298.7 0 291.8 0H273.9V-14.5H291.8Q293.9 -14.5 293.9 -16.6Q293.9 -18.7 291.8 -18.7H290.6Q283.7 -18.7 278.8 -23.6Q273.9 -28.5 273.9 -35.4Q273.9 -42.3 278.8 -47.1Q283.7 -52 290.6 -52H308.4ZM315.4 -52H320.4V-63.6H335.4V-52H342.4V-37H335.4V0H320.4V-37H315.4ZM78.5 -74H93.5V0H78.5ZM463.5 -74H478.5V0H463.5ZM558.8 -74H573.8V0H558.8ZM394.4 -52H409.4V0H394.4ZM532.6 -52H547.6V0H532.6ZM103.9 -32.8H121.9V-19.2H103.9Z',
			circles: [[241.9, -26, 26], [374.4, -26, 26], [443.5, -26, 26], [512.6, -26, 26]]
		}
	},
	small: {
		ar: {
			w: 351.5, up: 82.5, down: 26.5,
			ink: 'M0 -14H39V-74H53V-14H73.9V-74H87.9V-14H142.1V-38H156.1V-14H173.7V-31.5H187.7V-21C187.7 -17.1 190.8 -14 194.7 -14C198.5 -14 201.7 -17.1 201.7 -21V-31.5H215.7V-21C215.7 -17.1 218.8 -14 222.7 -14C226.5 -14 229.7 -17.1 229.7 -21V-31.5H243.7V-14H309.3V-74H323.3V0H53C53 14.6 41.1 26.5 26.5 26.5C11.9 26.5 0 14.6 0 0ZM337.5 -74H351.5V0H337.5ZM150.9 -59.5a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0ZM128.3 -59.5a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0ZM98.6 -73a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0Z',
			circles: [[276.5, -20, 20], [100.9, -27, 27]]
		},
		la: {
			w: 586.6, up: 74, down: 0,
			ink: 'M134.4 0V-74L172.2 -25.2L209.9 -74V0ZM0 0 36.3 -74 72.5 0ZM314.6 -38.9H296.9Q293.7 -38.9 293.7 -35.7Q293.7 -32.5 296.9 -32.5H298.3Q305.1 -32.5 309.8 -27.8Q314.6 -23 314.6 -16.3Q314.6 -9.5 309.8 -4.8Q305.1 0 298.3 0H280.6V-13.1H298.3Q301.5 -13.1 301.5 -16.3Q301.5 -19.5 298.3 -19.5H296.9Q290.1 -19.5 285.4 -24.2Q280.6 -29 280.6 -35.7Q280.6 -42.5 285.4 -47.2Q290.1 -52 296.9 -52H314.6ZM323.4 -52H328.9V-63.6H342.9V-52H350.4V-39H342.9V0H328.9V-39H323.4ZM78.8 -74H92.8V0H78.8ZM473.9 -74H487.9V0H473.9ZM572.6 -74H586.6V0H572.6ZM402.8 -52H416.8V0H402.8ZM544.9 -52H558.9V0H544.9ZM105.2 -32.3H122V-19.7H105.2Z',
			circles: [[246.6, -26, 26], [382.4, -26, 26], [453.5, -26, 26], [524.5, -26, 26]]
		}
	}
};
