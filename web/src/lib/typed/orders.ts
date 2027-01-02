import type { Lang } from '../i18n';
import { key } from './links.ts';
import type { ArabicForms, Read } from './reader.ts';

/**
 * What the word orders need to know about each language: its small words, which words say when and where, how an
 * object moved in front shows on the verb, and what the English sentence says about the parts of the other one.
 * The orders themselves are made in core.ts.
 */

/**
 * A part that moves as a whole: S subject, O object, V the verb with its helpers, K a helper that stands apart
 * ("was" in Arabic, "can" in Persian), T time or adverb, P place or other phrase, A a clause of when, if or why,
 * C a clause the verb needs, X a second sentence after "and", Q the word that only asks.
 */
export interface Unit {
	kind: 'S' | 'O' | 'V' | 'K' | 'T' | 'P' | 'A' | 'C' | 'X' | 'Q';
	/** Its pieces, counted from 1. */
	at: number[];
}
export interface Cut {
	units: Unit[];
	root: number;
	nominal: boolean;
	question: boolean;
	/** Signs inside the sentence that belong to no part. */
	signs: number[];
	/** Signs that close it. */
	end: number[];
}
export interface NewOrder {
	/** The pieces in their new order, part by part. */
	at: number[][];
	name: string;
	/** People commonly say it this way. */
	usual: boolean;
	/** A comma goes in front of these parts. */
	commas: number[];
	/** Pieces said another way in this order: the verb with the pronoun that stands for an object moved in front. */
	change?: Record<number, string>;
}

export const set = (s: string) => new Set(s.split(' '));
export const STAYS: Record<Lang, Set<string>> = { en: set("not n't never"), it: set('non mai più ancora già sempre ne ci si'), ar: set('لا لم لن ما قد سوف ليس لقد'), fa: set('نه هم نیز') };
/** Italian pronouns written beside the verb. */
export const BESIDE = set("mi ti ci vi gli le si ne lo la li me te ce ve se glielo gliela glieli gliele gliene m' t' s' l' c' v' m’ t’ s’ l’ c’ v’");
export const ASKS: Record<Lang, Set<string>> = {
	en: set('who what where when why how which whose whom'),
	it: set("chi che cosa dove dov' dov’ quando perché come com' com’ quale quali qual quanto quanti quanta quante"),
	ar: set('ماذا أين متى لماذا لم كيف كم أي أية من ما'),
	fa: set('چه چرا کجا کی کی‌ چطور چگونه کدام چند چی چیست کیست کجاست')
};
/** The first word of a clause that can stand before the rest of the sentence or after it. */
export const WHEN: Record<Lang, Set<string>> = {
	en: set('when while if although though before after since until unless whenever once whereas'),
	it: set('se quando mentre dopo prima appena finché sebbene benché qualora nonostante'),
	ar: set('عندما حينما بينما حالما إذا كلما منذ قبل بعد طالما'),
	fa: set('وقتی وقتیکه وقتی‌که اگر هنگامی زمانی قبل بعد پیش پس هرگاه تا')
};
/** Of these, the ones that open the sentence and hardly follow it, or only follow it. */
export const ONLY_AFTER: Record<Lang, Set<string>> = { en: set('until'), it: set('finché'), ar: set('حتى'), fa: set('تا') };
export const TIME: Record<Lang, Set<string>> = {
	en: set('yesterday today tomorrow now tonight monday tuesday wednesday thursday friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays morning evening afternoon night week weekend weekends month year years day days hour hours minute minutes january february march april june july august september october november december summer winter spring autumn noon midnight age moment ago christmas century past future nowadays'),
	it: set('ieri oggi domani ora adesso stasera stamattina stanotte lunedì martedì mercoledì giovedì venerdì sabato domenica mattina mattino sera pomeriggio notte settimana mese anno anni giorno giorni ore minuti minuto weekend gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre estate inverno primavera autunno poi presto momento mezzogiorno mezzanotte natale secolo passato futuro'),
	fa: set('دیروز امروز فردا امشب دیشب حالا اکنون الان شنبه یکشنبه دوشنبه سه‌شنبه چهارشنبه پنجشنبه جمعه صبح عصر شب ظهر هفته ماه سال روز ساعت دقیقه تابستان زمستان بهار پاییز لحظه زودی قرن گذشته آینده سال‌ها روزها'),
	ar: set('أمس البارحة اليوم غدا غداً الآن الليلة صباحا صباحاً مساء مساءً يوم أسبوع الأسبوع شهر الشهر سنة عام العام ساعة الساعة الإثنين الاثنين الثلاثاء الأربعاء الخميس الجمعة السبت الأحد الصباح المساء الصيف الشتاء الربيع الخريف دقائق دقيقة أيام أيامنا الأيام سنوات أشهر أكتوبر قريبا قريبًا حاليا حاليًا لحظة الوقت قرن القرن الماضي الظهر منتصف')
};
export const TIME_BY: Record<Lang, Set<string>> = { en: set('before after until during since'), it: set('dopo prima durante entro'), fa: set('قبل بعد پس'), ar: set('قبل بعد منذ خلال أثناء') };
export const PLACE_BY: Record<Lang, Set<string>> = {
	en: set('in at on near under behind inside outside beside above below between among'),
	it: set("in nel nella nei nelle negli nell' nell’ su sul sulla sui sulle sugli sull' sull’ sotto dietro dentro fuori vicino accanto"),
	fa: set('در روی زیر کنار داخل'),
	ar: set('في داخل خارج أمام تحت فوق قرب عند بجانب وراء خلف')
};
/** Places Italian says without "the" after "in". */
export const IN_A_PLACE = set('casa città giardino chiesa ufficio cucina campagna montagna spiaggia piazza strada treno macchina auto autobus aereo camera classe biblioteca banca centro cielo salotto soggiorno bagno ospedale prigione carcere tasca mare acqua negozio farmacia palestra albergo hotel classe cortile cantina soffitta');
export const often = {
	en: set('usually sometimes often generally normally occasionally frequently recently'),
	it: set('spesso talvolta recentemente solitamente generalmente normalmente'),
	ar: set('دائما دائمًا دائماً أحيانا أحيانًا أحياناً غالبا غالبًا غالباً عادة عادةً'),
	fa: set('همیشه گاهی اغلب معمولا معمولاً')
};
const FRONT: Record<Lang, Set<string>> = { en: set('unfortunately fortunately luckily sadly perhaps maybe here there'), it: set('purtroppo forse fortunatamente qui lì là qua'), fa: set('شاید متأسفانه متاسفانه خوشبختانه اینجا آنجا'), ar: set('ربما هنا هناك فجأة أخيرا أخيراً أخيرًا مجددا مجدداً مجددًا حتما حتماً حتمًا بالتأكيد بالطبع عموما عموماً عمومًا للأسف') };
export const POLITE: Record<Lang, Set<string>> = { en: new Set(['please']), it: new Set(['per favore', 'per piacere', 'per cortesia']), ar: new Set(['من فضلك', 'من فضلكم', 'لو سمحت', 'رجاء', 'رجاءً', 'أرجوك']), fa: new Set(['لطفا', 'لطفاً', 'خواهشا', 'خواهشاً']) };
/** English verbs whose place phrase completes them. */
export const NEEDS_PLACE = set('put puts placed place go goes went going gone come comes came coming get gets got live lives lived living work works worked working look looks looked looking listen depend depends depended believe believes stay stays stayed lie sit sits arrive arrived return returned belong belongs be is are was were took takes take begin began begins participate participated engage engaged interested lay laid set keep kept');
/** "Can", "want to", "must": what it governs is part of the same sentence. */
export const FA_CAN = /^(ن?می[\u200c ]?)?(ن?توان|ن?تون|خواه|خواست|خوا)|^ن?(می[\u200c ])?توانست|^ن?باید$|^ن?خواست|^ن?توانست/;
export const AR_WAS = /^(و|ف)?(كان|كانت|كانا|كانوا|كنت|كنا|يكون|تكون|أكون|سيكون|ستكون|يكن|تكن|أكن|نكن|أصبح|أصبحت|ظل|ظلت|بات|صار|صارت|ما|زال|زالت|يزال|تزال|ليس|ليست)$/;
export const bare = (w: string) => w.replace(/[\u064b-\u0652]/g, '').replace(/\u06be/g, 'ه');
const COMMA = /^[,،]$/;

export const HALVES = set('fronte accanto vicino davanti dietro intorno insieme oltre fino lontano invece grazie rispetto riguardo contrario');

/* ---- Cutting a sentence into its parts ---- */

export function below(T: Read[]): number[][] {
	const k: number[][] = Array.from({ length: T.length + 1 }, () => []);
	T.forEach((w, i) => k[w.head].push(i + 1));
	return k;
}

/* ---- The rules ---- */

type PhraseKind = 'time' | 'place' | 'adverb' | 'other';
export function phrase(u: Unit, T: Read[], l: Lang): PhraseKind {
	const w = u.at.map((x) => T[x - 1].t.toLowerCase()).filter((x) => !COMMA.test(x));
	const k = l === 'ar' ? [...w, ...w.map((x) => x.replace(/^(و|ف|ب|ل|ك)?ال/, '')), ...w.map((x) => x.replace(/^[وفبلك](?=...)/, ''))] : w;
	if (u.at.length === 1 && often[l].has(w[0])) return 'adverb';
	const clause = u.at.some((x) => ['acl', 'advcl', 'ccomp'].includes(T[x - 1].role));
	if (u.kind === 'P' && TIME_BY[l].has(w[0]) && !u.at.some((x) => T[x - 1].pos === 'VERB')) return 'time';
	if (!clause && (k.some((x) => TIME[l].has(x)) || (l === 'fa' && w.some((x) => TIME.fa.has(x.split('\u200c')[0]))))) return 'time';
	if (l === 'it' && /^(alle|all['’]|verso|dalle|nel)$/.test(w[0]) && w.slice(1).some((x) => /^(\d+([.:]\d+)?|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)$/.test(x))) return 'time';
	if (l === 'en' && /^(at|in|by|since)$/.test(w[0]) && w.slice(1).some((x) => /^(\d{1,2}([.:]\d+)?|\d{4}|o['’]clock|a\.m|p\.m)$/.test(x))) return 'time';
	if (w.length <= 2 && k.some((x) => FRONT[l].has(x) || often[l].has(x))) return 'adverb';
	if (u.kind === 'P' && PLACE_BY[l].has(w[0])) {
		// "in pratica": a fixed phrase, not a place.
		if (l === 'it' && w[0] === 'in' && T[u.at[1] - 1]?.t === w[1] && T[u.at[1] - 1].pos === 'NOUN' && !IN_A_PLACE.has(w[1])) return 'other';
		return clause ? 'other' : 'place';
	}
	return 'other';
}
/** "the …", a name, or something that is somebody's. */
export function definite(T: Read[], at: number[]): boolean {
	const f = T[at[0] - 1];
	const next = at.length > 1 ? T[at[1] - 1] : undefined;
	if (f.t.startsWith('ال') || ['PROPN', 'PRON', 'DET'].includes(f.pos) || ['هذا', 'هذه', 'ذلك', 'تلك', 'هؤلاء', 'كل', 'جميع', 'بعض'].includes(f.t)) return true;
	if (next && (next.t.startsWith('ال') || next.pos === 'PROPN') && f.pos === 'NOUN') return true;
	return f.pos === 'NOUN' && /(ها|هم|نا|كم|ه|ي|ك)$/.test(f.t) && !f.t.endsWith('ية') && f.t.length > 3;
}

/** What the rules know besides the sentence itself. */
export interface Knowledge {
	forms?: ArabicForms | null;
	/** Persian words that real texts keep side by side: "خط مونتاژ". */
	tied?: (a: string, b: string) => boolean;
	/** The English sentence tells someone to do something. */
	command?: boolean;
	/** The class of the English word a piece says (its place, from 1). */
	says?: (piece: number) => string | undefined;
	/** Only part of a sentence: a clause stands beside it. */
	part?: boolean;
}

const HAVE = /^(ho|hai|ha|abbiamo|avete|hanno|avevo|avevi|aveva|avevamo|avevate|avevano|avrò|avrai|avrà|avremo|avrete|avranno|avrei|avresti|avrebbe|avremmo|avrebbero)$/;
/** The Italian verb with the pronoun for its object: "ho letto" → "l'ho letta"; null where it can't be told. */
export function pronounFor(o: Unit, v: Unit, T: Read[]): Record<number, string> | null {
	const w = o.at.map((p) => T[p - 1].t.toLowerCase());
	if (o.at.length > 6 || o.at.some((p) => ['cc', 'conj'].includes(T[p - 1].role)) || T[o.at[0] - 1].pos === 'PROPN') return null;
	const skip = w[0] === 'tutti' || w[0] === 'tutte' || w[0] === 'tutto' || w[0] === 'tutta' ? 1 : 0;
	const a = w[skip];
	const g = /^(il|lo|questo|quel|quello|mio|tuo|suo|nostro|vostro)$/.test(a) ? 'lo' : /^(la|questa|quella|mia|tua|sua|nostra|vostra)$/.test(a) ? 'la' : /^(i|gli|questi|quei|quegli|miei|tuoi|suoi|nostri|vostri)$/.test(a) ? 'li' : /^(le|queste|quelle|mie|tue|sue|nostre|vostre)$/.test(a) ? 'le' : /^(l|quest|quell)['’]$/.test(a) && /(a|tà|zione|sione)$/.test(w[skip + 1] ?? '') ? 'la' : /^(l|quest|quell)['’]$/.test(a) && /o$/.test(w[skip + 1] ?? '') ? 'lo' : null;
	if (!g) return null;
	const verb = v.at.filter((p) => T[p - 1].t.toLowerCase() !== 'non');
	const t = verb.map((p) => T[p - 1].t.toLowerCase());
	if (v.at.length !== verb.length && T[v.at[0] - 1].t.toLowerCase() !== 'non') return null;
	if (t.some((x) => BESIDE.has(x) || /(rmi|rti|rci|rvi|rsi|rlo|rla|rli|rle|rne|melo|telo|ndolo|ndosi|ndomi)$/.test(x) || STAYS.it.has(x)) || t.length > 3) return null;
	if (['VERB', 'AUX'].indexOf(T[verb[0] - 1].pos) < 0) return null;
	const out: Record<number, string> = {};
	if (HAVE.test(t[0]) && t.length === 1) {
		out[verb[0]] = `ce ${g === 'lo' || g === 'la' ? 'l’' : `${g} `}${t[0]}`;
		return out;
	}
	if (HAVE.test(t[0]) && t.length > 1) {
		const last = verb.at(-1)!;
		const p = T[last - 1].t;
		if (!/[a-z](to|so|tto|sto|rto|nto|lto)$/.test(p)) return null;
		out[last] = p.slice(0, -1) + { lo: 'o', la: 'a', li: 'i', le: 'e' }[g];
	} else if (t.length > 1 && !/^(puo|può|posso|puoi|possiamo|possono|potrà|potrebbe|voglio|vuole|vuoi|vogliono|vorrei|vorrebbe|devo|deve|devi|dobbiamo|devono|dovrebbe|dovrei|dovrà|sta|sto|stai|stanno|stiamo|stava|stavo|stavano)$/.test(t[0])) return null;
	out[verb[0]] = (g === 'lo' || g === 'la') && (/^h/.test(t[0]) || /^av/.test(t[0])) ? `l’${t[0]}` : `${g} ${t[0]}`;
	return out;
}
/** The Arabic verb with its object's pronoun written on: "قرأ" → "قرأه"; null where it can't be told. */
export function written(o: Unit, T: Read[], r: number, h: number, F: ArabicForms): Record<number, string> | null {
	const v = T[r - 1].t;
	const w = T[h - 1].t;
	if (/[\u064b-\u0652]/.test(v) || v.length < 3 || F.has(v, 'objpron') > 0.3 || o.at.length > 5 || T[h - 1].pos !== 'NOUN' || ['كل', 'بعض', 'أي', 'جميع'].includes(w) || o.at.some((p) => ['cc', 'conj'].includes(T[p - 1].role))) return null;
	if (/^(ي|ت|ن|أ|س[يتن]?)?(عطو?|منح|علم|سم|جعل|عتبر|ظن|سأل|صبح|حاول|قر+ر|راد|ريد|رد|بدأ|ستطيع|ستطاع|واصل)/.test(v.replace(/^[وف]/, '')) || /(ها|هم|كم|ني)$/.test(v)) return null;
	const end = /ة$/.test(w) || (F.has(w, 'f') > 0.8 && F.has(w, 's') > 0.6) ? 'ها' : F.has(w, 'm') > 0.8 && F.has(w, 's') > 0.8 ? 'ه' : null;
	if (!end || /(ات|ون|ين|ان)$/.test(w)) return null;
	const stem = v === 'رأى' ? 'رآ' : /ى$/.test(v) ? v.replace(/ى$/, 'ا') : /وا$/.test(v) ? v.slice(0, -1) : /[ءاؤئ]$/.test(v) ? null : v;
	return stem ? { [r]: stem + end } : null;
}
/** The object can come before the subject only where the verb's gender or a written ending shows which is which. */
export function clear(T: Read[], r: number, s: number, o: number, F: ArabicForms): boolean {
	if (/ً/.test(T[o - 1].t)) return true;
	const g = (i: number) => (F.has(T[i - 1].t, i === r ? 'vf' : 'f') > 0.9 ? 'f' : F.has(T[i - 1].t, i === r ? 'vm' : 'm') > 0.9 ? 'm' : '');
	return !!g(r) && g(s) === g(r) && !!g(o) && g(o) !== g(r);
}

/* ---- Does the English side say the same? ---- */

/** Words of the English sentence and of the other one that say the same, by their places in each. */
export type Pair = [en: number, to: number];
const PRONOUN = set('i you he she it we they me him her us them there this that');
const WORD = /[\p{L}\p{N}_]/u;

/** The English sentence with its words' places in the other language's pieces. */
export function bridge(E: Read[], T: Read[], pairs: Pair[], l: Lang) {
	const e1 = new Map<number, number>();
	const t1 = new Map<number, number>();
	const tl = new Map<number, number>();
	E.forEach((w, k) => WORD.test(w.t) && !e1.has(w.at) && e1.set(w.at, k));
	T.forEach((w, k) => {
		if (!WORD.test(w.t)) return;
		if (!t1.has(w.at)) t1.set(w.at, k);
		tl.set(w.at, k);
	});
	void l;
	return { e1, tl };
}
/** The head of each piece as the English sentence has it; -1 where it can't say. */
export function carried(E: Read[], T: Read[], pairs: Pair[], l: Lang): { head: number; role: string }[] {
	const { e1, tl } = bridge(E, T, pairs, l);
	const A = new Map<number, number[]>();
	for (const [i, j] of pairs) if (e1.has(i) && tl.has(j)) A.set(tl.get(j)!, [...(A.get(tl.get(j)!) ?? []), e1.get(i)!]);
	const depth = (k: number) => {
		let d = 0;
		while (E[k].head) ((k = E[k].head - 1), d++);
		return d;
	};
	const pick = new Map([...A].map(([f, es]) => [f, es.reduce((a, b) => (depth(b) < depth(a) ? b : a))]));
	const own = new Map<number, number[]>();
	for (const [f, e] of pick) own.set(e, [...(own.get(e) ?? []), f]);
	return T.map((w, f) => {
		const e = pick.get(f);
		if (!WORD.test(w.t) || e === undefined || own.get(e)!.length > 1) return { head: -1, role: '' };
		const x = E[e];
		let ok = x.sure > 0.5;
		let head = 0;
		if (x.head) {
			const h = own.get(x.head - 1);
			if (h?.length === 1) head = h[0] + 1;
			else ok = false;
		}
		if (['ADP', 'DET', 'AUX', 'PART', 'SCONJ', 'CCONJ'].includes(x.pos)) ok = ok && (['ADP', 'SCONJ', 'CCONJ'].includes(x.pos) || x.role === 'cop');
		return ok ? { head, role: x.role } : { head: -1, role: '' };
	});
}
/** The English main subject and object as pieces of the other language: 'none' said (a dropped pronoun), 'on' the verb (a pronoun written onto it), or no answer. */
export function borrowed(E: Read[], T: Read[], pairs: Pair[], l: Lang, pronouns: Set<string> = PRONOUN): { s: number | 'none'; o: number | 'on' | 'none' | 'clause' } | null {
	const { e1, tl } = bridge(E, T, pairs, l);
	const L = new Map<number, number[]>();
	for (const [i, j] of pairs) if (e1.has(i) && tl.has(j)) L.set(e1.get(i)!, [...(L.get(e1.get(i)!) ?? []), tl.get(j)!]);
	const r = E.findIndex((w) => !w.head);
	const V = L.get(r) ?? [];
	const find = (role: string) => E.findIndex((w) => w.head === r + 1 && w.role === role);
	const [S, O] = [find('nsubj'), find('obj')];
	let s: number | 'none' = 'none';
	if (S >= 0) {
		const x = (L.get(S) ?? []).filter((j) => !V.includes(j));
		const small = pronouns.has(E[S].t.toLowerCase());
		// "He" linked to "ha": the verb itself says who.
		if (x.length && !(small && !['NOUN', 'PROPN', 'PRON', 'DET'].includes(T[x[0]].pos))) s = x[0];
		else if (!small) return null;
	}
	let o: number | 'on' | 'none' | 'clause' = 'none';
	// "Mary tried to charm Tom": Arabic has a noun there, "حاولت ماري إغراء توم".
	const clause = O < 0 ? E.findIndex((w) => w.head === r + 1 && (w.role === 'xcomp' || w.role === 'ccomp')) : -1;
	if (clause >= 0) o = (L.get(clause) ?? []).find((j) => !V.includes(j)) ?? 'clause';
	if (O >= 0) {
		const x = (L.get(O) ?? []).filter((j) => !V.includes(j));
		if (x.length) o = x[0];
		else if (pronouns.has(E[O].t.toLowerCase())) o = 'on';
		else return null;
	}
	return { s, o };
}

/* ---- All of it together ---- */

/** A translation of the sentence, read, and which of its words say what ours do. */
export interface Side {
	read: Read[];
	pairs: Pair[];
}
/** The class of the English word each piece says; a name or a noun counts before a smaller word. */
export function said(E: Side, T: Read[], l: Lang): (piece: number) => string | undefined {
	const { e1, tl } = bridge(E.read, T, E.pairs, l);
	const rank = (c: string) => ['PROPN', 'NOUN', 'VERB', 'ADJ'].indexOf(c) + 1 || 9;
	const out = new Map<number, string>();
	for (const [i, j] of E.pairs) {
		if (!e1.has(i) || !tl.has(j)) continue;
		const [c, at] = [E.read[e1.get(i)!].pos, tl.get(j)! + 1];
		if (!out.has(at) || rank(c) < rank(out.get(at)!)) out.set(at, c);
	}
	return (p) => out.get(p);
}
