/**
 * Small pictures drawn from the app's own shapes and colours: what each setting does (it changes with the
 * setting), and what each step on the help page looks like. They are strings of SVG with nothing from
 * outside in them, so components can put them in with {@html}. They are decoration: the words beside
 * them say the same.
 */
import type { Locale } from './i18n';
import type { LooksText } from './i18n-looks';
import type { ScreenKey } from './i18n-manual';

const svg = (w: number, h: number, body: string) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${body}</svg>`;
const [C, O, V, G, M, T] = ['var(--a)', 'var(--b)', 'var(--both)', 'var(--l-it)', 'var(--muted)', 'var(--text)'];
const bar = (x: number, y: number, w: number, c = M, o = 0.75) => `<rect x="${x - w / 2}" y="${y - 2}" width="${w}" height="4" rx="2" fill="${c}" opacity="${o}"/>`;
const cir = (x: number, y: number, r: number, c: string, f = 0.13, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity="${f}" stroke="${c}" stroke-width="1.800" ${more}/>`;
const tx = (x: number, y: number, t: string | number, s = 13, c = T, w = 600, more = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${c}" font-weight="${w}" text-anchor="middle"${/[A-Za-zæāēī]/.test(String(t)) ? ' lang="en"' : ''} ${more}>${t}</text>`;
const ln = (d: string, c = M, w = 1.6, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${more}/>`;
const AR = 'lang="ar"';
type Val = boolean | number | string;
const PIC: Record<string, (v: Val, l: Locale) => string> = {
  bubbles: (on) => cir(100, 66, 62, O, 0.1) + tx(100, 100, 'clean', 13) + (on ? cir(72, 52, 25, V, 0.16) + bar(72, 41, 26, V, 1) + bar(72, 52, 30) + bar(72, 61, 22) + cir(126, 52, 25, V, 0.16) + bar(126, 41, 22, V, 1) + bar(126, 52, 32) + bar(126, 61, 24) : bar(74, 34, 30) + bar(122, 30, 26) + bar(64, 52, 26) + bar(104, 48, 34) + bar(138, 56, 24) + bar(74, 70, 32) + bar(118, 70, 26)),
  ipaUnder: (on) => cir(100, 52, 44, O, 0.1) + tx(100, on ? 52 : 58, 'clean', 20, T, 700) + (on ? tx(100, 70, '/kliːn/', 12.5, C, 500) : ''),
  edgePointers: (on) => `<rect x="34" y="12" width="132" height="80" rx="8" fill="none" stroke="${M}" stroke-opacity=".5" stroke-width="1.600"/>` + cir(96, 54, 20, C) + cir(14, 32, 11, O, 0.16, 'opacity=".55"') + cir(188, 76, 11, G, 0.16, 'opacity=".55"') + (on ? `<g><rect x="38" y="24" width="34" height="16" rx="8" fill="var(--surface)" stroke="${O}"/>${ln('M52 32h-8M47 28.500L43.500 32l3.500 3.500', O, 1.800)}${bar(62, 32, 9, O, 1)}<rect x="128" y="68" width="34" height="16" rx="8" fill="var(--surface)" stroke="${G}"/>${ln('M148 76h8M153 72.500l3.500 3.500-3.500 3.500', G, 1.800)}${bar(138, 76, 9, G, 1)}</g>` : ''),
  compactEty: (on) => on ? [12, 42, 72].map((y, i) => `<rect x="66" y="${y}" width="68" height="20" rx="5" fill="${i < 2 ? 'var(--surface)' : 'none'}" stroke="${i == 0 ? 'var(--ety-root)' : i == 2 ? O : M}" stroke-width="1.600"/>${bar(100, y + 10, 34, i == 2 ? O : M)}${i < 2 ? ln(`M100 ${y + 21}v8`) : ''}`).join('') : ln('M50 52h28M122 52h26') + cir(34, 52, 16, 'var(--ety-root)') + cir(100, 52, 20, M, 0.08) + cir(168, 52, 20, O),
  fullTrees: (on) => ln('M40 36h34M96 36h40') + cir(28, 36, 12, 'var(--ety-root)') + cir(86, 36, 11, M, 0.08) + cir(152, 36, 16, O) + (on ? ln('M90 47l10 16M116 78h12M150 80h10') + cir(105, 74, 10, M, 0.08) + cir(139, 80, 10, M, 0.08) + cir(172, 82, 11, G) : ln('M90 47l24 22M142 76h18') + `<rect x="114" y="66" width="28" height="18" rx="9" fill="var(--surface-2)" stroke="${M}" stroke-dasharray="3 2"/>` + tx(128, 77, '…', 15, T, 700) + cir(172, 82, 11, G)),
  allStepMeanings: (on) => cir(100, 52, 45, M, 0.07) + tx(100, 46, 'hēafod', 14, T, 700) + (on ? [[100, 18, 30], [70, 32, 22], [128, 32, 24], [76, 62, 32], [124, 62, 30], [100, 76, 40], [100, 88, 24]] : [[100, 64, 40], [100, 76, 28]]).map((b) => bar(b[0], b[1], b[2])).join(''),
  ownPathOnly: (on) => ln('M42 52h38M104 52h36', on ? O : M, on ? 2.6 : 1.6) + cir(28, 52, 14, 'var(--ety-root)') + cir(92, 52, 12, M, 0.08) + cir(158, 52, 18, O) + (on ? '' : ln('M98 41l16-17M98 63l16 17M36 40l12-16') + cir(122, 17, 9, G) + cir(122, 87, 9, C) + cir(54, 18, 8, 'var(--l-fa)')),
  hideOld: (on) => cir(100, 52, 46, C, 0.1) + bar(100, 34, 48, T) + bar(100, 50, 36, T) + (on ? '' : `<g opacity=".6">${bar(94, 68, 40, 'var(--ety-root)')}${ln('M122 68a5 5 0 1 1 10 0a5 5 0 1 1-10 0M127 65v3l2 1.500', 'var(--ety-root)', 1.4)}</g>`),
  hideOffensive: (on) => cir(66, 52, 40, C, 0.1) + bar(66, 40, 40, T) + bar(66, 52, 30, T) + (on ? '' : `<g>${bar(66, 66, 34, 'var(--l-fa)', 1)}</g>`) + (on ? cir(150, 52, 28, M, 0, 'stroke-dasharray="4 4" opacity=".45"') : cir(150, 52, 28, 'var(--l-fa)', 0.12) + tx(150, 57, '#!?', 15, 'var(--l-fa)', 700)),
  markHelp: (on) => cir(100, 60, 42, O, 0.1) + bar(96, 60, 44, T) + `<path d="M128 50c.6 4 2 5.400 6 6-4 .6-5.400 2-6 6-.6-4-2-5.400-6-6 4-.6 5.400-2 6-6z" fill="${C}"/>` + (on ? `<rect x="78" y="10" width="100" height="26" rx="7" fill="var(--surface)" stroke="${C}" stroke-width="1.600"/>${ln('M128 47v-10', C, 1.6)}${bar(128, 23, 68, C, 1)}` : ''),
  showOriginal: (on, l) => cir(100, 52, 46, O, 0.1) + (on ? tx(100, 50, 'Empty.', 17) : tx(100, 54, l === 'ar' ? 'فارغ' : 'Vuoto', 20, T, 600, l === 'ar' ? AR : '')) + (on ? tx(100, 70, 'EN', 11, M) : ''),
  buttonWords: (v) => `<rect x="20" y="34" width="160" height="36" rx="18" fill="var(--surface)" stroke="var(--hairline)"/>` + (v == 0 ? [48, 84, 120, 156].map((x) => cir(x, 52, 7, M, 0.2)).join('') : v == 1 ? [40, 66, 92].map((x) => cir(x, 52, 7, M, 0.2)).join('') + cir(124, 52, 7, C, 0.3) + bar(152, 52, 30, C, 1) : [36, 92, 142].map((x, i) => cir(x, 52, 6, i == 2 ? C : M, 0.25) + bar(x + 22, 52, 22, i == 2 ? C : M, 1)).join('')),
  navLevel: (v) => `<rect x="34" y="12" width="132" height="80" rx="8" fill="none" stroke="${M}" stroke-opacity=".5" stroke-width="1.600"/>` + (v == 0 ? '' : v == 1 ? `<rect x="112" y="68" width="46" height="18" rx="9" fill="var(--surface)" stroke="${C}"/>${ln('M121 77h7M142 77h7M145.500 73.500v7', C, 1.800)}` : `<rect x="84" y="66" width="74" height="20" rx="10" fill="var(--surface)" stroke="${C}"/>${tx(121, 80.500, '100%', 11.5, C)}${ln('M91 76h7M144 76h7M147.500 72.500v7', C, 1.800)}`),
  font: () => tx(66, 66, 'Aa', 40, O, 600) + tx(140, 66, 'ع', 44, C, 600, AR),
  shade: (v) => ['#292a2f', '#1b1c20', '#000'].map((c, i) => `<circle cx="${52 + i * 48}" cy="52" r="20" fill="${c}" stroke="${i == v ? C : '#6b6c75'}" stroke-width="${i == v ? 3 : 1.4}"/>`).join(''),
  lightShade: (v) => ['#f5f4f0', '#fbfaf7', '#ffffff'].map((c, i) => `<circle cx="${52 + i * 48}" cy="52" r="20" fill="${c}" stroke="${i == v ? C : '#8f8e88'}" stroke-width="${i == v ? 3 : 1.4}"/>`).join('')
};

/** What a setting does at this value: a switch's true or false, or a choice's place among its choices. */
export const settingPic = (key: string, value: Val, locale: Locale) => (PIC[key] ? svg(200, 104, PIC[key](value, locale)) : '');

/* ---------- Steps of the screens, for the help page ---------- */
const tag = (x: number, y: number, c: string) => `<rect x="${x - 20}" y="${y - 7}" width="40" height="14" rx="7" fill="var(--surface)" stroke="${c}" stroke-width="1.400"/>${ln(`M${x - 13} ${y - 4}v8M${x - 17} ${y}h8`, T, 1.3)}${ln(`M${x + 9} ${y - 3}l6 6M${x + 15} ${y - 3}l-6 6`, T, 1.3)}`;
const hand = (x: number, y: number) => `<path d="M${x} ${y}l0 20 5-4.500 3.500 8 4-1.800-3.500-7.700 7-.5z" fill="#fff" stroke="#111" stroke-width="1.500" stroke-linejoin="round"/>`;
const addBtn = (x: number, y: number, w: LooksText) => `<rect x="${x - 42}" y="${y - 13}" width="84" height="26" rx="13" fill="var(--accent)"/>${tx(x - 8, y + 4.5, w.add, 13, 'var(--accent-text)', 700)}${ln(`M${x + 29} ${y - 5}v10M${x + 24} ${y}h10`, 'var(--accent-text)', 2)}`;
const PANEL: Record<ScreenKey, ((w: LooksText, rtl: boolean) => string)[]> = {
  compare: [
    (w, rtl) => addBtn(204, 24, w) + `<rect x="34" y="50" width="192" height="30" rx="8" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.800"/>` + tx(rtl ? 196 : 66, 70, 'clean', 14) + `<rect x="34" y="84" width="192" height="56" rx="8" fill="var(--surface-2)" stroke="var(--hairline)"/>` + cir(52, 100, 5, O) + tx(86, 105, 'clean', 13) + cir(52, 124, 5, O) + tx(90, 129, 'cleaner', 13) + hand(222, 30),
    () => cir(100, 84, 62, O) + cir(172, 84, 56, C) + tx(74, 88, 'clean', 17, T, 700) + tx(200, 88, 'نظيف', 18, T, 700, AR) + `<path d="M137 34.400a56 56 0 0 1 0 99.200 62 62 0 0 0 0-99.200z" fill="${V}" opacity=".3"/>` + bar(139, 74, 26, V, 1) + bar(139, 86, 20, V, 1) + bar(139, 98, 24, V, 1),
    () => cir(76, 88, 54, O) + tx(76, 92, 'clean', 16, T, 700) + `<g opacity=".35">${cir(128, 88, 46, C)}</g>` + cir(200, 88, 46, C) + tx(200, 93, 'نظيف', 17, T, 700, AR) + ln('M132 34h52M176 27l8 7-8 7', 'var(--accent)', 2.6) + tag(200, 42, C) + hand(200, 46)],
  across: [
    (w) => addBtn(204, 24, w) + `<rect x="26" y="54" width="208" height="32" rx="8" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.800"/>` + tx(58, 75, 'clean', 14) + ln('M94 70h16M105 65l5 5-5 5', M, 1.8) + `<rect x="124" y="98" width="110" height="46" rx="8" fill="var(--surface-2)" stroke="var(--hairline)"/>` + cir(140, 112, 5, G) + tx(182, 116, 'Italiano', 12.5) + cir(140, 131, 5, C) + tx(180, 135, 'العربية', 13, T, 600, AR) + hand(214, 118),
    () => cir(130, 82, 30, O) + tx(130, 87, 'clean', 15, T, 700) + [[52, 46, 'pulito'], [52, 122, 'liscio'], [208, 46, 'vuoto'], [208, 122, 'puro']].map(([a, b, w]) => [a as number, b as number, w as string] as const).map(([x, y, w]) => ln(`M${x < 130 ? x + 31 : x - 31} ${y + (y < 82 ? 8 : -8)}L${x < 130 ? 102 : 158} ${y < 82 ? 72 : 92}`) + cir(x, y, 33, G) + bar(x, y - 12, 30) + tx(x, y + 8, w, 14, G, 700)).join('')],
  canvas: [
    (w, rtl) =>
			`<rect x="140" y="10" width="106" height="28" rx="14" fill="var(--accent)"/>` + tx(178, 28.5, w.add, 13, 'var(--accent-text)', 700) + ln('M218 14v20M227 22l5 5 5-5', 'var(--accent-text)', 1.8) + `<rect x="112" y="44" width="134" height="108" rx="9" fill="var(--surface)" stroke="var(--hairline)"/>` +
			w.kinds.map((t, n) => `<circle cx="${rtl ? 230 : 128}" cy="${62 + n * 25}" r="6" fill="${[C, G, 'var(--ety-root)', M][n]}" fill-opacity=".3" stroke="${[C, G, 'var(--ety-root)', M][n]}" stroke-width="1.8"/><text x="${rtl ? 216 : 142}" y="${66.5 + n * 25}" font-size="12.5" fill="${T}" text-anchor="${'start'}">${t}</text>`).join('') + hand(236, 26),
    () => cir(72, 66, 42, C) + tx(72, 71, 'نظيف', 17, T, 700, AR) + `<circle cx="178" cy="98" r="38" fill="none" stroke="${O}" stroke-width="2" stroke-dasharray="5 5"/>` + ln('M178 88v20M168 98h20', O, 2.4) + hand(180, 100),
    () => ln('M96 78h66', 'var(--accent)', 5) + cir(62, 78, 38, C, 0.13) + tx(62, 83, 'نظيف', 16, T, 700, AR) + cir(198, 78, 38, O, 0.13) + tx(198, 83, 'clean', 15, T, 700) + `<rect x="98" y="128" width="64" height="24" rx="12" fill="var(--surface)" stroke="var(--hairline)"/><g transform="translate(121 131) scale(.75)" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"><path d="M6.500 3.500h11v17l-5.500-4-5.500 4z"/></g>` + ln('M112 140h.1M148 140h.1', M, 3)],
  saved: [
    () => [[20, 14], [138, 14], [20, 86], [138, 86]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="102" height="62" rx="8" fill="var(--surface)" stroke="${i == 1 ? 'var(--accent)' : 'var(--hairline)'}" stroke-width="${i == 1 ? 2.4 : 1.2}"/>` + (i == 3 ? cir(170, 117, 9, 'var(--ety-root)') + ln('M180 117h16') + cir(208, 117, 11, O) : cir(x + 40, y + 31, 19, C) + cir(x + 62, y + 31, 19, i == 2 ? G : O))).join('') + hand(206, 44),
    () => `<rect x="14" y="40" width="96" height="76" rx="8" fill="var(--surface)" stroke="var(--hairline)"/>` + cir(50, 72, 19, C) + cir(72, 72, 19, O) + `<rect x="44" y="98" width="34" height="12" rx="6" fill="var(--accent)"/>` + ln('M61 101v6M58 104h6', 'var(--accent-text)', 1.6) + ln('M120 78h26M138 70l8 8-8 8', 'var(--accent)', 2.8) + `<rect x="158" y="22" width="90" height="82" rx="6" fill="none" stroke="${M}" stroke-width="2"/>` + ln('M178 104l-10 34M228 104l10 34M203 104v18', M, 2) + cir(192, 62, 17, C) + cir(212, 62, 17, O)],
  languages: [
    () => ([['العربية', C, 1], ['English', O, 1], ['Italiano', G, 0], ['فارسی', 'var(--l-fa)', 0]] as [string, string, number][]).map(([n, c, on], i) => { const x = 16 + (i % 2) * 118, y = 24 + ((i / 2) | 0) * 60; return `<rect x="${x}" y="${y}" width="110" height="46" rx="9" fill="${c}" fill-opacity="${on ? 0.14 : 0}" stroke="${on ? c : 'var(--hairline)'}" stroke-width="1.800"/>` + tx(x + 64, y + 28, n, 14, T, 600, i == 0 ? AR : '') + `<rect x="${x + 9}" y="${y + 15}" width="16" height="16" rx="4" fill="${on ? c : 'none'}" stroke="${on ? c : M}" stroke-width="1.600"/>` + (on ? ln(`M${x + 13} ${y + 23}l3 3.500 5-7`, '#121316', 2.2) : ''); }).join('') + hand(118, 46),
    () => `<path d="M58 66a26 26 0 0 1 50-10 20 20 0 0 1 6 39H60a15 15 0 0 1-2-29z" fill="none" stroke="${M}" stroke-width="2"/>` + ln('M126 78h26M144 70l8 8-8 8', 'var(--accent)', 2.8) + `<rect x="166" y="22" width="66" height="116" rx="11" fill="var(--surface)" stroke="${T}" stroke-width="2"/>` + cir(199, 66, 19, C) + tx(199, 73, 'ع', 20, C, 700, AR) + `<rect x="178" y="102" width="42" height="7" rx="3.500" fill="var(--hairline)"/><rect x="178" y="102" width="42" height="7" rx="3.500" fill="${G}"/>` + ln('M192 122l5 5 9-9', G, 2.6)]
};

export const helpPanel = (screen: ScreenKey, step: number, words: LooksText, rtl: boolean) => svg(260, 160, PANEL[screen][step](words, rtl));

/* ---------- One big example that shows many settings at once ---------- */
export interface ExampleState {
	bubbles: boolean;
	ipaUnder: boolean;
	hideOld: boolean;
	hideOffensive: boolean;
	showOriginal: boolean;
	compactEty: boolean;
	fullTrees: boolean;
	ownPathOnly: boolean;
	allStepMeanings: boolean;
	edgePointers: boolean;
}
export function examplePic(on: ExampleState, locale: Locale): string {
	const ar = locale === 'ar' && !on.showOriginal;
	const say = (x: number, y: number, t: string, o = 1) => tx(x, y, t, 11, T, 500, `opacity="${o}"` + (ar ? ' ' + AR : ''));
	const W = ar ? ['نقي', 'لا يتعاطى المخدرات', 'فارغ', 'أنيق', 'مهجور', 'خالٍ من العيوب'] : ['pure', 'not using drugs', 'empty', 'cool or neat', 'an old meaning', 'without defects'];
	let b = cir(170, 140, 122, O, 0.1) + tx(170, on.ipaUnder ? 150 : 158, 'clean', 27, T, 700) + (on.ipaUnder ? tx(170, 170, '/kliːn/', 13, C, 500) : '');
	b += on.bubbles ? cir(120, 88, 45, V, 0.15) + bar(120, 62, 40, V, 1) + say(120, 84, W[0]) + say(120, 104, W[1]) : say(116, 76, W[0]) + say(120, 104, W[1]);
	b += say(212, 84, W[2]) + say(224, 112, W[3]) + (on.hideOld ? '' : say(130, 206, W[4], 0.55)) + say(194, 222, W[5]) + (on.hideOffensive ? '' : tx(232, 190, '#!?', 14, 'var(--l-fa)', 700));
	if (on.edgePointers) b += `<rect x="290" y="22" width="44" height="20" rx="10" fill="var(--surface)" stroke="${G}" stroke-width="1.500"/>${ln('M312 32h12M319 27l5 5-5 5', G, 2)}${bar(302, 32, 10, G, 1)}`;
	b += '<g transform="translate(0 290)">';
	if (on.compactEty) b += ([['*klainī', 'var(--ety-root)'], ['clǣne', M], ['clean', O]] as const).map(([t, c], i) => `<rect x="120" y="${i * 38 - 10}" width="100" height="28" rx="7" fill="var(--surface)" stroke="${c}" stroke-width="1.800"/>` + tx(170, i * 38 + 9, t, 13) + (i < 2 ? ln(`M170 ${i * 38 + 20}v6`) : '')).join('') + (on.ownPathOnly ? '' : ln('M221 4h26') + cir(270, 4, 22, M, 0.06) + tx(270, 8, 'klein', 12));
	else {
		const more = on.allStepMeanings;
		b += ln('M78 32h28M170 32h34') + cir(46, 32, 31, 'var(--ety-root)', 0.2) + tx(46, more ? 30 : 36, '*klainī', 12.5) + cir(138, 32, 31, M, 0.06) + tx(138, more ? 30 : 36, 'clǣne', 13) + (more ? bar(46, 42, 30) + bar(46, 50, 20) + bar(138, 42, 32) + bar(138, 50, 22) : '') + cir(240, 32, 35, O) + tx(240, 37, 'clean', 15, T, 700);
		if (!on.ownPathOnly) b += (on.fullTrees ? ln('M64 57l26 21M118 86h23M175 88h27') + cir(104, 86, 14, M, 0.06) + cir(158, 88, 17, M, 0.06) : ln('M68 55l70 28M178 90h24') + `<rect x="138" y="78" width="40" height="22" rx="11" fill="var(--surface-2)" stroke="${M}" stroke-dasharray="3 2"/>` + tx(158, 92, '…', 17, T, 700)) + cir(222, 92, 20, M, 0.06) + tx(222, 96, 'klein', 11.5);
	}
	return svg(340, 415, b + '</g>');
}

/** One word in the app's four languages, with the meaning they share in the middle. */
export function fourWords(shared: [string, string]): string {
	return svg(360, 320, cir(130, 115, 92, C, 0.16) + cir(230, 115, 92, O, 0.16) + cir(130, 205, 92, 'var(--l-fa)', 0.16) + cir(230, 205, 92, G, 0.16) + tx(92, 82, 'نَظِيف', 27, T, 700, AR) + tx(268, 82, 'clean', 25, T, 700) + tx(92, 254, 'پاک', 27, T, 700, 'lang="fa"') + tx(268, 254, 'pulito', 25, T, 700) + `<circle cx="180" cy="160" r="41" fill="var(--bg)" stroke="${T}" stroke-width="1.500"/>` + tx(180, 156, shared[0], 15) + tx(180, 175, shared[1], 15));
}
