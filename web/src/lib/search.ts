import type { Entry } from './types';

export interface Hit {
	entry: Entry;
	score: number;
	/** True when the hit only fits with a typing mistake or two forgiven. */
	fuzzy: boolean;
}
