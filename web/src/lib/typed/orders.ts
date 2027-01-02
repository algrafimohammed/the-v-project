import type { Lang } from '../i18n';
import { key } from './links.ts';
import type { ArabicForms, Read } from './reader.ts';

/**
 * From a sentence whose grammar was read to the other orders it can be said in. Each language has its own
 * short rules; a sentence they don't cover, or one the reader wasn't sure of, gets no other order.
 * `data/typed/README.md` says how often the orders are right, and on which sentences that was measured.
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
/** What keeps a sentence from having other orders, for the tests and for finding what to work on next. */
export type Held = string;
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
/** The most orders one sentence shows. */
const MOST = 6;

export const set = (s: string) => new Set(s.split(' '));
const GLUE = set('aux cop lvc expl compound fixed flat case');
export const STAYS: Record<Lang, Set<string>> = { en: set("not n't never"), it: set('non mai più ancora già sempre ne ci si'), ar: set('لا لم لن ما قد سوف ليس لقد'), fa: set('نه هم نیز') };
/** Italian pronouns written beside the verb. */
export const BESIDE = set("mi ti ci vi gli le si ne lo la li me te ce ve se glielo gliela glieli gliele gliene m' t' s' l' c' v' m’ t’ s’ l’ c’ v’");
export const ASKS: Record<Lang, Set<string>> = {
	en: set('who what where when why how which whose whom'),
	it: set("chi che cosa dove dov' dov’ quando perché come com' com’ quale quali qual quanto quanti quanta quante"),
	ar: set('ماذا أين متى لماذا لم كيف كم أي أية من ما'),
	fa: set('چه چرا کجا کی کی‌ چطور چگونه کدام چند چی چیست کیست کجاست')
};
/** Words that only turn what follows into a question: they stay in front. */
export const ONLY_ASKS: Record<Lang, Set<string>> = { en: set('-'), it: set('-'), ar: set('هل'), fa: set('آیا') };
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
/** English verbs that let what stands there come last: "On the hill stands a castle." */
const STANDS = set('stands stood sits sat lies lay hangs hung lives lived comes came appears appeared');
/** English prepositions whose phrase can open the sentence though it is neither time nor place. */
const OPENS = set('from with without into out to for despite through across against');
/** Italian verbs of moving, being and becoming: their subject easily comes after them. */
export const COMES = /^(arriv|ven|vien|è|sono|succe|mor|muor|nasc|nat|cad|part|torn|manc|piac|rest|riman|entr|usc|esc|cresc|sparit|comin|inizi|finis|finit|scopp|pass|bast|serv|esist|vivon|abitan|appar|telefon|chiam)/;
/** Italian verbs whose "object" is what pleases, is missing, is enough: really their subject. */
export const PLEASES = /^(piac|manc|serv|interess|bast|sembr|dispiac|occorr|import|cap(i|a)t|succe)/;
const FA_GOES = ['رفت', 'رو', 'آمد', 'آی', 'رس', 'برگشت', 'گرد', 'افتاد', 'بر', 'آورد', 'گذاشت', 'ریخت', 'فرستاد'];
/** "Can", "want to", "must": what it governs is part of the same sentence. */
export const FA_CAN = /^(ن?می[\u200c ]?)?(ن?توان|ن?تون|خواه|خواست|خوا)|^ن?(می[\u200c ])?توانست|^ن?باید$|^ن?خواست|^ن?توانست/;
export const FA_LINKERS = new Set(['ضمنا', 'البته', 'همچنین', 'بنابراین', 'مثلا', 'پس', 'اما', 'ولی'].map(key));
export const AR_PREPS = new Set(['في', 'من', 'إلى', 'على', 'عن', 'مع', 'بين', 'تحت', 'فوق', 'أمام', 'خلف', 'بعد', 'قبل', 'عند', 'لدى', 'منذ', 'حول', 'ضد', 'خلال', 'دون', 'بدون', 'حتى', 'نحو', 'داخل', 'خارج', 'بجانب', 'وراء', 'عبر', 'ضمن', 'رغم', 'بسبب'].map(key));
export const AR_WAS = /^(و|ف)?(كان|كانت|كانا|كانوا|كنت|كنا|يكون|تكون|أكون|سيكون|ستكون|يكن|تكن|أكن|نكن|أصبح|أصبحت|ظل|ظلت|بات|صار|صارت|ما|زال|زالت|يزال|تزال|ليس|ليست)$/;
export const bare = (w: string) => w.replace(/[\u064b-\u0652]/g, '');
export const plain = (w: string) => key(w).replace(/[^\p{L}\p{N}_]/gu, '');
const COMMA = /^[,،]$/;

export const HALVES = set('fronte accanto vicino davanti dietro intorno insieme oltre fino lontano invece grazie rispetto riguardo contrario');
const phraseKind = (a: Unit, b: Unit): Unit['kind'] => (a.kind === 'T' ? a.kind : b.kind);

/* ---- Cutting a sentence into its parts ---- */

export function below(T: Read[]): number[][] {
	const k: number[][] = Array.from({ length: T.length + 1 }, () => []);
	T.forEach((w, i) => k[w.head].push(i + 1));
	return k;
}
/** Whether the noun before a place is "the" or somebody's, by the words in front of it. */
const definitely = (T: Read[], at: number, l: Lang) => {
	for (let i = at - 1; i >= 0 && i > at - 4; i--) if ((l === 'en' ? /^(the|my|your|his|her|its|our|their|this|that|these|those)$/ : /^(il|lo|la|i|gli|le|l['’]|questo|questa|mio|mia|tuo|tua|suo|sua)$/).test(T[i].t.toLowerCase())) return true;
	return false;
};
export const span = (i: number, k: number[][]): number[] => [i, ...k[i].flatMap((c) => span(c, k))].sort((a, b) => a - b);
const runs = (at: number[]) => at.every((x, i) => !i || x === at[i - 1] + 1);
const sorted = (at: number[]) => [...at].sort((a, b) => a - b);

export function cut(T: Read[], l: Lang): Cut | Held {
	const n = T.length;
	const k = below(T);
	if (!k[0].length) return 'no main word';
	const low = T.map((w) => w.t.toLowerCase());
	const signs = T.flatMap((w, i) => (w.pos === 'PUNCT' ? [i + 1] : []));
	const end: number[] = [];
	for (let q = n; q && T[q - 1].pos === 'PUNCT'; q--) end.unshift(q);
	const inner = signs.filter((p) => !end.includes(p));
	if (inner.some((p) => /^[.!?؟…:;؛()-]$/.test(T[p - 1].t) && !(T[p - 1].t === '-'))) return 'more than one sentence';
	let r = k[0][0];
	let units: Unit[] = [];
	const loose: Unit[] = [];
	let verb: number[] = [];
	const nominal = !(['VERB', 'AUX'].includes(T[r - 1].pos) && !k[r].some((c) => T[c - 1].role === 'cop'));
	/** "Ask if he comes": what is asked or known, not when. */
	const whether = T.some((w, i) => i + 1 === r && (l === 'en' ? /^(ask|wonder|know|see|tell|check|care|find|remember)/ : l === 'ar' ? /(علم|عرف|تساءل|سأل|أدري|يدري|تدري|رى|تأكد)/ : l === 'it' ? /^(chied|chies|domand|sa$|so$|sai$|sape|capi|ved|dimm|dirm)/ : /^$/).test(bare(w.t.toLowerCase())));
	const clauseKind = (at: number[], role: string): 'A' | 'C' => {
		const w = at.map((x) => low[x - 1]).filter((x) => !COMMA.test(x));
		if (whether && ['if', 'whether', 'إذا', 'se', 'when', 'quando'].includes(bare(w[0]))) return 'C';
		if (WHEN[l].has(bare(w[0])) && role !== 'ccomp' && role !== 'csubj') return 'A';
		// "ut of": to do something, by doing it, without doing it.
		if (role === 'advcl') {
			// "No time for sport": the clause says what the thing is for, when nothing says which thing.
			const before = T[at[0] - 2];
			const loose = !before || (['NOUN', 'ADJ'].includes(before.pos) && !definitely(T, at[0] - 1, l));
			if (l === 'en' && w[0] === 'to' && !nominal && !loose) return 'A';
			if (l === 'it' && ((['per', 'senza'].includes(w[0]) && !loose) || /(ando|endo)$/.test(w[0]))) return 'A';
			if (l === 'fa' && w[0] === 'برای' && w[1] === 'اینکه') return 'A';
		}
		return 'C';
	};
	/** The parts that hang on one word. */
	const gather = (root: number): Held | null => {
		verb.push(root);
		for (const c of k[root]) {
			const a = T[c - 1].role;
			const at = span(c, k).filter((x) => !end.includes(x));
			if (end.includes(c) || a === 'punct') continue;
			if (ONLY_ASKS[l].has(low[c - 1]) && c === 1) {
				units.push({ kind: 'Q', at: [c] });
				continue;
			}
			if ((a === 'conj' || a === 'parataxis') && at[0] > root) {
				// "fat and proud" is one thing said; "… and went home" is a second sentence.
				if (nominal && ['ADJ', 'NOUN', 'PROPN', 'ADV'].includes(T[c - 1].pos) && !k[c].some((x) => ['nsubj', 'cop'].includes(T[x - 1].role))) verb.push(...at);
				else units.push({ kind: 'X', at });
				continue;
			}
			if (nominal && root === r && ['case', 'det', 'nmod', 'amod', 'nummod', 'flat', 'fixed', 'appos', 'compound', 'acl', 'cc'].includes(a)) {
				verb.push(...at);
				continue;
			}
			if (l === 'ar' && (a === 'cop' || a === 'aux') && AR_WAS.test(bare(low[c - 1])) && !['هو', 'هي', 'هم'].includes(low[c - 1])) {
				units.push({ kind: 'K', at });
				continue;
			}
			if (l === 'it' && at.length === 1 && BESIDE.has(low[c - 1])) {
				verb.push(c);
				continue;
			}
			// Persian "must", "can" stand apart from the verb they help: "باید با دقت گوش کنی".
			if (l === 'fa' && a === 'aux' && c < root - 1 && /^ن?(باید|بایست|می\u200c?بایست|شاید|می\u200c?توان|می\u200c?خواه)/.test(low[c - 1]) && !units.some((x) => x.kind === 'K')) {
				units.push({ kind: 'K', at });
				continue;
			}
			if (GLUE.has(a) || (a === 'advmod' && STAYS[l].has(low[c - 1]))) {
				verb.push(...at);
				continue;
			}
			if (l === 'it' && at.length === 2 && low[at[0] - 1] === 'di' && low[at[1] - 1] === 'nuovo' && at[0] === root + 1) {
				verb.push(...at);
				continue;
			}
			let kind = ({ nsubj: 'S', obj: 'O', iobj: 'P', obl: 'P', advmod: 'T', csubj: 'C', ccomp: 'C', xcomp: 'C', advcl: 'A', acl: 'C' } as Record<string, Unit['kind']>)[a];
			if ((a === 'discourse' || a === 'vocative') && POLITE[l].has(at.map((x) => low[x - 1]).filter((x) => !COMMA.test(x)).join(' '))) kind = 'T';
			if (!kind) return `a part the rules don't know: ${a}`;
			if (a === 'iobj' && l === 'en') return 'two objects';
			if (a === 'iobj' && !(l === 'it' && /^(a|ad|al|allo|alla|ai|agli|alle|all['’])$/.test(low[at[0] - 1])) && l !== 'fa') return 'two objects';
			if (a === 'obl' && !k[c].some((x) => T[x - 1].role === 'case') && !(l === 'ar' && /^(ل|ب|ك|و?ب|ول)/.test(T[c - 1].t))) kind = 'T';
			if (a === 'obl' && T[c - 1].pos === 'ADV') kind = 'T';
			if (kind === 'A' || ((kind === 'C' || kind === 'T' || kind === 'P') && at.some((x) => ['VERB', 'AUX'].includes(T[x - 1].pos)) && WHEN[l].has(bare(low[at[0] - 1])))) kind = clauseKind(at, a === 'ccomp' ? a : 'advcl');
			const u = { kind, at };
			units.push(u);
			if (a === 'advmod') loose.push(u);
		}
		return null;
	};
	const no = gather(r);
	if (no) return no;
	// Persian "can", "wants to": the parts of the clause it governs are parts of the sentence.
	if (l === 'fa' && !nominal && FA_CAN.test(low[r - 1])) {
		const c = units.find((u) => u.kind === 'C' && u.at[0] > r);
		const h = c?.at.find((x) => T[x - 1].head === r);
		if (c && h && T[h - 1].pos === 'VERB' && !c.at.some((x) => low[x - 1] === 'که')) {
			units = units.filter((u) => u !== c);
			units.push({ kind: 'K', at: sorted(verb) });
			verb = [];
			const q = gather(h);
			if (q) return q;
			r = h;
		}
	}
	if (l === 'fa') {
		// "متعجب شدم", "شریک هستم": what someone is or becomes belongs to the verb.
		const c = units.findIndex((u) => u.kind === 'C' && u.at.at(-1) === Math.min(...verb.filter((p) => p > u.at[0])) - 1);
		if (c >= 0 && units[c].at.length <= 3 && !units[c].at.some((p) => ['VERB', 'AUX'].includes(T[p - 1].pos))) verb.push(...units.splice(c, 1)[0].at);
		// "متشکل از اشخاص است": what stands between the word and its "is".
		if (!verb.some((p) => units.some((u) => u.kind === 'K' && u.at.includes(p)))) {
			const [a, b] = [Math.min(...verb), Math.max(...verb)];
			if (nominal && T[b - 1].role === 'cop') for (const u of units.filter((u) => u.kind === 'P' && u.at[0] > a && u.at.at(-1)! < b)) (units.splice(units.indexOf(u), 1), verb.push(...u.at));
		}
	}
	// An adverb standing inside the verb or what is said stays there ("è molto severo").
	const [lo, hi] = [Math.min(...verb), Math.max(...verb)];
	for (const u of loose)
		if (u.at[0] > lo && u.at.at(-1)! < hi && units.includes(u)) {
			units.splice(units.indexOf(u), 1);
			verb.push(...u.at);
		}
	// "Turned the light off": the short word is the verb's, though the object stands between.
	const off = l === 'en' ? verb.find((p) => T[p - 1].role === 'compound' && T[p - 1].head === r && p > r + 1 && units.some((x) => x.kind === 'O' && x.at[0] === r + 1 && x.at.at(-1) === p - 1)) : undefined;
	units.push({ kind: 'V', at: sorted(off ? verb.filter((p) => p !== off) : verb) });
	if (off) units.push({ kind: 'T', at: [off] });
	units.sort((a, b) => a.at[0] - b.at[0]);
	// "I lupi di solito": an adverb of how often that was read as part of the subject.
	if (l === 'it')
		units = units.flatMap((u) => {
			const t = u.at.map((x) => low[x - 1]);
			return u.kind === 'S' && t.length > 2 && t.at(-2) === 'di' && t.at(-1) === 'solito' ? [{ kind: 'S' as const, at: u.at.slice(0, -2) }, { kind: 'T' as const, at: u.at.slice(-2) }] : [u];
		});
	// "بیشتر از مشت‌ها": what something is compared with stays beside "more".
	if (l === 'fa' && units.some((u) => u.kind === 'P' && low[u.at[0] - 1] === 'از' && /(تر|تری)$/.test(low[u.at[0] - 2] ?? '') && !u.at.includes(u.at[0] - 1))) return 'words that belong together';
	if (!units.every((u) => runs(u.at))) return 'parts inside each other';
	// "di fronte" + "al suo insegnante", "shortly" + "before five", "three times" + "a week", "easier" + "than stone": one part.
	for (let i = 0; i + 1 < units.length; i++) {
		const [a, b] = [units[i], units[i + 1]];
		if (!'PT'.includes(a.kind) || !'PT'.includes(b.kind)) continue;
		const [x, y] = [low[a.at.at(-1)! - 1], low[b.at[0] - 1]];
		const one =
			l === 'it' ? (HALVES.has(x) && /^(a|ad|al|allo|alla|ai|agli|alle|all['’]|da|dal|dalla|di|del|della|con)$/.test(y)) || (/^volt[ae]$/.test(x) && /^(a|al|all['’]|ogni)$/.test(y)) || (/^(ieri|domani|oggi|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)$/.test(x) && /^(sera|mattina|notte|pomeriggio|alle|all['’]|verso)$/.test(y))
			: l === 'en' ? (/^(shortly|soon|just|right|long|immediately|only|ago|one|two|three|four|five|six|minutes|hours|days|weeks|years)$/.test(x) && /^(before|after|until)$/.test(y)) || (/^(times|once|twice)$/.test(x) && /^(a|an|each|every|per)$/.test(y)) || (/^(away|apart|together|along|instead|because|due|close|next|back)$/.test(x) && b.kind === 'P')
			: l === 'fa' ? /(تر|تری|بیشتر|کمتر|بهتر)$/.test(x) && y === 'از'
			: /^(بالقرب|بعيدا|بعيدًا|قريبا|بدلا|بدلًا|فضلا|خوفا|بحثا|بناء)$/.test(bare(x)) && /^(من|عن|على)$/.test(y);
		if (!one) continue;
		units.splice(i, 2, { kind: phraseKind(a, b), at: [...a.at, ...b.at] });
		i--;
	}
	// Quotation marks go with what they stand around; a quotation that is more than one part stays as it is.
	const QUOTE = /^["«»“”]$/;
	const quotes = inner.filter((p) => QUOTE.test(T[p - 1].t));
	if (quotes.length % 2) return 'more than one sentence';
	for (let i = 0; i < quotes.length; i += 2) {
		const [a, b] = [quotes[i], quotes[i + 1]];
		const u = units.find((x) => x.at.includes(a + 1) && x.at.includes(b - 1));
		if (!u) return 'more than one sentence';
		u.at = sorted([...new Set([...u.at, a, b])]);
	}
	if (quotes.length && !units.every((x) => runs(x.at))) return 'parts inside each other';
	const all = sorted(units.flatMap((u) => u.at));
	const free = inner.filter((p) => !all.includes(p));
	if (all.length + free.length + end.length !== n) return 'words left over';
	const asks = low.some((w, i) => ASKS[l].has(l === 'ar' ? bare(w) : w) && (i === 0 || l === 'fa' || (i === 1 && ['a', 'di', 'da', 'con', 'per', 'in', 'e', 'ma'].includes(low[0]))));
	const marked = end.some((e) => /[?؟]/.test(T[e - 1].t));
	return { units, root: r, nominal, end, signs: free, question: marked ? l === 'en' || asks : asks && (l === 'en' || l === 'it') && ['dove', "dov'", 'quando', 'perché', 'come', 'quanto', 'chi'].includes(low[0]) };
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

/** The other orders of a sentence, or what keeps it from having any. */
export function orders(c: Cut, T: Read[], l: Lang, know: Knowledge): NewOrder[] | Held {
	// Commas at the edge of a part stay out of it.
	const u: Unit[] = c.units.map((x) => {
		const at = [...x.at];
		while (at.length && COMMA.test(T[at[0] - 1].t)) at.shift();
		while (at.length && COMMA.test(T[at.at(-1)! - 1].t)) at.pop();
		return { ...x, at };
	});
	if (u.some((x) => !x.at.length)) return 'comma inside';
	c.units = u;
	const r = rules(c, u, T, l, know);
	if (typeof r === 'string') return r;
	let left = r;
	if (l === 'fa') {
		// "به پلیس او" would be "to his police": no pronoun right after the noun of a phrase.
		const of = (p: number) => T[p - 1].pos === 'PRON' && /^(من|تو|او|وی|ما|شما|آنها|آن\u200cها|ایشان)$/.test(T[p - 1].t);
		left = r.filter((q) => q.at.every((x, i) => !i || !of(x[0]) || u.every((y) => y.kind !== 'P' || y.at.at(-1) !== q.at[i - 1].at(-1))));
		if (!left.length) return 'nothing can move';
		const ties = u.flatMap((x, i) => (i + 1 < u.length && know.tied?.(T[x.at.at(-1)! - 1].t, T[u[i + 1].at[0] - 1].t) ? [[x.at.at(-1)!, u[i + 1].at[0]]] : []));
		left = left.filter((q) => {
			const flat = q.at.flat();
			return ties.every(([a, b]) => flat.indexOf(b) === flat.indexOf(a) + 1);
		});
		if (!left.length) return 'words that belong together';
	}
	// "ويستطيع الجميع": the "and" written onto the first word goes to whatever comes first.
	const one = T[0].t;
	if (l === 'ar' && /^و..../.test(one) && know.forms && know.forms.has(one, 'conj') > 0.5)
		for (const q of left) {
			const p = q.at.flat()[0];
			if (p !== 1) q.change = { ...q.change, 1: (q.change?.[1] ?? one).slice(1), [p]: `و${q.change?.[p] ?? T[p - 1].t}` };
		}
	return [...left.filter((q) => q.usual), ...left.filter((q) => !q.usual)].slice(0, MOST);
}

/** Something the rules can put in a place: a part by its number, or pieces of one. */
type Bit = number | number[];

function rules(c: Cut, u: Unit[], T: Read[], l: Lang, know: Knowledge): NewOrder[] | Held {
	const n = u.length;
	if (c.question && l === 'en') return 'question';
	if (n < 2) return 'one part only';
	if (n > 8) return 'too many parts';
	const kinds = u.map((x) => x.kind);
	const count = (k: Unit['kind']) => kinds.filter((x) => x === k).length;
	if (count('S') > 1 || count('O') > 1 || count('V') !== 1 || count('K') > 1 || count('X') > 1) return 'unusual parts';
	if (count('C') > 1) return 'clause inside';
	const at = (k: Unit['kind']) => kinds.indexOf(k);
	const [Q, X, C, V, K] = [at('Q'), at('X'), at('C'), at('V'), at('K')];
	let [S, O] = [at('S'), at('O')];
	if (Q > 0 || (X >= 0 && X !== n - 1)) return 'unusual parts';
	const words = (x: Unit) => x.at.map((p) => T[p - 1].t);
	const lower = (x: Unit) => words(x).map((w) => w.toLowerCase());
	const headOf = (x: Unit) => x.at.find((p) => !x.at.includes(T[p - 1].head)) ?? x.at[0];
	const sure = (x: Unit) => Math.min(...x.at.filter((p) => !x.at.includes(T[p - 1].head)).map((p) => T[p - 1].sure));
	const least = l === 'en' || l === 'it' ? 0.55 : 0.5;
	// A clause that stays last need not be known well: only where it begins matters.
	if (u.some((x) => sure(x) < (x.kind === 'C' || x.kind === 'X' ? 0.35 : x.kind === 'V' ? 0.45 : least))) return 'not sure of the grammar';
	if (u.some((x) => x.at.length > 9 && !'CXA'.includes(x.kind))) return 'a part is too long';
	if (S >= 0 && ['VERB', 'AUX', 'ADV', 'ADP'].includes(T[headOf(u[S]) - 1].pos) && !(l === 'ar' && T[headOf(u[S]) - 1].pos === 'VERB' && u[S].at.length === 1 && T[headOf(u[S]) - 1].t.startsWith('ال'))) return 'not sure of the subject';
	if (S >= 0 && u[S].at.length === 1 && TIME[l].has(T[u[S].at[0] - 1].t.toLowerCase())) return 'not sure of the subject';
	if (l === 'fa' && u.some((x) => x.kind === 'P' && ['مورد', 'تحت'].includes(words(x)[0]))) return 'fixed expression';
	if (l === 'fa' && u.some((x) => (x.kind === 'P' || x.kind === 'T') && FA_LINKERS.has(plain(words(x)[0])))) return 'linking word';
	const A = u.flatMap((x, i) => (x.kind === 'A' ? [i] : []));
	const M = u.flatMap((x, i) => (x.kind === 'P' || x.kind === 'T' ? [i] : []));
	const kind = new Map(M.map((i) => [i, phrase(u[i], T, l)]));
	const moves = (i: number) => kind.get(i) !== 'other';
	const s_ = S >= 0 ? [S] : [];
	const o_ = O >= 0 ? [O] : [];
	const k_ = K >= 0 ? [K] : [];
	const c_ = C >= 0 ? [C] : [];
	const verb = lower(u[V]);
	const own = u.flatMap((x) => x.at);
	const out: NewOrder[] = [];
	/** `o` without the parts that never move: what only asks goes first, a second sentence last. */
	const add = (o: Bit[], name: string, usual: boolean, more: { commas?: number[]; change?: Record<number, string> } = {}) => {
		const list = [...(Q >= 0 ? [Q] : []), ...o, ...(X >= 0 ? [X] : [])].map((b) => (typeof b === 'number' ? u[b].at : b)).filter((b) => b.length);
		const flat = list.flat();
		if (flat.length !== own.length || new Set(flat).size !== own.length) return;
		const same = (q: number[]) => flat.every((p, i) => p === q[i]);
		if (same(own) || out.some((q) => same(q.at.flat()))) return;
		const shift = Q >= 0 ? 1 : 0;
		const commas = (more.commas ?? []).map((i) => i + shift);
		// Between a clause and what follows it, and before a second sentence that had one.
		if (X >= 0 && X_COMMA) commas.push(list.length - 1);
		out.push({ at: list, name, usual, commas, ...(more.change ? { change: more.change } : {}) });
	};
	const X_COMMA = X >= 0 && c.units[X].at[0] > 1 && T.some((w, i) => COMMA.test(w.t) && (i + 1 === u[X].at[0] - 1 || i + 1 === u[X].at[0]));
	const but = (list: number[], ...i: number[]) => list.filter((j) => !i.includes(j));
	if (c.question) {
		// "Dove abita Tom?", "Tom dove abita?": who it is about goes in front of the question, or after it.
		const q = u.findIndex((x) => x.at.some((p) => ASKS[l].has(l === 'ar' ? bare(T[p - 1].t) : T[p - 1].t.toLowerCase())));
		if (q < 0 || X >= 0 || Q >= 0 || C >= 0 || A.length || S < 0 || q === S || (l !== 'fa' && !c.nominal && O >= 0 && q !== O)) return 'question';
		const all = u.map((_, i) => i);
		const t = M.filter((i) => i !== q && kind.get(i) === 'time');
		const person = u[S].at.length === 1 && T[u[S].at[0] - 1].pos === 'PRON';
		if (l === 'fa') {
			if (c.nominal && q === V) return 'question';
			for (const i of t) add(i < S ? [S, i, ...but(all, S, i)] : [i, ...but(all, i)], i < S ? 'subject first' : 'time first', true);
			if (S === 0 && V === n - 1 && u[S].at.length <= 4) add([...but(all, S), S], 'subject after the verb', false);
		} else if (!person && definite(T, u[S].at)) {
			if (q === 0 && S > V) add([S, ...but(all, S)], 'who it is about first', l === 'it');
			else if (S === 0 && q === 1 && l === 'it' && V === 2) add([q, V, S, ...all.slice(3)], 'who it is about last', true);
		}
		return out.length ? out : 'question';
	}

	// "Please" stands at either end.
	const polite = M.find((i) => POLITE[l].has(lower(u[i]).join(' ')));
	if (polite !== undefined && X < 0) {
		const r = u.map((_, i) => i).filter((i) => i !== Q);
		if (polite === r[0]) add([...but(r, polite), polite], 'please last', true, { commas: [r.length - 1] });
		else if (polite === r.at(-1)) add([polite, ...but(r, polite)], 'please first', true, { commas: [1] });
		return out.length ? out : 'nothing can move';
	}

	// A clause of when, if or why goes to the other end of the sentence; the rest keeps its order.
	const rest = u.map((_, i) => i).filter((i) => i !== Q && i !== X);
	if (A.length > 1) return 'two clauses';
	if (A.length === 1) {
		const a = A[0];
		const w = lower(u[a]).map(bare);
		const only = ONLY_AFTER[l].has(w[0]) || (l === 'en' && w[0] === 'to' && verb.some((x) => /^(go|goes|went|come|came|used|want|try|tried|need|have|has|had)$/.test(x)));
		if (a !== rest[0] && a !== rest.at(-1)) return 'clause inside';
		if (X >= 0) return 'clause inside';
		if (a === rest[0]) {
			if (l === 'fa' && w[0] === 'اگر') add([...but(rest, a), a], 'clause last', false);
			else if (!(l === 'ar' && (w[0] === 'كلما' || w[0] === 'لما' || w[0] === 'إذا'))) add([...but(rest, a), a], 'clause last', true, l === 'it' && /(ando|endo)$/.test(w[0]) ? { commas: [rest.length - 1] } : {});
		} else if (!only) add([a, ...but(rest, a)], 'clause first', !(w[0] === 'to' || w[0] === 'per'), { commas: l === 'ar' ? [] : [1] });
		// Then the rules for the rest, with the clause where it stands.
		const inner = rest.length > 2 ? rules({ ...c, units: but(rest, a).map((i) => u[i]) }, but(rest, a).map((i) => u[i]), T, l, { ...know, part: true }) : [];
		if (typeof inner !== 'string')
			for (const q of inner) {
				if (q.commas.length || q.name === 'front') continue;
				const list = a === rest[0] ? [u[a].at, ...q.at] : [...q.at, u[a].at];
				out.push({ ...q, at: Q >= 0 ? [u[Q].at, ...list] : list, commas: a === rest[0] && l !== 'ar' ? [Q >= 0 ? 2 : 1] : [] });
			}
		return out.length ? out : 'nothing can move';
	}
	if (C >= 0 && u.some((_, i) => i > C && i !== X)) return 'clause inside';

	if (l === 'en') {
		if (S < 0) return know.command === undefined ? 'no subject' : 'no subject';
		if (S > V) {
			// "There is glass on the wall": the place can open it.
			if (verb[0] !== 'there' || C >= 0 || M.some((i) => i < V)) return 'turned order';
			const [what, where] = tail(u[S], T, l);
			if (where.length) add([where, V, what, ...M.filter((i) => i > S)], 'place first', true);
			for (const i of M) if (i === n - 1 && (kind.get(i) === 'place' || kind.get(i) === 'time')) add([i, ...but(rest, i)], kind.get(i) === 'time' ? 'time first' : 'place first', true);
			return out.length ? out : 'nothing can move';
		}
		if (O >= 0 && M.some((i) => V < i && i < O)) return 'unusual parts';
		const early = M.filter((i) => i < S);
		const mid = M.filter((i) => S < i && i < V);
		const late = M.filter((i) => i > V);
		const core = [S, ...mid, V, ...o_];
		const pronoun = u[S].at.length === 1 && T[u[S].at[0] - 1].pos === 'PRON';
		// "from the 8th to the 12th": one stretch of time in two phrases.
		const after = late.find((i) => O >= 0 && i === O + 1 && u[i].at.length === 1 && T[u[i].at[0] - 1].role === 'compound');
		if (after !== undefined) {
			if (T[headOf(u[O]) - 1].pos !== 'PRON' && C < 0) add([...early, S, ...mid, V, after, O, ...but(late, after)], 'small word on the other side', true);
			const whole = but(late, after);
			for (const i of whole) if (kind.get(i) === 'time' && !early.length) add([i, ...core, after, ...but(whole, i), ...c_], 'time first', true);
			for (const i of early) if (kind.get(i) === 'time' && C < 0) add([...but(early, i), ...core, after, ...whole, i], 'time last', true);
			return out.length ? out : 'nothing can move';
		}
		const stretch = late.some((i) => lower(u[i])[0] === 'from') && late.some((i) => lower(u[i])[0] === 'to');
		for (const i of early) if (closes(u[i], T, l) && C < 0 && !late.length) add([...but(early, i), ...core, i], 'phrase last', true);
		// "Turn off the light", "turn the light off": a short word of the verb goes on either side of a noun.
		const small = u[V].at.at(-1)!;
		if (O >= 0 && u[V].at.length > 1 && !c.nominal && T[small - 1].role === 'compound' && T[small - 1].head === c.root && /^(up|down|off|out|away|back|over|on|in)$/.test(T[small - 1].t.toLowerCase()) && T[headOf(u[O]) - 1].pos !== 'PRON' && u[O].at.length <= 5) {
			const [front, tailEnd] = [u[V].at.slice(0, -1), [small]];
			const object = small < u[O].at[0] ? [front, O, tailEnd] : [front, tailEnd, O];
			add([...early, S, ...mid, ...object, ...late, ...c_], 'small word on the other side', true);
		}
		// "He slowly opened the door": an adverb of manner has three places.
		for (const i of mid) {
			const w = lower(u[i]);
			if (w.length > 1) continue;
			if (often.en.has(w[0]) || SAYS.test(w[0])) add([i, ...early, S, ...but(mid, i), V, ...o_, ...late, ...c_], 'adverb first', true);
			else if (/ly$/.test(w[0]) && !NOT_MANNER.test(w[0])) {
				if (!C && C < 0 && !late.length) add([...early, S, ...but(mid, i), V, ...o_, i], 'adverb last', true);
				else if (C < 0) add([...early, S, ...but(mid, i), V, ...o_, i, ...late], 'adverb last', true);
				if (!SAYS_TOO.test(w[0])) add([i, ...early, S, ...but(mid, i), V, ...o_, ...late, ...c_], 'adverb first', false, { commas: [1] });
			}
		}
		for (const i of late) {
			const w = lower(u[i]);
			if (u[i].kind === 'T' && w.length === 1 && /ly$/.test(w[0]) && !NOT_MANNER.test(w[0]) && C < 0 && !c.nominal && !verb.some((x) => /^(treat|behav|dress|suit|act|speak|spoke)/.test(x))) {
				if (verb.length === 1) add([...early, S, ...mid, i, V, ...o_, ...but(late, i)], 'adverb before the verb', true);
				if (!SAYS_TOO.test(w[0]) && !early.length) add([i, ...early, ...core, ...but(late, i)], 'adverb first', false, { commas: [1] });
			}
			if (stretch || C >= 0) continue;
			const last = i === late.at(-1);
			if (kind.get(i) === 'time' || (kind.get(i) === 'adverb' && !['there', 'here'].includes(w[0]))) add([i, ...early, ...core, ...but(late, i)], 'time first', true);
			if (!last || c.nominal || early.length || sure(u[i]) < 0.7) continue;
			const own_ = u[i].at.some((p) => ['me', 'him', 'her', 'it', 'us', 'them', 'you', 'myself', 'himself', 'herself'].includes(T[p - 1].t.toLowerCase())) && u[i].at.length < 3;
			if (kind.get(i) === 'place' && !own_ && !verb.some((x) => NEEDS_PLACE.has(x)) && (O >= 0 || (w[0] !== 'on' && !verb.some((x) => TAKES_IN.test(x))))) add([i, ...early, ...core, ...but(late, i)], 'place first', false, { commas: [1] });
			if (kind.get(i) === 'place' && late.length === 1 && O < 0 && !early.length && !mid.length && !pronoun && verb.length === 1 && STANDS.has(verb[0])) add([i, V, S], 'turned round', false);
			if (kind.get(i) === 'other' && u[i].kind === 'P' && OPENS.has(w[0]) && O >= 0 && !own_ && !verb.some((x) => NEEDS_PLACE.has(x))) add([i, ...early, ...core, ...but(late, i)], 'phrase first', false, { commas: [1] });
		}
		if (C >= 0) {
			// "I think he is late": what is thought can come first when no "that" opens it.
			const w = lower(u[C]);
			if (!early.length && !mid.length && !late.length && O < 0 && verb.length === 1 && /^(think|believe|guess|suppose|hope|imagine|fear|bet|said|says|heard|hear)$/.test(verb[0]) && !['that', 'to', 'of', 'what', 'who', 'how', 'why', 'where', 'when', 'whether', 'if'].includes(w[0]) && u[C].at.some((p) => T[p - 1].role === 'nsubj')) add([C, S, V], 'said after', false, { commas: [1] });
		} else for (const i of early) if (kind.get(i) === 'time' || kind.get(i) === 'place') add([...but(early, i), ...core, ...late, i], 'time last', true);
		if (c.nominal && C < 0 && !pronoun && !early.length && !mid.length && !late.length) {
			// "The cat is under the table": what stands somewhere can come last.
			const [be, where] = [u[V].at.slice(0, 1), u[V].at.slice(1)];
			if (['is', 'are', 'was', 'were'].includes(verb[0]) && PLACE_BY.en.has(verb[1]) && ['NOUN', 'PROPN'].includes(T[c.root - 1].pos) && where.length <= 6 && definite(T, u[S].at) && !FIGURE.has(T[c.root - 1].t.toLowerCase())) add([where, be, S], 'turned round', false);
		}
	} else if (l === 'it') {
		// "Mi piace il ritmo": what pleases is the subject, whatever the reader called it.
		if (S < 0 && O >= 0 && verb.some((w) => PLEASES.test(w))) [S, O, s_[0], o_.length] = [O, -1, O, 0];
		const comes = verb.some((w) => COMES.test(w)) && !verb.some((w) => BESIDE.has(w) && !['si', 'mi', 'ti', 'ci', 'gli', 'le', 'vi'].includes(w));
		const there = verb.some((w) => /^c['’]$|^ci$|^v['’]$/.test(w)) && verb.some((w) => /^(è|era|erano|sono|sarà|saranno|fu|furono|essere|essercene)$/.test(w));
		if (there && (S > V || O > V)) {
			const what = S > V ? S : O;
			const [thing, where] = tail(u[what], T, l);
			const late = M.filter((i) => i > V);
			if (C < 0 && where.length && !M.length) add([where, V, thing], 'place first', true);
			for (const i of late) if (C < 0 && moves(i)) add([i, ...but(rest, i)], 'front', true);
			for (const i of M) if (i < V && C < 0 && moves(i)) add([...but(rest, i), i], 'time last', true);
			return out.length ? out : 'nothing can move';
		}
		const first = S >= 0 ? Math.min(S, V) : V;
		const early = M.filter((i) => i < first);
		const mid = M.filter((i) => i > V && O > V && i < O);
		const late = M.filter((i) => i > V && !mid.includes(i) && (S < 0 || i > S || S > V));
		if (M.length !== early.length + late.length + mid.length) return 'adverb inside';
		if (O >= 0 && O < V) return 'object first';
		// "una volta al mese" is one time.
		if (late.some((i, a) => /^volt[ae]$/.test(words(u[i]).at(-1)!) && late[a + 1] === i + 1)) return 'words that belong together';
		if (S > V && !comes && !c.nominal && C < 0 && O >= 0) return 'subject or object after the verb';
		const s0 = S >= 0 ? lower(u[S])[0] : '';
		const vague = ['che', 'niente', 'nessuno', 'nessuna', 'tutto', 'qualcuno', 'qualcosa', 'chi', 'chiunque', 'ciò'].includes(s0);
		if (vague && S > V) return 'unusual parts';
		const pronoun = S >= 0 && u[S].at.length === 1 && T[u[S].at[0] - 1].pos === 'PRON';
		const some = ['alcuni', 'alcune', 'un', 'una', "un'", 'un’', 'uno', 'qualche', 'ogni', 'molti', 'molte', 'pochi', 'poche', 'tutti', 'tutte', 'dei', 'degli', 'delle', 'del', 'della', 'nessun', "nessun'"].includes(s0);
		const stay = (i: number) => /^(solo|soltanto|anche|davvero|molto|troppo|proprio|quasi|appena|bene|male|meglio|peggio|così|tanto|assai|poco|insieme|via|su|giù)$/.test(lower(u[i])[0]);
		const opens = (i: number) => moves(i) || (u[i].kind === 'P' && C < 0 && !(c.nominal && T[c.root - 1].pos === 'ADJ') && !u[i].at.some((p) => ['VERB', 'AUX'].includes(T[p - 1].pos) || /..[aei]r(e|mi|ti|ci|vi|lo|la|li|le|si)$/.test(T[p - 1].t)) && /^(da|dal|dalla|dallo|dall['’]|dai|dagli|dalle|con|per|a|ad|al|allo|alla|all['’]|ai|agli|alle|senza|tra|fra|contro|attraverso|secondo|verso)$/.test(lower(u[i])[0]) && !(u[i].at.length === 2 && T[u[i].at[1] - 1].pos === 'PRON' && !/^(a|ad|con|per)$/.test(lower(u[i])[0])));
		const core = [...s_, V, ...mid, ...o_];
		// "È difficile capirlo": what is judged can open the sentence.
		if (c.nominal && S < 0 && C >= 0 && C > V && !M.length && ['ADJ', 'NOUN'].includes(T[c.root - 1].pos) && /^(è|era|sarà|sarebbe|non|fu)$/.test(verb[0]) && /..[aei]r(e|mi|ti|ci|vi|lo|la|li|le|si|ne)$/.test(lower(u[C])[0])) add([C, V], 'what is judged first', true);
		add([...early, ...core, ...late, ...c_], 'subject first', true);
		for (const i of early) if (closes(u[i], T, l) && C < 0 && !late.length) add([...but(early, i), ...core, i], 'phrase last', true);
		for (const i of [...mid, ...late])
			if (opens(i) && !stay(i) && !(C >= 0 && !moves(i))) !early.length && add([i, ...early, ...but(core, i), ...but(late, i), ...c_], 'front', moves(i) && kind.get(i) !== 'place');
		for (const i of early) if (moves(i) && C < 0) add([...but(early, i), ...core, ...late, i], 'time last', true);
		// What is done and where, when or to whom: either can come first.
		if (O >= 0 && C < 0) {
			const bareObject = u[O].at.length === 1 && T[u[O].at[0] - 1].pos === 'NOUN';
			const near = mid.length ? mid.at(-1)! : late[0];
			if (near !== undefined && !stay(near) && !bareObject && !['di', 'del', 'della', 'dei', 'delle', 'degli', "dell'", 'dello', 'come'].includes(lower(u[near])[0]) && !u[O].at.some((p) => T[p - 1].pos === 'PRON' && u[O].at.length === 1)) {
				const light = u[near].at.length <= u[O].at.length;
				if (mid.length) add([...early, ...s_, V, ...but(mid, near), O, near, ...late], 'phrase after the object', true);
				else if (light || moves(near)) add([...early, ...s_, V, near, O, ...but(late, near)], 'phrase before the object', light);
			}
		}
		if (late.length === 2 && C < 0 && !late.some(stay) && late.some(moves) && !late.some((i) => /^(di|del|della|dei|come|fronte)$/.test(lower(u[i])[0]) || lower(u[i]).at(-1) === 'fronte')) add([...early, ...core, late[1], late[0]], 'phrases change places', true);
		if (S >= 0 && !vague) {
			if (!c.nominal && O < 0 && !pronoun && C < 0) {
				if (!mid.length && late.every((i) => kind.get(i) === 'time')) add([...early, V, S, ...late], 'subject after the verb', comes);
				for (const i of late) if (moves(i) && late.length === 1 && !early.length) add([i, V, S], 'subject after the verb', comes);
			}
			// "È un attore, Tom": who it is about is said again at the end.
			const second = u[V].at.some((p) => T[p - 1].role === 'conj' && !['ADJ', 'NOUN', 'PROPN'].includes(T[p - 1].pos));
			if (X < 0 && !some && !early.length && !second && (c.nominal || !comes || O >= 0 || late.length || C >= 0)) add([V, ...mid, ...o_, ...late, ...c_, S], 'subject last, after a comma', false, { commas: [1 + mid.length + o_.length + late.length + c_.length] });
		}
		// "Il libro l'ho letto": the object in front, and a small pronoun for it beside the verb.
		if (O >= 0 && C < 0 && !early.length && !know.command && (S < 0 || S < V) && !vague) {
			const with_ = pronounFor(u[O], u[V], T);
			if (with_) {
				if (S >= 0 && !pronoun) add([O, V, S, ...mid, ...late], 'object first', false, { change: with_ });
				if (S >= 0) add([O, S, V, ...mid, ...late], 'object first', false, { change: with_, commas: [1] });
				else add([O, V, ...mid, ...late], 'object first', false, { change: with_ });
			}
		}
	} else if (l === 'fa') {
		if (u[V].at.some((p) => T[p - 1].t === 'که')) return 'clause inside';
		const after = u.flatMap((x, i) => (i > V && i !== X && i !== C ? [i] : []));
		if (after.some((i) => u[i].kind !== 'P')) return 'verb not last';
		if (u.some((x) => words(x).join(' ').includes('به نظر'))) return 'fixed expression';
		const ra = O >= 0 && words(u[O]).some((w) => w.endsWith('را'));
		const time = M.filter((i) => kind.get(i) === 'time' || kind.get(i) === 'adverb');
		// "پانصد سال قدمت دارند": a measure, not a time.
		if (/^(قدمت|طول|عمر|سن)$/.test(verb[0]) && time.includes(V - 1)) return 'fixed expression';
		const more = M.filter((i) => !time.includes(i));
		const stay = (i: number) => /^(خیلی|فقط|بسیار|هم|حتی|کاملا|کاملاً|واقعا|واقعاً|دیگر|هنوز|تنها|بیشتر|کمتر|خوب|بد|زیاد|باز|دوباره|اصلا|اصلاً|هرگز|هیچ‌وقت|هیچگاه|تقریبا|تقریباً|نسبتا|نسبتاً)$/.test(words(u[i])[0]) && u[i].at.length === 1 || (u[i].at.length === 1 && i === V - 1 && ['ADJ', 'NOUN'].includes(T[u[i].at[0] - 1].pos));
		if (time.concat(more).some((i) => stay(i) && i !== V - 1 && i !== V - 1 - (K >= 0 ? 1 : 0)) && M.length > 1) return 'adverb inside';
		const [held, free] = [more.filter(stay), more.filter((i) => !stay(i))];
		// "به دنیا آمد": a bare noun with its preposition, right before the verb, is part of the verb.
		const idiom = (i: number) => u[i].kind === 'P' && u[i].at.length === 2 && T[u[i].at[1] - 1].pos === 'NOUN' && i === V - 1 && kind.get(i) === 'other' && !['NOUN', 'PROPN'].includes(know.says?.(u[i].at[1]) ?? '');
		if (c.nominal) {
			for (const i of [...time, ...free.filter((j) => kind.get(j) === 'place')]) {
				const r = but(M, i);
				add([i, ...s_, ...r, V, ...c_], 'time first', true);
				if (S >= 0) add([S, i, ...r, V, ...c_], 'subject first', true);
			}
			for (const i of free) if (kind.get(i) === 'other' && S >= 0 && C < 0 && T[c.root - 1].pos === 'ADJ') add([i, S, ...but(M, i), V], 'front', false);
		} else {
			const inner = ra ? [...o_, ...free] : [...free, ...o_];
			const v = [...held, V];
			add([...time, ...s_, ...k_, ...inner, ...v, ...c_], time.length ? 'time first' : 'verb last', true);
			if (K >= 0 && (ra || free.length)) add([...time, ...s_, ...inner.slice(0, 1), K, ...inner.slice(1), ...v, ...c_], 'parts change places', true);
			if (time.length && S >= 0) add([S, ...time, ...k_, ...inner, ...v, ...c_], 'subject first', true);
			if (ra && free.length) add([...time, ...s_, ...k_, ...free, O, ...v, ...c_], 'object next to the verb', true);
			if (S >= 0) {
				if (ra) add([O, S, ...time, ...k_, ...free, ...v, ...c_], 'front', false);
				if (O < 0 || ra) for (const i of free) if (!idiom(i)) add([i, ...time, S, ...k_, ...but(inner, i), ...v, ...c_], 'front', kind.get(i) === 'place');
			}
			const goal = free.filter((i) => words(u[i])[0] === 'به');
			if (C < 0 && goal.length === 1 && verb.some((w) => FA_GOES.some((g) => w.replaceAll('می\u200c', '').replaceAll('نمی\u200c', '').startsWith(g))) && !idiom(goal[0])) add([...time, ...s_, ...k_, ...but(inner, goal[0]), ...held, V, goal[0]], 'goal after the verb', false);
			// In speech a phrase can also follow other verbs.
			else if (C < 0 && free.length === 1 && !idiom(free[0]) && !/^(به (طور|حالت|ندرت|آرامی|سرعت|شدت|راحتی|سختی|زودی|عنوان|صورت)|با هم)/.test(words(u[free[0]]).join(' ')) && ['از', 'با', 'در', 'برای', 'به'].includes(words(u[free[0]])[0]) && u[free[0]].at.length >= 2) add([...time, ...s_, ...k_, ...but(inner, free[0]), ...held, V, free[0]], 'phrase after the verb', false);
		}
		// "خیلی مهربان است این مرد": who it is about follows, above all in speech.
		if (S >= 0 && C < 0 && X < 0 && !know.part && !after.length && u[S].at.length <= 4 && (T[headOf(u[S]) - 1].pos === 'PROPN' || (T[headOf(u[S]) - 1].pos === 'PRON' && !['آن', 'این'].includes(words(u[S])[0])) || ['این', 'آن'].includes(words(u[S])[0]))) add([...but(rest, S), S], 'subject after the verb', false);
	} else {
		const F = know.forms;
		if (!F) return 'the forms are missing';
		const first = T[0].t;
		if (['إن', 'أن', 'إنّ', 'أنّ', 'لكن', 'لأن', 'إذا', 'لو', 'كأن', 'لعل', 'ليت'].includes(first) || /^(إن|لكن|فإن|لأن|لعل)(ه|ها|هم|ني|نا|ك|كم|ي)$/.test(first)) return 'an opening word that fixes the order';
		const all = T.map((w) => bare(w.t));
		if (all.slice(0, -1).some((w, i) => ['دائما', 'عادة', 'غالبا', 'كثيرا', 'قلما', 'أحيانا', 'نادرا'].includes(w) && all[i + 1] === 'ما')) return 'fixed expression';
		if (all.some((w) => w === 'إلا' || w === 'سوى') || (all[0] === 'ما' && T.at(-1)!.t === '!')) return 'fixed expression';
		const main = bare(T[c.root - 1].t);
		const verbal = !c.nominal;
		if (verbal && (F.has(main, 'known') ? F.has(main, 'V') < 0.1 : T[c.root - 1].surePos < 0.9)) return 'not sure of the verb';
		if (all.some((w) => ['هناك', 'ثمة', 'هنالك'].includes(w)) && all.some((w) => /^(كان|كانت|ليس|ليست|يكون|لم|لا)$/.test(w))) return 'there is';
		if (['هناك', 'ثمة', 'ليس', 'ليست', 'لدى', 'عند'].includes(bare(words(u[V])[0]))) return 'there is';
		const names = (x: Unit) => x.at.filter((p) => T[p - 1].pos === 'PROPN').length > 1;
		if (S >= 0 && V < S && names(u[S]) && !words(u[S]).some((w) => w === 'و' || w === 'أو') && O < 0 && C < 0) return 'two names together';
		if (O >= 0 && S < 0 && names(u[O])) return 'two names together';
		// "فاضل الأكل": a name and the next part read as one.
		if (S >= 0 && u[S].at.length > 1 && u[S].at.length < 4 && know.says?.(headOf(u[S])) === 'PROPN' && !u[S].at.some((p) => ['و', 'أو'].includes(T[p - 1].t) || /^و/.test(T[p - 1].t)) && u[S].at.some((p) => p > headOf(u[S]) && know.says?.(p) !== 'PROPN')) return 'two names together';
		// A verb inside the subject: two verbs in a row, or a slip.
		if (S >= 0 && F.has(words(u[S])[0], 'V') > 0.9 && T[u[S].at[0] - 1].pos !== 'PROPN' && F.has(words(u[S])[0], 'N') < 0.1) return 'not sure of the subject';
		if (S >= 0 && (T[u[S].at.at(-1)! - 1].pos === 'NUM' || ['هو', 'هي', 'هم'].includes(words(u[S]).at(-1)!)) && u[S].at.length > 1) return 'not sure of the subject';
		if (S >= 0 && /^ل/.test(words(u[S])[0]) && (!F.has(words(u[S])[0], 'known') || F.has(words(u[S])[0], 'prep') > 0.3) && !/^(ليلى|ليلة|لجنة|لغة|لون|لحم|لندن|لبنان|ليبيا|لاعب|لص)/.test(words(u[S])[0])) return 'not sure of the subject';
		// "لا يمكنه زيري": the pronoun on the verb stands for who was named before it.
		if (verbal && S >= 0 && S < V && F.has(main, 'objpron') > 0.4) return 'the verb would change its form';
		const mid = M.filter((i) => O >= 0 && i > V && i < O && (S < 0 || i > S || S < V));
		const late = M.filter((i) => !mid.includes(i) && (i > V || (S >= 0 && i > S)));
		const early = M.filter((i) => !late.includes(i) && !mid.includes(i));
		const person = S >= 0 && u[S].at.length === 1 && T[u[S].at[0] - 1].pos === 'PRON';
		const o_ = O >= 0 ? [...mid, O] : mid;
		const sh = S >= 0 ? headOf(u[S]) : 0;
		const known = S >= 0 && (definite(T, u[S].at) || know.says?.(sh) === 'PROPN');
		const many =
			S >= 0 &&
			(u[S].at.some((p) => ['و', 'أو'].includes(T[p - 1].t) || T[p - 1].role === 'conj') || F.has(T[sh - 1].t, 'p') > 0.4 || F.has(T[sh - 1].t, 'd') > 0.4 || (/(ون|ين|ان|ات)$/.test(T[sh - 1].t) && F.has(T[sh - 1].t, 's') < 0.5));
		// "لقد" opens the verb: nothing stands before it.
		const sealed = verb.some((w) => bare(w) === 'لقد');
		const far = (i: number) => u[i].kind === 'P' && kind.get(i) === 'other' && u[i].at.length <= 5 && !u[i].at.some((p) => ['acl', 'advcl', 'ccomp'].includes(T[p - 1].role)) && (/^(إلى|من|على|عن|مع)$/.test(bare(words(u[i])[0])) ? definite(T, u[i].at.slice(1)) : /^(ل|ب)ال|^لل/.test(words(u[i])[0]));
		if (c.nominal || K >= 0) {
			if (S < 0) return 'no subject';
			if (K >= 0) {
				// "كان سامي يلعب": the helper first, or who it is about.
				if (many && K > S) return 'the verb would change its form';
				const head: Bit[] = K < S ? [K, S, V] : [S, K, V];
				if (!many || K < S) add([...early, K, S, V, ...o_, ...late, ...c_], 'verb first', true);
				if (known && !(many && K < S)) add([...early, S, K, V, ...o_, ...late, ...c_], 'subject first', true);
				for (const i of late) if (moves(i) && C < 0) add([i, ...early, ...head, ...o_, ...but(late, i)], 'front', kind.get(i) !== 'place' || true);
			} else {
				if (!known) return 'subject without "the"';
				const pp = ['NOUN', 'PROPN', 'PRON'].includes(T[c.root - 1].pos) && u[V].at.some((p) => T[p - 1].role === 'case' && T[p - 1].head === c.root);
				if (pp) add([...early, V, S, ...late, ...c_], 'place before the subject', false);
				for (const i of late) if (kind.get(i) === 'time' || kind.get(i) === 'adverb') add([i, ...early, S, V, ...but(late, i), ...c_], 'front', true);
				for (const i of early) if (kind.get(i) === 'time') add([...but(early, i), S, V, ...late, i, ...c_], 'time last', true);
			}
		} else {
			if (O >= 0 && O < V) return 'object first';
			// A plural subject changes the verb's ending when it crosses it.
			const verbFirst = S >= 0 && !person && !(many && S < V && /(وا|ون|ان|ين|ن|ا)$/.test(main));
			if (verbFirst) add([...early, V, S, ...o_, ...late, ...c_], 'verb first', true);
			if (S >= 0 && known && !(many && V < S) && !sealed) add([...early, S, V, ...o_, ...late, ...c_], 'subject first', true);
			const head = S < 0 ? [V, ...o_] : verbFirst && (V < S || !known) ? [V, S, ...o_] : [S, V, ...o_];
			if (S >= 0 && O >= 0 && verbFirst && definite(T, u[O].at) && clear(T, c.root, sh, headOf(u[O]), F)) add([...early, V, O, S, ...late, ...c_], 'object before the subject', false);
			const takesIn = /(فكر|رغب|شارك|نجح|فشل|استمر|تسبب|ساهم|بدأ|شرع|تردد)/.test(main);
			const goes = (i: number) => (moves(i) && !(takesIn && words(u[i])[0] === 'في')) || (far(i) && C < 0);
			if (!sealed && !early.length) for (const i of late) if (goes(i)) add([i, ...(verbFirst ? [V, S, ...o_] : head), ...but(late, i), ...c_], 'front', moves(i));
			for (const i of early) if (moves(i)) add([...but(early, i), ...head, ...late, i, ...c_], 'time last', true);
			if (S < 0) {
				add([...early, ...head, ...late, ...c_], 'verb first', true);
				if (O >= 0 && late.length && u[late[0]].at.length <= 2) add([...early, V, late[0], O, ...late.slice(1), ...c_], 'phrase before the object', false);
			} else if (verbFirst && O < 0 && late.length && u[late[0]].at.length <= 4 && C < 0 && (moves(late[0]) || far(late[0]))) add([...early, V, late[0], S, ...late.slice(1)], 'phrase before the subject', !known && u[S].at.length > 1);
			// "قرأ سامي أمس الكتاب": a time or a short phrase before a longer object.
			if (S >= 0 && V < S && verbFirst && O >= 0 && C < 0 && !early.length && !mid.length && late.length && u[late[0]].at.length <= u[O].at.length + (kind.get(late[0]) === 'time' ? 1 : 0) && (moves(late[0]) || far(late[0]))) add([V, S, late[0], O, ...late.slice(1)], 'phrase before the object', false);
			// "الكتاب قرأه سامي": the object in front, and its pronoun written onto the verb.
			if (O >= 0 && C < 0 && !early.length && !mid.length && !sealed && !person && !know.command && definite(T, u[O].at)) {
				const with_ = written(u[O], T, c.root, headOf(u[O]), F);
				if (with_) add([O, V, ...s_, ...late], 'object first', false, { change: with_ });
			}
		}
	}
	return out.length ? out : 'nothing can move';
}
/** Phrases in front that say why, with what or for whom: they can close the sentence too. */
const CLOSES: Record<Lang, RegExp> = { en: /^(because|due|despite|without|with|thanks|instead|according|in spite|as a|through)\b/, it: /^(per|a causa|con|senza|grazie|nonostante|secondo|da|dal|dalla|tra|fra|come|malgrado|oltre)\b/, ar: /^(بسبب|بفضل|رغم|بدون|من أجل|نتيجة)( |$)/, fa: /^(به خاطر|به دلیل|به علت|با وجود)( |$)/ };
const closes = (x: Unit, T: Read[], l: Lang) => x.kind === 'P' && x.at.length > 1 && CLOSES[l].test(x.at.map((p) => T[p - 1].t.toLowerCase()).join(' '));
/** English adverbs about the whole sentence. */
const SAYS = /^(probably|actually|obviously|certainly|clearly|apparently|fortunately|luckily|sadly|finally|suddenly|eventually|recently|surely|naturally|honestly|unfortunately)$/;
/** Put first, these speak of the speaker and no longer of what is done. */
const SAYS_TOO = /^(seriously|personally|frankly|strangely|curiously|literally|formally|technically|generally|normally|happily|hopefully|formerly|briefly|simply|basically)$/;
/** English verbs whose "in …" completes them. */
const TAKES_IN = /^(enroll?|enrol|turn|result|speciali|succe|fail|end|participat|trust|confid|invest|persist|consist|dress|cover)/;
/** English words in -ly that don't say how something is done. */
const NOT_MANNER = /^(only|really|hardly|barely|nearly|merely|simply|early|likely|family|friendly|daily|weekly|monthly|lovely|lonely|ugly|silly|fully|completely|totally|absolutely|scarcely|mostly|partly|highly|deeply|badly|utterly|extremely|possibly|probably|actually|obviously|certainly|clearly|apparently|sadly|finally|recently|surely|truly|supply|reply|fly|july|italy|exactly|equally|greatly|strongly|harshly|shortly|lately)$/;
/** "In good health", "on a diet": not places. */
const FIGURE = set('health diet trouble danger love time hurry mood way charge favor favour sale ruins person particular general fact fire strike vacation holiday duty business purpose order doubt debt pain shock fashion tears need control pieces list disadvantage advantage');

/** A noun with a place hung on its end, cut in two: "broken glass" + "on top of the wall". */
function tail(x: Unit, T: Read[], l: Lang): [number[], number[]] {
	const h = x.at.find((p) => !x.at.includes(T[p - 1].head));
	const k = x.at.find((p) => p > x.at[0] && PLACE_BY[l].has(T[p - 1].t.toLowerCase()) && T[p - 1].role === 'case' && T[T[p - 1].head - 1].head === h && ['nmod', 'obl'].includes(T[T[p - 1].head - 1].role));
	if (!k) return [x.at, []];
	const [a, b] = [x.at.filter((p) => p < k), x.at.filter((p) => p >= k)];
	// Everything after it has to hang on it.
	const top = T[k - 1].head;
	const under = (p: number): boolean => p === top || (x.at.includes(T[p - 1].head) && T[p - 1].head !== h && under(T[p - 1].head));
	return b.every((p) => p === top || under(p)) ? [a, b] : [x.at, []];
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

/**
 * Whether the English sentence, seen through the word links, contradicts what was read in the other
 * language: the main word, the subject, the object, and what each phrase hangs on. Arabic also needs
 * English to have an answer. Gives what differs, or null.
 */
export function differs(c: Cut, T: Read[], E: Read[], pairs: Pair[], l: Lang, know: Knowledge): string | null {
	const Y = carried(E, T, pairs, l);
	const r = c.root - 1;
	const b = borrowed(E, T, pairs, l);
	const er = E.findIndex((w) => !w.head);
	if (er < 0) return 'English gives no answer';
	// English says it with another main word ("fell in love", "si è innamorata"): then the reading itself has to be sure.
	const firm = (l === 'it' || l === 'fa') && c.units.every((u) => u.kind === 'C' || u.kind === 'X' || u.at.every((x) => u.at.includes(T[x - 1].head) || T[x - 1].sure > 0.85));
	if (Y[r].head > 0 && !['xcomp', 'ccomp'].includes(Y[r].role)) {
		if (!firm) return 'main word differs';
		return null;
	}
	const of = (k: Unit['kind']) => c.units.find((u) => u.kind === k);
	const verbal = !c.nominal && E[er].pos === 'VERB';
	if (verbal) {
		if (!b) {
			if (l === 'ar') return 'English gives no answer';
		} else {
			const head = (u: Unit | undefined) => (u ? (u.at.find((x) => T[x - 1].head === c.root) ?? 0) - 1 : -1);
			const s = head(of('S'));
			let o: number | 'on' | 'none' = of('O') ? head(of('O')) : 'none';
			if (l === 'ar' && o === 'none' && (know.forms?.has(T[r].t, 'objpron') ?? 0) > 0.3) o = 'on';
			const same = (x: number | string, y: number | string) => x === y || (typeof x === 'number' && typeof y === 'number' && c.units.some((u) => (u.kind === 'S' || u.kind === 'O') && u.at.includes(x + 1) && u.at.includes(y + 1)));
			if (b.s !== 'none' && !same(b.s, s)) return 'subject differs';
			if (l === 'ar' && b.s === 'none' && of('S')) return 'subject differs';
			if (typeof b.o === 'number' && !same(b.o, o) && !c.units.some((u) => 'PTVCA'.includes(u.kind) && u.at.includes((b.o as number) + 1))) return 'object differs';
			if (l === 'ar' && o !== 'none' && b.o === 'none') return 'object differs';
			if (l === 'ar' && of('O') && typeof b.o === 'number' && !of('O')!.at.includes(b.o + 1)) return 'object differs';
		}
	}
	// A part that gathers words from two English parts was cut wrongly.
	const branch = (k: number) => {
		while (E[k].head && E[k].head - 1 !== er) k = E[k].head - 1;
		return k;
	};
	const { e1, tl } = bridge(E, T, pairs, l);
	const content = (w: Read, more: string[] = []) => ['NOUN', 'PROPN', ...more].includes(w.pos);
	for (const u of c.units) {
		if (!'SOPT'.includes(u.kind)) continue;
		const B = new Set(pairs.flatMap(([i, j]) => (e1.has(i) && tl.has(j) && u.at.includes(tl.get(j)! + 1) && content(E[e1.get(i)!]) && e1.get(i) !== er ? [branch(e1.get(i)!)] : [])));
		if (B.size > 1) return 'two parts taken as one';
	}
	if (l === 'fa') {
		// The other way round: one English part, or the English verb itself, spread over two of ours.
		const unit = new Map(c.units.flatMap((u, n) => u.at.map((x) => [x - 1, n])));
		const V = c.units.findIndex((u) => u.kind === 'V');
		const Z = new Map<string, Set<number>>();
		for (const [i, j] of pairs) {
			const [e, t] = [e1.get(i), tl.get(j)];
			if (e === undefined || t === undefined || !unit.has(t)) continue;
			if (!content(E[e], ['VERB', 'ADJ', 'NUM']) || !content(T[t], ['VERB', 'ADJ', 'NUM', 'ADV'])) continue;
			const g = e === er ? 'verb' : `b${branch(e)}`;
			Z.set(g, (Z.get(g) ?? new Set()).add(unit.get(t)!));
		}
		if ([...Z.values()].some((x) => x.size > 1)) return 'a part cut in two';
		if ([...(Z.get('verb') ?? [])].some((n) => n !== V && 'PT'.includes(c.units[n].kind))) return 'a part cut in two';
	}
	for (const u of c.units) {
		if (u.kind !== 'P' && u.kind !== 'T') continue;
		const h = u.at.find((x) => !u.at.includes(T[x - 1].head));
		if (h && ['NOUN', 'PROPN', 'ADV'].includes(T[h - 1].pos) && Y[h - 1].head > 0 && Y[h - 1].head !== c.root && !u.at.includes(Y[h - 1].head)) return 'phrase belongs elsewhere';
	}
	return null;
}

/** Arabic's own signs against what was read: an ending or a verb form that can't go with that subject or object. */
export function signsAgainst(c: Cut, T: Read[], F: ArabicForms): boolean {
	const head = (k: Unit['kind']) => c.units.find((u) => u.kind === k)?.at.find((x) => T[x - 1].head === c.root);
	const [s, o] = [head('S'), head('O')];
	const v = T[c.root - 1].t;
	if (c.nominal) return false;
	const afterPrep = (x: number) => x > 1 && AR_PREPS.has(plain(T[x - 2].t));
	if (s) {
		const w = bare(T[s - 1].t);
		if (/^(لل|بال)/.test(w) || afterPrep(s)) return true;
		if (/ً/.test(T[s - 1].t) || (w.endsWith('ا') && F.has(w, 'casa') > 0.6)) return true;
		if (F.has(v, 'per3') > 0.5 && F.has(w, 'p') <= 0.5 && F.has(w, 'd') <= 0.5) {
			if (F.has(v, 'vm') > 0.9 && F.has(w, 'f') > 0.9 && s === c.root + 1) return true;
			if (F.has(v, 'vf') > 0.9 && F.has(w, 'm') > 0.9) return true;
		}
		if (s < c.root && F.has(v, 'per1') > 0.8) return true;
	}
	return !!o && afterPrep(o);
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
/** A sentence that was read: its parts, and its other orders or what keeps it from having any. */
export function otherOrders(T: Read[], l: Lang, know: Knowledge, en?: Side): { cut: Cut | null; orders: NewOrder[] | Held } {
	const c = cut(T, l);
	if (typeof c === 'string') return { cut: null, orders: c };
	const root = en?.read.findIndex((w) => !w.head) ?? -1;
	const r = orders(c, T, l, en && l !== 'en' ? { ...know, says: said(en, T, l), command: en.read[root]?.pos === 'VERB' && !en.read.some((w) => w.head === root + 1 && w.role === 'nsubj') } : know);
	if (typeof r === 'string' || l === 'en' || !en) return { cut: c, orders: r };
	return { cut: c, orders: differs(c, T, en.read, en.pairs, l, know) ?? (l === 'ar' && know.forms && signsAgainst(c, T, know.forms) ? 'the forms say otherwise' : r) };
}
