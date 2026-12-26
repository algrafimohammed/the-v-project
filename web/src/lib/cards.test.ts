import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardIdParts, cardSize, clearOfCards } from './cards.svelte';

const seen = { x: 0, y: 0, w: 1000, h: 600 };
describe('clearOfCards', () => {
	it('stays where it opened when nothing is in the way', () => {
		expect(clearOfCards({ x: 10, y: 10, w: 300, h: 200 }, [{ x: 500, y: 10, w: 300, h: 200 }], seen, 12, 46)).toEqual({ x: 10, y: 10 });
	});
	it('goes to the nearest free place on the screen', () => {
		expect(clearOfCards({ x: 100, y: 100, w: 300, h: 200 }, [{ x: 50, y: 100, w: 300, h: 200 }], seen, 12, 46)).toEqual({ x: 100, y: 312 });
	});
	it('lies a head lower over the others when the screen has no room, each time', () => {
		const phone = { x: 0, y: 0, w: 340, h: 600 };
		const one = { x: 10, y: 250, w: 320, h: 340 };
		const two = clearOfCards(one, [one], phone, 12, 46);
		expect(two).toEqual({ x: 10, y: 296 });
		expect(clearOfCards(one, [one, { ...one, ...two }], phone, 12, 46)).toEqual({ x: 10, y: 342 });
	});
});

describe('cardIdParts', () => {
	it('keeps a meaning that has | in its own id whole', () => {
		const own = 'en:eye|noun|16qldg0';
		expect(cardIdParts(`m:${own}|u1`)).toEqual({ uids: ['u1'], concept: own });
		expect(cardIdParts(`p:u1|${own}`)).toEqual({ uids: ['u1'], concept: own });
		expect(cardIdParts(`v:u1|${own}|it:occhio`)).toEqual({ uids: ['u1'], concept: own, word: 'it:occhio' });
	});
	it('reads the ids of shared meanings and of circles', () => {
		expect(cardIdParts('m:eye_organ|u1+u2')).toEqual({ uids: ['u1', 'u2'], concept: 'eye_organ' });
		expect(cardIdParts('p:u1|eye_organ')).toEqual({ uids: ['u1'], concept: 'eye_organ' });
		expect(cardIdParts('w:u1')).toEqual({ uids: ['u1'] });
	});
});

describe('the size given to each kind of card', () => {
	afterEach(() => vi.unstubAllGlobals());
	it('lasts for the visit where nothing can be kept', () => {
		let full = true;
		const kept = new Map<string, string>();
		vi.stubGlobal('localStorage', {
			getItem: (k: string) => kept.get(k) ?? null,
			setItem: (k: string, v: string) => {
				if (full) throw new Error('QuotaExceededError');
				kept.set(k, v);
			}
		});
		cardSize.set('word', 300, 200);
		cardSize.keep();
		cardSize.set('meaning', 400, 250);
		cardSize.keep();
		expect(cardSize.of).toEqual({ word: { w: 300, h: 200 }, meaning: { w: 400, h: 250 } });
		// Once there is room again, everything given so far is kept.
		full = false;
		cardSize.keep();
		expect(JSON.parse(kept.get('card-size')!)).toEqual({ word: { w: 300, h: 200 }, meaning: { w: 400, h: 250 } });
	});
});
