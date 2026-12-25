/**
 * Search-key folding. Mirrors pipeline/wordpipe/normalize.py; both are tested
 * against shared/normalization_cases.json, so change them together.
 */

const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const MARKS = /[\p{Mn}\p{Lm}]/gu;
const FOLD: Record<string, string> = {
	'\u0649': '\u064a', // alef maqsura -> yeh
	'\u06cc': '\u064a', // Persian yeh -> Arabic yeh
	'\u06a9': '\u0643', // Persian keheh -> Arabic kaf
	'\u0629': '\u0647', // teh marbuta -> heh
	'\u0671': '\u0627' // alef wasla -> alef
};
const FOLD_RE = /[\u0649\u06cc\u06a9\u0629\u0671]/g;
const PUNCT = /[^\p{L}\p{N}\s]|_/gu;

export function searchKey(text: string): string {
	let s = text.replace(INVISIBLE, '').normalize('NFKD').replace(MARKS, '');
	s = s.replace(FOLD_RE, (c) => FOLD[c] ?? c);
	s = s.toLowerCase().replace(/ß/g, 'ss');
	return s.replace(PUNCT, ' ').replace(/\s+/g, ' ').trim();
}

/** Search key without spaces, so "بازی کردن", "بازی‌کردن" and "بازیکردن" all match. */
export function compactKey(text: string): string {
	return searchKey(text).replace(/ /g, '');
}
