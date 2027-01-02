import { describe, expect, it } from 'vitest';
import { bonds, loners, said, saidText } from '../sentences';
import type { Read } from './reader';
import { cut, orders, type Knowledge } from './orders';
import { asOrders, begun, ending, joined, languageOf, parts, printed, sentencesIn, tidy, wholeOrders } from './sentence';

describe('a typed sentence', () => {
	it('is set on one line, without a space before its signs', () => {
		expect(tidy('  Ciao ,  come\n stai ? ')).toBe('Ciao, come stai?');
		expect(ending('هل تحب القهوة؟')).toEqual({ said: 'هل تحب القهوة', end: '؟' });
		expect(ending('Wait…')).toEqual({ said: 'Wait', end: '…' });
		expect(ending('no end')).toEqual({ said: 'no end', end: '' });
	});
	it('is read as the language it looks like', () => {
		const is = { en: ['I drank the coffee this morning.', 'Where do you live?', 'the cat sleeps'], it: ['Ho bevuto il caffè stamattina.', 'Dove abiti?', "L'amico di Marco arriva domani"], ar: ['شربت القهوة هذا الصباح.', 'أين تسكن؟', 'هو يحب الكتب'], fa: ['امروز صبح قهوه نوشیدم.', 'کجا زندگی می‌کنی؟', 'من این را دوست دارم'] };
		for (const [l, list] of Object.entries(is)) for (const t of list) expect([t, languageOf(t)]).toEqual([t, l]);
		expect(languageOf('123 …')).toBeNull();
	});
	it('has Persian endings on their word', () => {
		expect(printed('آن خانه ها را نمی خواهم .', 'fa')).toBe('آن خانه\u200cها را نمی\u200cخواهم.');
		expect(printed('I libri', 'it')).toBe('I libri');
	});
	it('links its words with those of a translation by one name for each link', () => {
		const s = joined(begun('x', 'My father drinks coffee.', 'en'), 'it', 'Mio padre beve il caffè.', [0, 1, 2].map((i) => ({ a: i, b: i, main: true })).concat({ a: 3, b: 4, main: true }));
		const way = s.to.it![0];
		expect(saidText(said(way.words, way.orders[0].o, 'it', s.end))).toBe('Mio padre beve il caffè.');
		expect(bonds(s, way)).toEqual([0, 1, 2].map((i) => ({ src: [i], to: [i] })).concat({ src: [3], to: [4] }));
		// A word without a link isn't said to be missing from the other language.
		expect(loners(s, way)).toEqual([]);
	});
	it('takes the capital off its first word only when that has it for being first', () => {
		const read = (t: string, pos: string) => [{ t, at: 0, pos, head: 0, role: 'root', sure: 1, surePos: 1 }] as Read[];
		expect(parts('I libri', 'it', read('I', 'DET'))[0].t).toBe('i');
		expect(parts('I read', 'en', read('I', 'PRON'))[0].t).toBe('I');
		expect(parts('Marco legge', 'it', read('Marco', 'PROPN'))[0].t).toBe('Marco');
	});
});

/** "word/class>head:role …", heads counted from 1. */
const tree = (t: string): Read[] =>
	t.split(' ').map((x, at) => {
		const m = /^(.+)\/(\w+)>(\d+):(\w+)$/.exec(x)!;
		return { t: m[1], at, pos: m[2], head: +m[3], role: m[4], sure: 1, surePos: 1 };
	});
function said_(t: string, l: 'it' | 'en' | 'fa', know: Knowledge = {}) {
	const T = tree(t);
	const c = cut(T, l);
	if (typeof c === 'string') return c;
	const r = orders(c, T, l, know);
	if (typeof r === 'string') return r;
	const p = parts(T.map((w) => w.t).join(' '), l, T);
	return asOrders(p, T, l, c, r).slice(1).map((o) => saidText(said(p, o.o, l, '.')) + (o.usual ? '' : ' *'));
}
describe('the orders a sentence can be said in', () => {
	it('moves the time, the object and the subject in Italian', () => {
		const r = said_('Marco/PROPN>3:nsubj ha/AUX>3:aux letto/VERB>0:root la/DET>5:det lettera/NOUN>3:obj ieri/ADV>3:advmod', 'it');
		expect(r).toContain('Ieri Marco ha letto la lettera.');
		expect(r).toContain('Ha letto la lettera ieri, Marco. *');
		// The pronoun beside the verb, and the participle with it.
		expect(r).toContain('La lettera, Marco l’ha letta ieri. *');
	});
	it('moves a clause of when to the other end', () => {
		expect(said_('When/ADV>3:mark he/PRON>3:nsubj arrives/VERB>5:advcl we/PRON>5:nsubj leave/VERB>0:root', 'en')).toEqual(['We leave when he arrives.']);
	});
	it('moves the short word of an English verb, and what is judged in Italian', () => {
		expect(said_('He/PRON>2:nsubj turned/VERB>0:root off/ADP>2:compound the/DET>5:det light/NOUN>2:obj', 'en')).toEqual(['He turned the light off.']);
		expect(said_('He/PRON>2:nsubj turned/VERB>0:root the/DET>4:det light/NOUN>2:obj off/ADP>2:compound', 'en')).toEqual(['He turned off the light.']);
		expect(said_('È/AUX>2:cop difficile/ADJ>0:root capirlo/VERB>2:csubj', 'it')).toEqual(['Capirlo è difficile.']);
	});
	it('takes several sentences one by one', () => {
		expect(sentencesIn('Ciao! Mr. Black viene alle 5 p.m. oggi. E tu?')).toEqual(['Ciao!', 'Mr. Black viene alle 5 p.m. oggi.', 'E tu?']);
		const all = parts('Ho fame. Marco dorme qui', 'it');
		const own = (w: string[]) => ({ words: parts(w.join(' '), 'it'), end: '.' });
		const r = wholeOrders(all, [{ ...own(['ho', 'fame']), orders: [{ o: [0, 1], usual: 1 }, { o: [1, 0] }] }, { ...own(['Marco', 'dorme', 'qui']), orders: [{ o: [0, 1, 2], usual: 1 }, { o: [2, 0, 1] }] }], 'it');
		expect(r.map((o) => saidText(said(all, o.o, 'it', '.')))).toEqual(['Ho fame. Marco dorme qui.', 'Fame ho. Marco dorme qui.', 'Ho fame. Qui Marco dorme.']);
	});
	it('leaves a sentence it is not sure of alone', () => {
		const T = 'Il/DET>2:det gatto/NOUN>3:nsubj dorme/VERB>0:root qui/ADV>3:advmod';
		expect(said_(T, 'it')).toContain('Qui il gatto dorme.');
		const shaky = tree(T).map((w) => ({ ...w, sure: 0.3 }));
		const c = cut(shaky, 'it');
		expect(typeof c === 'string' ? c : orders(c, shaky, 'it', {})).toBe('not sure of the grammar');
	});
	it('keeps Persian words together that real texts keep together', () => {
		const T = 'من/PRON>5:nsubj کتاب/NOUN>5:obj را/ADP>2:case از/ADP>6:case خواندم/VERB>0:root او/PRON>5:obl';
		expect(typeof said_(T, 'fa')).toBe('string');
		const U = 'سارا/PROPN>4:nsubj کتاب/NOUN>4:obj را/ADP>2:case خرید/VERB>0:root';
		expect(said_(U, 'fa')).toContain('کتاب را سارا خرید. *');
		expect(said_(U, 'fa', { tied: (a, b) => a === 'سارا' && b === 'کتاب' })).not.toContain('کتاب را سارا خرید. *');
	});
});
