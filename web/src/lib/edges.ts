/** Pointers on the edge of the canvas to things that are out of view. */
export type Side4 = 'left' | 'right' | 'top' | 'bottom';

const GAP = 8;
const LINE = 34;
/** Room at both ends of a side, for the controls that sit in the corners. */
const KEEP_Y = 86;

/** About how wide a pointer with this name is, in pixels. */
const wide = (label: string) => Math.min(176, 40 + label.length * 7.4);

/** A part of the canvas that a group of controls covers, in pixels. */
export interface Taken {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

/**
 * Puts each pointer against its own edge and moves the ones on the same edge apart, so that none covers another.
 * Along the top and the bottom they also keep off `taken`: a pointer under the controls can't be seen or pressed.
 */
export function spreadPointers<T extends { label: string; side: Side4; x: number; y: number }>(all: T[], w: number, h: number, taken: Taken[] = []): T[] {
	for (const side of ['left', 'right'] as const) {
		const mine = all.filter((o) => o.side === side).sort((a, b) => a.y - b.y);
		const lo = Math.min(KEEP_Y, h / 2);
		const hi = Math.max(h - KEEP_Y, h / 2);
		const step = mine.length > 1 ? Math.min(LINE, (hi - lo) / (mine.length - 1)) : 0;
		let at = lo;
		for (const o of mine) at = (o.y = Math.max(at, Math.min(hi, o.y))) + step;
		at = hi;
		for (const o of mine.reverse()) at = (o.y = Math.min(at, o.y)) - step;
		for (const o of mine) o.x = side === 'left' ? GAP : w - GAP;
	}
	// Rows go as far in as the canvas is high, past the names at its two sides and the ones from the other edge.
	const last = Math.max(0, Math.floor((h - 2 * GAP) / LINE) - 1);
	const placed: Taken[] = all
		.filter((o) => o.side === 'left' || o.side === 'right')
		.map((o) => ({ x0: o.side === 'left' ? GAP : w - GAP - wide(o.label), x1: o.side === 'left' ? GAP + wide(o.label) : w - GAP, y0: o.y - LINE / 2, y1: o.y + LINE / 2 }));
	for (const side of ['top', 'bottom'] as const) {
		const mine = all.filter((o) => o.side === side);
		// The row against the edge first, then the next one in, when the controls and the others leave no room.
		const free = (o: T, row: number): number | null => {
			const half = wide(o.label) / 2;
			const y0 = side === 'top' ? GAP + row * LINE : h - GAP - (row + 1) * LINE;
			const inRow = [...taken, ...placed].filter((t) => t.y0 < y0 + LINE && t.y1 > y0).sort((a, b) => a.x0 - b.x0);
			let best: number | null = null;
			let from = GAP;
			for (const t of [...inRow, { x0: w, x1: w }]) {
				const lo = from + half;
				const hi = t.x0 - GAP - half;
				if (lo <= hi) {
					const x = Math.max(lo, Math.min(hi, o.x));
					if (best === null || Math.abs(x - o.x) < Math.abs(best - o.x)) best = x;
				}
				from = Math.max(from, t.x1 + GAP);
			}
			return best;
		};
		for (const o of mine) {
			const half = wide(o.label) / 2;
			let row = 0;
			let x = free(o, 0);
			while (x === null && row < last) x = free(o, ++row);
			o.x = x ?? Math.max(half, Math.min(w - half, o.x));
			const y0 = side === 'top' ? GAP + row * LINE : h - GAP - (row + 1) * LINE;
			placed.push({ x0: o.x - half, x1: o.x + half, y0, y1: y0 + LINE - 1 });
			o.y = side === 'top' ? y0 : y0 + LINE;
		}
	}
	return all;
}
