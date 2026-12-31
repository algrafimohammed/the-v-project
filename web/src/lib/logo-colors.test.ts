import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CIRCLE_ORDER, IN_FILE, LANGUAGE_COLORS, LOGO_SCRIPT, LOGO_STANDARD, TOO_ALIKE } from './logo-colors.ts';
import { LOCALES } from './i18n.ts';
import { WORDMARK, type Script } from './wordmarks.ts';

type RGB = number[];
const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');
/** The colours a rule of app.css sets. */
function rule(selector: string): Record<string, string> {
	const at = css.indexOf(`${selector} {`);
	expect(at, selector).toBeGreaterThanOrEqual(0);
	return Object.fromEntries([...css.slice(at, css.indexOf('}', at)).matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
}
const DARK = rule(':root');
const LIGHT = { ...DARK, ...rule(":root[data-theme='light']") };
const linear = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const luminance = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
function contrast(a: string, b: string) {
	const [hi, lo] = [luminance(linear(a)), luminance(linear(b))].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}
/** What red-, green- and blue-blind people see of a colour (Machado, Oliveira and Fernandes, 2009). */
const EYES: Record<string, number[][]> = {
	all: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
	red: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
	green: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
	blue: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]
};
const seen = (c: RGB, eyes: string) => EYES[eyes].map((r) => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2])));
/** Oklab, where the same distance looks equally different everywhere. */
function oklab([r, g, b]: RGB) {
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const apart = (a: string, b: string, eyes: string) => {
	const [p, q] = [a, b].map((c) => oklab(seen(linear(c), eyes)));
	return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

/** Two of one hue, such as two blues: up to 12 apart and 20 degrees of the colour circle. */
const sameHue = (a: string, b: string) => {
	const [p, q] = [a, b].map((c) => oklab(linear(c))).map((c) => (Math.atan2(c[2], c[1]) * 180) / Math.PI);
	const turn = Math.abs(p - q);
	return Math.min(turn, 360 - turn) < 20 && apart(a, b, 'all') < 12;
};

describe('the languages’ colours', () => {
	it('has one for every language of the app, and for those to come', () => {
		for (const l of LOCALES) expect(LANGUAGE_COLORS).toContain(l);
		for (const l of LANGUAGE_COLORS) for (const theme of [DARK, rule(":root[data-theme='light']")]) expect(theme[`l-${l}`], l).toMatch(/^#/);
	});
	it('can be read on both themes', () => {
		for (const l of LANGUAGE_COLORS) for (const theme of [DARK, LIGHT]) for (const ground of [theme.bg, theme.surface]) expect(contrast(theme[`l-${l}`], ground), l).toBeGreaterThan(4.5);
	});
	it('names every two that are too alike', () => {
		// How far apart is far enough: 9 for eyes that see every colour, 5 for the others.
		const alike = LANGUAGE_COLORS.flatMap((a, i) =>
			LANGUAGE_COLORS.slice(i + 1)
				.filter((b) => [DARK, LIGHT].some((c) => sameHue(c[`l-${a}`], c[`l-${b}`]) || Object.keys(EYES).some((e) => apart(c[`l-${a}`], c[`l-${b}`], e) < (e === 'all' ? 9 : 5))))
				.map((b) => `${a}-${b}`)
		);
		expect(TOO_ALIKE).toBe(alike.join(' '));
	});
});

describe('the logo’s colours', () => {
	it('are the same in its files as in the app', () => {
		for (const l of LOGO_STANDARD) expect([IN_FILE.dark[l], IN_FILE.light[l]]).toEqual([DARK[`l-${l}`], LIGHT[`l-${l}`]]);
		expect([IN_FILE.dark.text, IN_FILE.light.text]).toEqual([DARK.text, LIGHT.text]);
	});
	it('never repeat in a name, and the standard logo’s fifth is far from the four', () => {
		for (const [script, order] of Object.entries(CIRCLE_ORDER)) {
			expect(order).toHaveLength(WORDMARK.large[script as Script].circles.length);
			expect(new Set(order).size).toBe(order.length);
		}
		expect(new Set(LOGO_STANDARD).size).toBe(LOGO_STANDARD.length);
		const [fifth, ...four] = [...LOGO_STANDARD].reverse();
		for (const l of four) for (const pair of [`${l}-${fifth}`, `${fifth}-${l}`]) expect(TOO_ALIKE.split(' ')).not.toContain(pair);
	});
	it('change from visit to visit, every language gets its turn, and no two in a name are alike', () => {
		// The script as it stands in the page's head, run as if the page were opened again and again.
		const set: Record<string, string> = {};
		const window: { logoColors?: () => void } = {};
		const documentElement = { dataset: {} as Record<string, string>, style: { setProperty: (k: string, v: string) => (set[k] = v) } };
		documentElement.dataset.palette = 'redgreen';
		new Function('window', 'document', LOGO_SCRIPT)(window, { documentElement });
		expect(set).toEqual({});
		documentElement.dataset.palette = 'standard';
		window.logoColors?.();
		const names = new Set<string>();
		const turns = new Set<string>();
		for (let i = 0; i < 2000; i++) {
			expect(Object.keys(set)).toEqual(['--logo-0', '--logo-1', '--logo-2', '--logo-3', '--logo-4']);
			const five = Object.values(set).map((v) => v.replace(/^var\(--l-(\w+)\)$/, '$1'));
			expect(new Set(five).size).toBe(5);
			for (const a of five) for (const b of five) if (a !== b) expect(TOO_ALIKE).not.toContain(`${a}-${b}`);
			names.add(five.join());
			for (const l of five) turns.add(l);
			window.logoColors?.();
		}
		expect(names.size).toBeGreaterThan(500);
		expect([...turns].sort()).toEqual([...LANGUAGE_COLORS].sort());
	});
});
