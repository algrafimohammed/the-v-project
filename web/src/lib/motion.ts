import { cubicOut } from 'svelte/easing';

/**
 * Movement of the interface's own parts: what opens grows out of what opened it, and goes back into
 * it. People who ask their device for less motion see parts appear and go with no movement.
 */
const still = () => typeof matchMedia === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A duration, or none at all for people who ask for less motion. */
export const ms = (n: number) => (still() ? 0 : n);

/** A menu, panel or card: grows a little from the side it hangs from while it fades in. */
export function pop(_node: Element, { from = 'top', duration = 150 }: { from?: string; duration?: number } = {}) {
	return {
		duration: ms(duration),
		easing: cubicOut,
		css: (t: number) => `transform-origin: ${from}; scale: ${0.92 + 0.08 * t}; opacity: ${t}`
	};
}

/** Buttons that come out of one button, one after the other, and collapse back into it. */
export function emerge(node: HTMLElement, { x = 0, y = 0, i = 0, duration = 240 }: { x?: number; y?: number; i?: number; duration?: number } = {}) {
	void node;
	return {
		delay: ms(i * 35),
		duration: ms(duration),
		easing: cubicOut,
		css: (t: number, u: number) => `translate: ${x * u}px ${y * u}px; scale: ${0.3 + 0.7 * t}; opacity: ${t}`
	};
}
