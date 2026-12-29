/**
 * The browser's own magnifying glass: two fingers on a touchpad or a screen can enlarge the whole page,
 * which has nothing to do with the canvas's zoom. The browser keeps it when the page loads again, and
 * the canvas takes every pinch over it, so a page enlarged by accident looked broken for good.
 *
 * On a canvas a pinch never enlarges the page (PageZoom.svelte sees to it), and a page that is enlarged
 * already gives every pinch back to the browser until it is its usual size again.
 */
class PageZoom {
	/** 1 is the usual size. */
	scale = $state(1);
	/** The part of the page in view. */
	box = $state({ x: 0, y: 0, w: 0, h: 0 });

	get on() {
		return this.scale > 1.02;
	}

	read() {
		const v = window.visualViewport;
		if (!v) return;
		this.scale = v.scale;
		this.box = { x: v.offsetLeft, y: v.offsetTop, w: v.width, h: v.height };
	}
}

export const pageZoom = new PageZoom();

/**
 * A pinch on a touchpad comes as a turn of the wheel with Ctrl "held". Holding the real key asks for the
 * browser's zoom of the whole site, which is the person's to use (Ctrl + 0 takes it back).
 */
let ctrl = false;
export function watchCtrl(): () => void {
	const key = (ev: KeyboardEvent) => (ctrl = ev.ctrlKey || ev.metaKey);
	const off = () => (ctrl = false);
	window.addEventListener('keydown', key, true);
	window.addEventListener('keyup', key, true);
	window.addEventListener('blur', off);
	return () => {
		window.removeEventListener('keydown', key, true);
		window.removeEventListener('keyup', key, true);
		window.removeEventListener('blur', off);
	};
}
export const isPinch = (ev: WheelEvent) => ev.ctrlKey && !ctrl;
