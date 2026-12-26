import { placeOutward } from './cards.svelte';

/** Which Arabic root is shown on the root card, from anywhere in the app, and beside what. */
class RootView {
	root = $state<string | null>(null);
	/** The word it was opened from, with its pattern, when that word has no entry of its own. */
	from = $state<{ v: string; pat: string | null; pos: string } | null>(null);
	pos = $state({ x: 0, y: 0 });
	private opener: HTMLElement | null = null;
	/** Set when the card should take focus: it was opened, not only filled again. */
	opened = $state(0);

	open(root: string, from: { v: string; pat: string | null; pos: string } | null = null, opener?: HTMLElement | null) {
		this.from = from;
		this.root = root;
		this.opener = opener ?? (document.activeElement as HTMLElement | null);
		this.opened++;
	}
	/** Beside the card it was opened from, or beside the button, inside the window. */
	place(w: number, h: number) {
		const el = this.opener?.closest('.hcard, .pop, dialog') ?? this.opener;
		const win = { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight };
		if (!el?.isConnected) {
			this.pos = { x: (innerWidth - w) / 2, y: Math.max(8, (innerHeight - h) / 2) };
			return;
		}
		const a = el.getBoundingClientRect();
		const { x, y } = placeOutward(a, win, { x: innerWidth / 2 < a.left + a.width / 2 ? innerWidth : 0, y: a.top + a.height / 2 }, w, h);
		this.pos = { x, y };
	}
	close(returnFocus = true) {
		this.root = null;
		this.from = null;
		if (returnFocus && this.opener?.isConnected) this.opener.focus();
		this.opener = null;
	}
}
export const rootView = new RootView();
