/**
 * TRIAL ONLY, on the branch where the new looks are compared: which of the numbered looks shows. ChoiceBar.svelte
 * switches them. Once each is picked, this file, the bar and the looks not picked go before anything is merged.
 *
 * '0' is how it was. An address with ?looks=1B,5C opens with those looks.
 */
export const CHOICES = [
	{ n: 1, key: 'settings', name: 'Settings window', of: ['A', 'B', 'C'], names: ['Pictures', 'Live preview', 'Circles'] },
	{ n: 2, key: 'about', name: 'About', of: ['A', 'B', 'C'], names: ['Picture first', 'Questions', 'One screen'] },
	{ n: 3, key: 'screens', name: 'Help: the screens', of: ['A', 'B', 'C'], names: ['Picture strips', 'One big picture', 'Moving pictures'] },
	{ n: 4, key: 'tree', name: 'Help: folding a tree', of: ['A', 'B'], names: ['Open and folded', 'A tree to press'] },
	{ n: 5, key: 'bubble', name: 'Titles of the bubbles', of: ['0', 'A', 'B', 'C'], names: ['Today', 'Name plate', 'Colored top', 'Title inside'] },
	{ n: 6, key: 'nav', name: 'Clicked page in the sidebar', of: ['0', 'A', 'B', 'C'], names: ['Today', 'Outline inside', 'Filled', 'Circle on the symbol'] },
	{ n: 7, key: 'mt', name: 'Symbol: translated by AI', of: ['0', 'A', 'B', 'C'], names: ['Today', 'Letter and spark', 'Letter to letter', 'Robot'] },
	{ n: 8, key: 'link', name: 'Symbol: linking', of: ['0', 'A', 'B', 'C'], names: ['Today', 'Joined circles', 'Two in a frame', 'Magnet'] },
	{ n: 9, key: 'path', name: 'Symbol: own path only', of: ['0', 'A', 'B'], names: ['Today', 'One kept, one crossed', 'A single path'] }
] as const;
export type ChoiceKey = (typeof CHOICES)[number]['key'];
export type Pick = '0' | 'A' | 'B' | 'C';

class Choices {
	settings = $state<Pick>('A');
	about = $state<Pick>('A');
	screens = $state<Pick>('A');
	tree = $state<Pick>('B');
	bubble = $state<Pick>('A');
	nav = $state<Pick>('A');
	mt = $state<Pick>('A');
	link = $state<Pick>('A');
	path = $state<Pick>('A');

	load() {
		let kept = '';
		try {
			kept = localStorage.getItem('looks-trial') ?? '';
		} catch {
			/* private mode */
		}
		this.take(kept);
		this.take(new URLSearchParams(location.search).get('looks') ?? '');
		this.show();
	}
	private take(list: string) {
		for (const c of CHOICES) {
			const v = new RegExp(`${c.n}([0A-C])`).exec(list)?.[1];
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
		this.show();
	}
	/** Short, for copying: "1A 2A 3B". */
	get list() {
		return CHOICES.map((c) => `${c.n}${this[c.key]}`).join(' ');
	}
	private show() {
		document.documentElement.dataset.pickBubble = this.bubble;
		document.documentElement.dataset.pickNav = this.nav;
	}
}
export const choices = new Choices();
