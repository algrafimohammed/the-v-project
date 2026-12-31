/**
 * Markers: small marks beside a meaning's text that say something about the text itself, not
 * the meaning (the meaning's own facts are its tags). Each kind has a symbol,
 * a name for the key on the canvas and for screen readers, and a line on the meaning card.
 * Machine translated is the first kind; others can join later by adding an entry here and its words.
 */
export const MARKER_KINDS = ['mt'] as const;
export type MarkerKind = (typeof MARKER_KINDS)[number];

export interface MarkerText {
	/** The name, as the key and screen readers say it: "machine translated". */
	label: string;
	/** What the card says about it, before the link that shows the other wording. */
	card: string;
}

/** Kinds in the order a key lists them. */
export const markerOrder = (kinds: Iterable<MarkerKind>) => MARKER_KINDS.filter((k) => [...kinds].includes(k));
