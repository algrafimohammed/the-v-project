// The logo's files, made from its drawings (src/lib/logo.ts, wordmarks.ts, logo-colors.ts): the browser tab's icon, the
// phone's and the picture of a shared link. Run `npm run icons` after changing a drawing; the files are kept in the
// repository, so a build doesn't need this. It draws them in the browser Playwright installs for the tests, or in the
// one CHROMIUM_PATH names.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { LOGO_MONO, logoParts, tabIcon } from '../src/lib/logo.ts';
import { CIRCLE_ORDER, IN_FILE, LOGO_STANDARD } from '../src/lib/logo-colors.ts';
import { WORDMARK } from '../src/lib/wordmarks.ts';

const at = (file) => fileURLToPath(new URL(`../static/${file}`, import.meta.url));
/** The app's light ground, as in app.css. */
const GROUND = '#fbfaf7';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/** SVG of this size to PNG; without a ground it is see-through. */
async function draw(width, height, inside) {
	const page = await browser.newPage({ viewport: { width, height } });
	await page.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="display:block">${inside}</svg>`);
	const png = await page.screenshot({ omitBackground: true });
	await page.close();
	return png;
}
/** The icon in the middle of a square, this part of it wide. */
const icon = (size, part, parts, ground) => {
	const scale = (size * part) / 100;
	const edge = (size * (1 - part)) / 2;
	return draw(size, size, `${ground ? `<rect width="${size}" height="${size}" fill="${ground}"/>` : ''}<g transform="translate(${edge} ${edge}) scale(${scale})">${parts}</g>`);
};
/** The name, its left end and the line it stands on here, 100 units of the drawing this many pixels high. */
function name(script, x, line, size) {
	const { ink, circles } = WORDMARK.large[script];
	const colors = IN_FILE.light;
	const dots = circles.map(([cx, cy, r], i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${colors[LOGO_STANDARD[CIRCLE_ORDER[script][i]]]}"/>`).join('');
	return `<g transform="translate(${x} ${line}) scale(${size / 100})"><path fill="${colors.text}" d="${ink}"/>${dots}</g>`;
}
/** An .ico file is a list of PNGs: for each its size, its length and where it starts. */
function ico(pictures) {
	const head = Buffer.alloc(6 + 16 * pictures.length);
	head.writeUInt16LE(1, 2);
	head.writeUInt16LE(pictures.length, 4);
	let start = head.length;
	pictures.forEach(({ size, png }, i) => {
		const o = 6 + 16 * i;
		head.writeUInt8(size, o);
		head.writeUInt8(size, o + 1);
		head.writeUInt16LE(1, o + 4);
		head.writeUInt16LE(32, o + 6);
		head.writeUInt32LE(png.length, o + 8);
		head.writeUInt32LE(start, o + 12);
		start += png.length;
	});
	return Buffer.concat([head, ...pictures.map((p) => p.png)]);
}

mkdirSync(at('icons'), { recursive: true });
writeFileSync(at('favicon.svg'), tabIcon());
// For browsers that don't take the SVG. It can't tell a light tab from a dark one: the dark ground's brighter colours show on both.
const pictures = [];
for (const size of [16, 32, 48]) pictures.push({ size, png: await icon(size, 1, logoParts('small', 'dark')) });
writeFileSync(at('favicon.ico'), ico(pictures));
writeFileSync(at('apple-touch-icon.png'), await icon(180, 0.72, logoParts('large', 'light'), GROUND));
for (const size of [192, 512]) writeFileSync(at(`icons/icon-${size}.png`), await icon(size, 0.94, logoParts('large', 'light')));
// Android cuts these to its own shape: the icon keeps to the circle in the middle that always shows.
writeFileSync(at('icons/icon-full-512.png'), await icon(512, 0.6, logoParts('large', 'light'), GROUND));
writeFileSync(at('icons/icon-mono-512.png'), await icon(512, 0.6, `<path d="${LOGO_MONO}"/>`));

// Shared links: the icon, and the name in both scripts, one under the other and equally wide.
const wide = 560;
const left = 548;
const sizes = { ar: (wide / WORDMARK.large.ar.w) * 100, la: (wide / WORDMARK.large.la.w) * 100 };
writeFileSync(
	at('icons/share.png'),
	await draw(
		1200,
		630,
		`<rect width="1200" height="630" fill="${GROUND}"/><g transform="translate(92 125) scale(3.8)">${logoParts('large', 'light')}</g>${name('ar', left, 308, sizes.ar)}${name('la', left, 462, sizes.la)}`
	)
);
await browser.close();
