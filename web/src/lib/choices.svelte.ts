/**
 * TRIAL ONLY, on the branch where the new looks are compared: which of the numbered looks shows. ChoiceBar.svelte
 * switches them. Once each is picked, this file, the bar and the looks not picked go before anything is merged.
 *
 * '0' is how it was. An address with ?looks=2E,7B opens with those looks.
 */
export const CHOICES = [
	{ n: 2, key: 'about', name: 'About (in Advanced settings)', of: ['D', 'E', 'F'], names: ['Four words, questions around', 'A path to your screen', 'The app as a word'] },
	{ n: 7, key: 'mt', name: 'Symbol: translated by AI', of: ['A', 'B', 'C', '0'], names: ['Letter and spark', 'Letter to letter', 'Robot', 'Letter in a circle'] }
] as const;
export type ChoiceKey = (typeof CHOICES)[number]['key'];
export type Pick = '0' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

class Choices {
	about = $state<Pick>('D');
	mt = $state<Pick>('A');

	load() {
		let kept = '';
		try {
			kept = localStorage.getItem('looks-trial') ?? '';
		} catch {
			/* private mode */
		}
		this.take(kept);
		this.take(new URLSearchParams(location.search).get('looks') ?? '');
	}
	private take(list: string) {
		for (const c of CHOICES) {
			const v = new RegExp(`${c.n}([0A-F])`).exec(list)?.[1];
			if (v && (c.of as readonly string[]).includes(v)) this[c.key] = v as Pick;
		}
	}
	set(key: ChoiceKey, v: Pick) {
		this[key] = v;
		try {
			localStorage.setItem('looks-trial', this.list);
		} catch {
			/* private mode */
		}
	}
	/** Short, for copying: "2D 7A". */
	get list() {
		return CHOICES.map((c) => `${c.n}${this[c.key]}`).join(' ');
	}
}
export const choices = new Choices();
