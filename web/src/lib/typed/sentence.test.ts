import { describe, expect, it } from 'vitest';
import { bonds, loners, said, saidText } from '../sentences';
import type { Read } from './reader';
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
		expect(parts('Pinocchio ride', 'it', read('Pinocchio', 'NOUN'), read('Pinocchio', 'PROPN'))[0].t).toBe('Pinocchio');
	});
	it('takes several sentences one by one', () => {
		expect(sentencesIn('Ciao! Mr. Black viene alle 5 p.m. oggi. E tu?')).toEqual(['Ciao!', 'Mr. Black viene alle 5 p.m. oggi.', 'E tu?']);
		const all = parts('Ho fame. Marco dorme qui', 'it');
		const own = (w: string[]) => ({ words: parts(w.join(' '), 'it'), end: '.' });
		const r = wholeOrders(all, [{ ...own(['ho', 'fame']), orders: [{ o: [0, 1], usual: 1 }, { o: [1, 0] }] }, { ...own(['Marco', 'dorme', 'qui']), orders: [{ o: [0, 1, 2], usual: 1 }, { o: [2, 0, 1] }] }], 'it');
		expect(r.map((o) => saidText(said(all, o.o, 'it', '.')))).toEqual(['Ho fame. Marco dorme qui.', 'Fame ho. Marco dorme qui.', 'Ho fame. Qui Marco dorme.']);
	});
});
