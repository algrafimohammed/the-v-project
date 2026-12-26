import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** A piece of a cell: plain text, code, or a link. */
export type Part = { t: string; href?: string; code?: boolean };
export type Row = Part[][];
export interface Credits {
	data: Row[];
	planned: Row[];
	fonts: Part[][];
	software: Part[];
}
/** A license text the app must carry, with the notice of each thing under it. */
export interface LicenseText {
	license: string;
	covers: { name: string; notice: string; packages?: string[] }[];
	text: string;
}

/** Splits markdown text into plain text, `code` and [links](https://…). Only https links are kept as links. */
export function parts(text: string): Part[] {
	const out: Part[] = [];
	const re = /\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`/g;
	let at = 0;
	for (let m = re.exec(text); m; m = re.exec(text)) {
		if (m.index > at) out.push({ t: text.slice(at, m.index) });
		if (m[3] !== undefined) out.push({ t: m[3], code: true });
		else out.push(/^https?:\/\//.test(m[2]) ? { t: m[1], href: m[2] } : { t: m[1] });
		at = re.lastIndex;
	}
	if (at < text.length) out.push({ t: text.slice(at) });
	return out;
}

/** The columns of the sources table the page shows: source, use, license. The fourth says where the files are, for whoever works on the data. */
const SHOWN = 3;

/** The tables and lists of CREDITS.md, so the app's credits page always lists the sources that file lists. */
export function parseCredits(md: string): Credits {
	const lines = md.split('\n');
	const tables: Row[][] = [];
	let cur: Row[] | null = null;
	const fonts: Part[][] = [];
	const software: string[] = [];
	let section = '';
	for (const line of lines) {
		if (line.startsWith('## ')) {
			section = line.slice(3).trim().toLowerCase();
			cur = null;
			continue;
		}
		if (line.startsWith('|')) {
			const cells = line.slice(1, line.trimEnd().endsWith('|') ? line.trimEnd().length - 1 : undefined).split(' | ').map((c) => c.trim());
			if (cells.every((c) => /^-+$/.test(c))) continue;
			if (!cur) {
				cur = [];
				tables.push(cur);
				continue; // the header row
			}
			cur.push(cells.slice(0, SHOWN).map(parts));
		} else {
			cur = null;
			if (section === 'fonts' && line.startsWith('- ')) fonts.push(parts(line.slice(2)));
			if (section === 'software' && line.trim()) software.push(line.trim());
		}
	}
	return { data: tables[0] ?? [], planned: tables[1] ?? [], fonts, software: parts(software.join(' ')) };
}

let cached: Credits | null = null;
export function credits(): Credits {
	return (cached ??= parseCredits(readFileSync(resolve('..', 'CREDITS.md'), 'utf8')));
}

/** The license texts of what the app bundles (web/licenses/), for the credits page. */
export function licenseTexts(dir = resolve('licenses')): LicenseText[] {
	const index: (Omit<LicenseText, 'text'> & { file: string })[] = JSON.parse(readFileSync(resolve(dir, 'index.json'), 'utf8'));
	return index.map(({ file, ...rest }) => ({ ...rest, text: readFileSync(resolve(dir, file), 'utf8').trimEnd() }));
}
