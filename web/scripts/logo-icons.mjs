/**
 * TRIAL ONLY: writes static/logos/<number>.svg, the browser-tab icon of each logo being compared
 * (src/lib/logo-trial.svelte.ts). The icon takes lighter colours where the browser itself is dark.
 */
import { readFileSync, writeFileSync } from 'node:fs';
const text = readFileSync(new URL('../src/lib/logo-trial.svelte.ts', import.meta.url), 'utf8');
const body = text.slice(text.indexOf('const line'), text.indexOf('export type LogoPick')).replace('export const', 'const').replace('as const', '');
const LOGOS = new Function(`${body}; return LOGOS;`)();
for (const [n, { art }] of Object.entries(LOGOS)) {
	if (n === '0') continue;
	const style = ':root{--logo-1:#1f63c4;--logo-2:#d9731a}@media (prefers-color-scheme:dark){:root{--logo-1:#79aefc;--logo-2:#f2a865}}';
	writeFileSync(new URL(`../static/logos/${n}.svg`, import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>${style}</style>${art}</svg>\n`);
}
