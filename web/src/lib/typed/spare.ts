import type { Lang } from '../i18n';
import { bare } from './orders.ts';
import type { ArabicForms, Read } from './reader.ts';

export interface Spare {
	at: number[];
	still?: true;
	free?: true;
}

/**
 * Words a sentence can lose and still say the same. Only these, and only where the words around them show that
 * nothing is lost: what sounds natural can still mean something else ("didn't" without its "not"). Each gives
 * the places of the words that go together, as the reader numbers them; `still` where what is left keeps the order
 * it has: without its "هو" or "that", a sentence turned round is easily read as another one; `free` where the word
 * itself held the others in place, as "لقد" does.
 *
 * Arabic: لقد, and قد that opens a sentence, before a past verb; أنا, نحن, هو, هم before a verb that says who;
 * هو, هي, هم between a subject and what it is, and after "who" and "what"; إن before a noun with "ال".
 * Italian: io, tu, noi, voi, loro before a verb that says who.
 * Persian: من, تو, او, ما, شما, آنها where the verb says who; که after saying, knowing, feeling and the like;
 * آیا that opens a question.
 * English: "that" after saying, knowing, feeling and the like, and before "I", "you"… in "all that I have";
 * "in order" of "in order to".
 */
export function spare(T: Read[], l: Lang, asks: boolean, F: ArabicForms | null): Spare[] {
	const out: Spare[] = [];
	const w = (i: number) => (T[i - 1] ? bare(T[i - 1].t.toLowerCase()) : '');
	const pos = (i: number) => T[i - 1]?.pos ?? '';
	const sign = (i: number) => pos(i) === 'PUNCT' || i < 1 || i > T.length;
	/** It is written by itself: nothing else goes with it. */
	const alone = (i: number) => !T.some((x, k) => k !== i - 1 && x.at === T[i - 1].at && !/^[^\p{L}\p{N}]+$/u.test(x.t));
	/** The words that say what this one does or is: its head, and the helpers of that. */
	const verbs = (i: number) => {
		const h = T[i - 1].head;
		if (!h) return [];
		return [h, ...T.flatMap((x, k) => (x.head === h && ['aux', 'cop', 'aux:pass', 'lvc', 'compound:lvc'].includes(x.role) ? [k + 1] : []))].map(w);
	};
	T.forEach((x, n) => {
		const i = n + 1;
		if (!alone(i)) return;
		const t = w(i);
		const [back, on] = [i - 1, i + 1];
		if (l === 'ar') {
			if (sign(on)) return;
			if (t === 'لقد' || (t === 'قد' && i === 1)) {
				if (/^(لم|لن|لا|ما)$/.test(w(on))) return;
				if (t === 'لقد' || (pos(on) === 'VERB' && !/^[يتنأ]/.test(w(on)))) out.push({ at: [i], free: true });
			} else if (t === 'إن' && i === 1) {
				// "إن" can be "if", and a word behind it can show that it stood there.
				if (/^ال..../.test(w(on)) && pos(on) !== 'VERB' && !T.some((y) => /(ين|ا|اً)$/.test(y.t) && y.at > 0 && y.at < 3)) out.push({ at: [i], free: true });
			} else if (/^(أنا|نحن|هو|هي|هم)$/.test(t)) {
				if (/^(لكن|ولكن|أن|إن|حتى|فقط|كما|مثل|إلا|هل|أ|هذا|هذه|ذلك|تلك|هؤلاء)$/.test(w(back)) || /^(الذي|التي|الذين|أن|أنه|أنها|ما|أيضا|فقط|نفسه|نفسها|نفسي|من|لا|ليس|ليست|لم|لن|مع)$/.test(w(on)) || T[on - 1].role === 'cc' || w(on) === 'و' || (/^و/.test(w(on)) && !!F && F.has(T[on - 1].t, 'conj') > 0.5)) {
					// "أنا لا أؤمن": the verb behind the "not" says who.
					if (!(/^(أنا|نحن)$/.test(t) && /^(لا|لم|لن)$/.test(w(on)) && !/^(لكن|ولكن|أن|إن|حتى|فقط|مثل|إلا)$/.test(w(back)))) return;
				}
				const first = sign(back) || i === 1;
				/** The first verb behind it, over an adverb or a "not". */
				let v = on;
				while (v < on + 3 && !sign(v) && pos(v) !== 'VERB') v++;
				const verb = pos(v) === 'VERB' ? w(v) : '';
				if (first && verb) {
					const says = { أنا: /^س?أ../, نحن: /^س?ن..|..نا$/, هو: /^س?ي../, هي: /$^/, هم: /^س?ي.*ون?$|..وا$/ }[t as 'أنا'];
					const between = Array.from({ length: v - on }, (_, k) => pos(on + k));
					if (says.test(verb) && between.every((p) => ['ADV', 'PART', 'NOUN'].includes(p))) out.push({ at: [i] });
				} else if (/^(هو|هي|هم)$/.test(t) && !verb) {
					if (i === 2 && asks && /^(من|ما)$/.test(w(back))) {
						if (/^[\u0621-\u064a]/.test(w(on))) out.push({ at: [i], still: true });
					} else if (!first && !T.slice(0, n).some((y) => ['VERB', 'PRON', 'SCONJ', 'AUX'].includes(y.pos) || /^(كل ما|أنه?|إنه?|من|ما|هل|هذا|هذه|ذلك|تلك)$/.test(bare(y.t))) && n <= 4 && /^[\u0621-\u064a]/.test(w(on)) && !/^ال/.test(w(on)) && pos(on) !== 'PRON') out.push({ at: [i], still: true });
				}
			}
		}
		if (l === 'it') {
			if (!/^(io|tu|noi|voi|loro)$/.test(t) || !T[n].head) return;
			if (/^(e|ed|o|né|ma|anche|neanche|nemmeno|solo|proprio|perfino|persino|pure|a|di|da|con|su|per|tra|fra|il|la|i|gli|le|lo|del|dei|della|delle|degli|al|alla|ai|alle|sono|sei|siamo|siete|come|che che)$/.test(w(back)) || /^(e|ed|o|stesso|stessa|stessi|stesse|due|tre|altri|altre)$/.test(w(on))) return;
			if (sign(on)) return;
			/** The verb is the next word, or behind "non", "mi", "sempre" and the like. */
			let v = on;
			while (v < on + 3 && /^(non|mi|ti|ci|vi|si|lo|la|li|le|gli|ne|me|te|ce|ve|l['’]|sempre|ora|adesso|già|mai|oggi)$/.test(w(v))) v++;
			if (!['VERB', 'AUX'].includes(pos(v))) return;
			const verb = w(v);
			const says = {
				io: /(.o|ò|ho|sarei|vorrei|..rei|..avo|..evo|..ivo|sarò|..rò)$/,
				tu: /(hai|sei|..i|..sti)$/,
				noi: /..mo$/,
				voi: /..te$/,
				loro: /..no$/
			}[t as 'io'];
			if (!says.test(verb)) return;
			// "Sono" is "I am" and "they are": the word behind it can tell which.
			if (verb === 'sono' && !(t === 'io' ? /[oa]$/ : /[ie]$/).test(w(v + 1))) return;
			// "Che tu parli" can be "that he speaks" as well.
			if (/^(che|se|affinché|benché|sebbene|perché)$/.test(w(back)) && t !== 'io' && t !== 'noi') return;
			// Two people beside each other: who does what would be lost.
			if (T.some((y, k) => k > n && /^(io|tu|lui|lei|noi|voi|loro)$/.test(y.t.toLowerCase()) && y.role === 'nsubj') || T.some((y, k) => k < n && y.role === 'nsubj' && y.head && T[k].pos === 'PRON')) return;
			out.push({ at: [i] });
		}
		if (l === 'fa') {
			if (t === 'آیا' && i === 1 && asks) out.push({ at: [i] });
			const who = t.replace('\u200c', '');
			const says = ({ من: /م$/, تو: /ی$/, ما: /یم$/, شما: /(ید|ین)$/, آنها: /(ند|ن)$/, اونا: /(ند|ن)$/, او: /^(?!.*(م|ید|ین)$)/, اون: /^(?!.*(م|ید|ین)$)/ } as Record<string, RegExp>)[who];
			if (says) {
				if (sign(on) || /^(را|رو|رو؟|هم|نیز|و|یا|که|خود|بودم|است|بود)$/.test(w(on)) || x.role !== 'nsubj') return;
				const open = sign(back) || /^(که|و|اما|ولی|آیا|اگر|چون|وقتی|امروز|دیروز|فردا|حالا|الان|شاید|پس|بعد|همیشه|تا)$/.test(w(back)) || pos(back) === 'VERB';
				// "اون" is also "that": "اون کتاب".
				if (!open || (who === 'تو' && /^(این|آن|اون|یه|یک)$/.test(w(on))) || (/^(اون|آن)$/.test(who) && ['NOUN', 'ADJ', 'NUM'].includes(pos(on)))) return;
				const v = verbs(i);
				if (v.length && v.some((y) => says.test(y)) && (!/^(او|اون)$/.test(who) || v.every((y) => says.test(y)))) out.push({ at: [i] });
			}
			if (t === 'که' && i > 1 && !sign(on)) {
				const before = T.slice(Math.max(0, n - 4), n).map((y) => bare(y.t).replaceAll('\u200c', '')).join(' ');
				const near = ['VERB', 'AUX', 'ADJ'].includes(pos(back)) || /(م|ه|ید|است|بده)$/.test(w(back));
				if (near && /(گفت|گفته|گوی|گم|میگ|دانم|دانی|داند|دانست|دونم|دونی|فکر|مطمئن|خوشحال|ناراحت|متاسف|متأسف|امیدوار|باور|شنید|ترسم|قول|موافقت|دعا|لطف|نظر|نشون|نشان|آرزو|پیشنهاد|انتظار|ممکن|لازم|بهتر|ضروری|اصرار|تعجب|فراموش|یاد|بپرس|پرسید|خواست|خواهش|احساس|حس|فهمید|دوست دار|(^| )(زود|دیر)ه?( |$))/.test(before) && !/(^| )(را|رو|این|آن)( |$)/.test(before)) out.push({ at: [i] });
			}
		}
		if (l === 'en') {
			if (t === 'in' && w(on) === 'order' && w(i + 2) === 'to') out.push({ at: [i, on] });
			if (t !== 'that' || i < 2 || sign(on)) return;
			const subject = /^(i|you|he|she|it|we|they|there|this|these|those)$/;
			if (['NOUN', 'PRON'].includes(pos(back)) && subject.test(w(on)) && !/^(this|these|those|there|it)$/.test(w(on)) && x.role !== 'mark' && w(back) !== 'is') {
				out.push({ at: [i], still: true });
				return;
			}
			if (x.role !== 'mark') return;
			if (/^(now|except|in|so|given|provided|such|seeing|but|and|or|than)$/.test(w(back)) || ['ADP', 'NOUN', 'SCONJ', 'CCONJ'].includes(pos(back))) return;
			if (pos(back) === 'PRON' && !/^(tell|tells|told|assure|assured|inform|informed|promise|promised|remind|reminded|show|showed|warn|warned|convince|convinced|teach|taught|persuade|persuaded)$/.test(w(back - 1))) return;
			if (sign(back) || ['VERB', 'AUX', 'ADP', 'SCONJ', 'ADV'].includes(pos(on)) || /^(if|when|one|next|every|today|tomorrow|yesterday)$/.test(w(on)) || (/^(the|one|this|every)$/.test(w(on)) && /^(next|day|last|first|same|morning|night|evening|time|other)$/.test(w(i + 2)))) return;
			// "I don't think that picture is…": there it points at the picture.
			let noun = on;
			while (noun < on + 3 && ['ADJ', 'NUM'].includes(pos(noun))) noun++;
			if (pos(noun) === 'NOUN' && !/[^s]s$|^(every|some|any|no)(one|body|thing)$/.test(w(noun))) return;
			out.push({ at: [i], still: true });
		}
	});
	return out;
}
