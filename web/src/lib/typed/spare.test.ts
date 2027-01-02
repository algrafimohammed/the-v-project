import { expect, it } from 'vitest';
import type { Lang } from '../i18n';
import type { Read } from './reader';
import { spare } from './spare';

/** "word/KIND>head:role", as the reader gives them. */
const tree = (t: string): Read[] =>
	t.split(' ').map((x, at) => {
		const m = /^(.+)\/(\w+)>(\d+):(\w+)$/.exec(x)!;
		return { t: m[1], at, pos: m[2], head: +m[3], role: m[4], sure: 1, surePos: 1 };
	}) as Read[];
const left = (t: string, l: Lang, asks = false) => {
	const T = tree(t);
	return spare(T, l, asks, null).map((x) => T.filter((_, i) => !x.at.includes(i + 1)).map((w) => w.t).join(' '));
};

it('drops "لقد", and not where "not" follows', () => {
	expect(left('لقد/PART>2:advmod أثمر/VERB>0:root الجهد/NOUN>2:nsubj', 'ar')).toEqual(['أثمر الجهد']);
	expect(left('لقد/PART>3:advmod لم/PART>3:advmod يثمر/VERB>0:root الجهد/NOUN>3:nsubj', 'ar')).toEqual([]);
});
it('drops the Arabic pronoun only where nothing is lost', () => {
	expect(left('توم/PROPN>3:nsubj هو/PRON>3:cop مصمم/NOUN>0:root', 'ar')).toEqual(['توم مصمم']);
	// Without "هو" this is "the captive bird", not a sentence.
	expect(left('الطائر/NOUN>3:nsubj هو/PRON>3:cop الأسير/NOUN>0:root', 'ar')).toEqual([]);
	expect(left('أنا/PRON>2:nsubj أعيش/VERB>0:root هنا/ADV>2:advmod', 'ar')).toEqual(['أعيش هنا']);
	// "كتبت" alone can be "she wrote".
	expect(left('أنا/PRON>2:nsubj كتبت/VERB>0:root الرسالة/NOUN>2:obj', 'ar')).toEqual([]);
});
it('drops an Italian pronoun its verb repeats, and not "lui" or "anche io"', () => {
	expect(left('Io/PRON>2:nsubj vivo/VERB>0:root qui/ADV>2:advmod', 'it')).toEqual(['vivo qui']);
	expect(left('Lui/PRON>2:nsubj vive/VERB>0:root qui/ADV>2:advmod', 'it')).toEqual([]);
	expect(left('Anche/ADV>2:advmod io/PRON>3:nsubj vivo/VERB>0:root qui/ADV>3:advmod', 'it')).toEqual([]);
});
it('drops a Persian pronoun its verb repeats, and the "آیا" of a question', () => {
	expect(left('من/PRON>3:nsubj اینجا/ADV>3:advmod هستم/VERB>0:root', 'fa')).toEqual(['اینجا هستم']);
	expect(left('آیا/ADV>3:advmod اینجا/ADV>3:advmod هستی/VERB>0:root', 'fa', true)).toEqual(['اینجا هستی']);
});
it('drops the English "that" after "know", and not the one that points', () => {
	expect(left('I/PRON>2:nsubj know/VERB>0:root that/SCONJ>5:mark he/PRON>5:nsubj left/VERB>2:ccomp', 'en')).toEqual(['I know he left']);
	expect(left("We/PRON>2:nsubj think/VERB>0:root that/SCONJ>6:mark picture/NOUN>6:nsubj is/AUX>6:cop old/ADJ>2:ccomp", 'en')).toEqual([]);
	expect(left('The/DET>2:det man/NOUN>0:root that/PRON>4:nsubj left/VERB>2:acl', 'en')).toEqual([]);
});
