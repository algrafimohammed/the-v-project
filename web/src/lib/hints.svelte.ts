import { onServer } from './settings-store';

/**
 * The small hints for someone new, one on the screen at a time and each shown once: a hint is asked for
 * under the name it is remembered by on this device, waits for the one showing, and is gone for good once
 * the person closes it or does what it says.
 */
class Hints {
	private queue = $state<string[]>([]);
	/** The hint to show now. */
	get showing(): string | undefined {
		return this.queue[0];
	}
	seen(name: string): boolean {
		if (onServer() || this.gone.has(name)) return true;
		try {
			return localStorage.getItem(name) === '1';
		} catch {
			return false;
		}
	}
	/** For this visit, wherever nothing can be kept: a private window, or a full store. */
	private gone = new Set<string>();

	ask(name: string) {
		if (!this.queue.includes(name) && !this.seen(name)) this.queue.push(name);
	}
	/** What it is about left the screen: it may ask again. */
	drop(name: string) {
		if (this.queue.includes(name)) this.queue = this.queue.filter((x) => x !== name);
	}
	done(name: string) {
		this.gone.add(name);
		try {
			localStorage.setItem(name, '1');
		} catch {
			/* private mode */
		}
		this.drop(name);
	}
}
export const hints = new Hints();
