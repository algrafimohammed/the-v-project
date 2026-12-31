/**
 * Small pictures drawn from the app's own shapes and colours: what each setting does (it changes with the
 * setting), and what each step on the help page looks like. They are strings of SVG with nothing from
 * outside in them, so components can put them in with {@html}. They are decoration: the words beside
 * them say the same.
 */
import type { Locale } from './i18n';

const svg = (w: number, h: number, body: string) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${body}</svg>`;
const [C, O, V, G, M, T] = ['var(--a)', 'var(--b)', 'var(--both)', 'var(--l-it)', 'var(--muted)', 'var(--text)'];
const bar = (x: number, y: number, w: number, c = M, o = 0.75) => `<rect x="${x - w / 2}" y="${y - 2}" width="${w}" height="4" rx="2" fill="${c}" opacity="${o}"/>`;
const cir = (x: number, y: number, r: number, c: string, f = 0.13, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity="${f}" stroke="${c}" stroke-width="1.800" ${more}/>`;
const tx = (x: number, y: number, t: string | number, s = 13, c = T, w = 600, more = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${c}" font-weight="${w}" text-anchor="middle"${/[A-Za-zæāēī]/.test(String(t)) ? ' lang="en"' : ''} ${more}>${t}</text>`;
const ln = (d: string, c = M, w = 1.6, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${more}/>`;
const AR = 'lang="ar"';
type Val = boolean | number | string;
const PIC: Record<string, (v: Val, l: Locale) => string> = {
bubbles: (on) => cir(100, 52, 49, O, 0.1) + tx(100, 93, 'clean', 11) + (on ? cir(77, 47, 21, V, 0.16) + bar(77, 38, 20, V, 1) + bar(77, 47, 26) + bar(77, 55, 18) + cir(123, 47, 21, V, 0.16) + bar(123, 38, 18, V, 1) + bar(123, 47, 26) + bar(123, 55, 20) : bar(86, 17, 24) + bar(112, 28, 30) + bar(74, 38, 26) + bar(122, 46, 34) + bar(78, 56, 34) + bar(122, 64, 26) + bar(90, 74, 30)),
  ipaUnder: (on) => cir(100, 52, 44, O, 0.1) + tx(100, on ? 52 : 58, 'clean', 20, T, 700) + (on ? tx(100, 70, '/kliːn/', 12.5, C, 500) : ''),
  edgePointers: (on) => `<rect x="34" y="12" width="132" height="80" rx="8" fill="none" stroke="${M}" stroke-opacity=".5" stroke-width="1.600"/>` + cir(96, 54, 20, C) + cir(14, 32, 11, O, 0.16, 'opacity=".55"') + cir(188, 76, 11, G, 0.16, 'opacity=".55"') + (on ? `<g><rect x="38" y="24" width="34" height="16" rx="8" fill="var(--surface)" stroke="${O}"/>${ln('M52 32h-8M47 28.500L43.500 32l3.500 3.500', O, 1.800)}${bar(62, 32, 9, O, 1)}<rect x="128" y="68" width="34" height="16" rx="8" fill="var(--surface)" stroke="${G}"/>${ln('M148 76h8M153 72.500l3.500 3.500-3.500 3.500', G, 1.800)}${bar(138, 76, 9, G, 1)}</g>` : ''),
  // The same three words in two orders, or in four.
  allOrders: (on) => (on ? ['abc', 'bca', 'cab', 'acb'] : ['abc', 'bca']).map((row, i, all) => { let x = 42; return [...row].map((c) => { const [w, color] = { a: [34, C], b: [22, O], c: [44, G] }[c] as [number, string]; x += w + 8; return bar(x - 8 - w / 2, 52 + (i - (all.length - 1) / 2) * 22, w, color, 1); }).join(''); }).join(''),
  compactEty: (on) => on ? [12, 42, 72].map((y, i) => `<rect x="66" y="${y}" width="68" height="20" rx="5" fill="${i < 2 ? 'var(--surface)' : 'none'}" stroke="${i == 0 ? 'var(--ety-root)' : i == 2 ? O : M}" stroke-width="1.600"/>${bar(100, y + 10, 34, i == 2 ? O : M)}${i < 2 ? ln(`M100 ${y + 21}v8`) : ''}`).join('') : ln('M50 52h28M122 52h26') + cir(34, 52, 16, 'var(--ety-root)') + cir(100, 52, 20, M, 0.08) + cir(168, 52, 20, O),
  fullTrees: (on) => ln('M40 36h34M96 36h40') + cir(28, 36, 12, 'var(--ety-root)') + cir(86, 36, 11, M, 0.08) + cir(152, 36, 16, O) + (on ? ln('M90 47l10 16M116 78h12M150 80h10') + cir(105, 74, 10, M, 0.08) + cir(139, 80, 10, M, 0.08) + cir(172, 82, 11, G) : ln('M90 47l24 22M142 76h18') + `<rect x="114" y="66" width="28" height="18" rx="9" fill="var(--surface-2)" stroke="${M}" stroke-dasharray="3 2"/>` + tx(128, 77, '…', 15, T, 700) + cir(172, 82, 11, G)),
  allStepMeanings: (on) => cir(100, 52, 45, M, 0.07) + tx(100, 46, 'hēafod', 14, T, 700) + (on ? [[100, 18, 30], [70, 32, 22], [128, 32, 24], [76, 62, 32], [124, 62, 30], [100, 76, 40], [100, 88, 24]] : [[100, 64, 40], [100, 76, 28]]).map((b) => bar(b[0], b[1], b[2])).join(''),
  ownPathOnly: (on) => ln('M42 52h38M104 52h36', on ? O : M, on ? 2.6 : 1.6) + cir(28, 52, 14, 'var(--ety-root)') + cir(92, 52, 12, M, 0.08) + cir(158, 52, 18, O) + (on ? '' : ln('M98 41l16-17M98 63l16 17M36 40l12-16') + cir(122, 17, 9, G) + cir(122, 87, 9, C) + cir(54, 18, 8, 'var(--l-fa)')),
  hideOld: (on) => cir(100, 52, 46, C, 0.1) + bar(100, 34, 48, T) + bar(100, 50, 36, T) + (on ? '' : `<g opacity=".6">${bar(94, 68, 40, 'var(--ety-root)')}${ln('M122 68a5 5 0 1 1 10 0a5 5 0 1 1-10 0M127 65v3l2 1.500', 'var(--ety-root)', 1.4)}</g>`),
  hideOffensive: (on) => cir(66, 52, 40, C, 0.1) + bar(66, 40, 40, T) + bar(66, 52, 30, T) + (on ? '' : `<g>${bar(66, 66, 34, 'var(--l-fa)', 1)}</g>`) + (on ? cir(150, 52, 28, M, 0, 'stroke-dasharray="4 4" opacity=".45"') : cir(150, 52, 28, 'var(--l-fa)', 0.12) + tx(150, 57, '#!?', 15, 'var(--l-fa)', 700)),
  aiMarks: (v) => cir(100, 52, 44, O, 0.1) + tx(100, 60, 'clean', 17, T, 700) + bar(92, 30, 40) + bar(100, 78, 34) + (v == 0 ? '' : (v == 1 ? [[128, 47]] : [[120, 26], [125, 74]]).map(([x, y]) => `<path d="M${x} ${y}c.7 4.600 2.300 6.200 7 7-4.700.8-6.300 2.400-7 7-.7-4.600-2.300-6.200-7-7 4.700-.8 6.300-2.400 7-7z" fill="${C}"/>`).join('')),
  showOriginal: (on, l) => cir(100, 52, 46, O, 0.1) + (on ? tx(100, 50, 'Empty.', 17) : tx(100, 54, l === 'ar' ? 'فارغ' : 'Vuoto', 20, T, 600, l === 'ar' ? AR : '')) + (on ? tx(100, 70, 'EN', 11, M) : ''),
  buttonWords: (v) => `<rect x="20" y="34" width="160" height="36" rx="18" fill="var(--surface)" stroke="var(--hairline)"/>` + (v == 0 ? [48, 84, 120, 156].map((x) => cir(x, 52, 7, M, 0.2)).join('') : v == 1 ? [40, 66, 92].map((x) => cir(x, 52, 7, M, 0.2)).join('') + cir(124, 52, 7, C, 0.3) + bar(152, 52, 30, C, 1) : [36, 92, 142].map((x, i) => cir(x, 52, 6, i == 2 ? C : M, 0.25) + bar(x + 22, 52, 22, i == 2 ? C : M, 1)).join('')),
  navLevel: (v) => `<rect x="34" y="12" width="132" height="80" rx="8" fill="none" stroke="${M}" stroke-opacity=".5" stroke-width="1.600"/>` + (v == 0 ? '' : v == 1 ? `<rect x="112" y="68" width="46" height="18" rx="9" fill="var(--surface)" stroke="${C}"/>${ln('M121 77h7M142 77h7M145.500 73.500v7', C, 1.800)}` : `<rect x="84" y="66" width="74" height="20" rx="10" fill="var(--surface)" stroke="${C}"/>${tx(121, 80.500, '100%', 11.5, C)}${ln('M91 76h7M144 76h7M147.500 72.500v7', C, 1.800)}`),
  font: () => tx(66, 66, 'Aa', 40, O, 600) + tx(140, 66, 'ع', 44, C, 600, AR),
  shade: (v) => ['#292a2f', '#1b1c20', '#000'].map((c, i) => `<circle cx="${52 + i * 48}" cy="52" r="20" fill="${c}" stroke="${i == v ? C : '#6b6c75'}" stroke-width="${i == v ? 3 : 1.4}"/>`).join(''),
  lightShade: (v) => ['#f5f4f0', '#fbfaf7', '#ffffff'].map((c, i) => `<circle cx="${52 + i * 48}" cy="52" r="20" fill="${c}" stroke="${i == v ? C : '#8f8e88'}" stroke-width="${i == v ? 3 : 1.4}"/>`).join('')
};

/** What a setting does at this value: a switch's true or false, or a choice's place among its choices. */
export const settingPic = (key: string, value: Val, locale: Locale) => (PIC[key] ? svg(200, 104, PIC[key](value, locale)) : '');

/** One word in the app's four languages, with the meaning they share in the middle. */
export function fourWords(shared: [string, string]): string {
	return svg(360, 320, cir(130, 115, 92, C, 0.16) + cir(230, 115, 92, O, 0.16) + cir(130, 205, 92, 'var(--l-fa)', 0.16) + cir(230, 205, 92, G, 0.16) + tx(92, 82, 'نَظِيف', 27, T, 700, AR) + tx(268, 82, 'clean', 25, T, 700) + tx(92, 254, 'پاک', 27, T, 700, 'lang="fa"') + tx(268, 254, 'pulito', 25, T, 700) + `<circle cx="180" cy="160" r="41" fill="var(--bg)" stroke="${T}" stroke-width="1.500"/>` + tx(180, 156, shared[0], 15) + tx(180, 175, shared[1], 15));
}
