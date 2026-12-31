/**
 * TRIAL ONLY until one is picked: small icons with real depth. Six circles lie flat on the ground in a ring and curve up
 * until their tips meet and point at the sky. Each has a colour of its own: wine red, burnt orange, forest green, dark gold,
 * grey blue and deep blue, in that order from the front to the right. On the way up they all go to white, or to black.
 *
 * They are pictures of a computed surface, as flat shapes can't show the curve: 320 by 320, and 32 by 32 for the browser's
 * tab. The colours are a little lighter on a dark ground, so each has a picture for either ground and either tip.
 */
export type SolidPick = 'S2' | `V${1 | 2 | 4 | 5 | 6}` | 'V1s' | 'V6s';
/** The colour of the tip: white on dark and black on light, or the same one everywhere. */
export type Tip = 'auto' | 'white' | 'black';
export type Ground = 'dark' | 'light';
const FILES = import.meta.glob<string>('./logo-3d/*.{webp,png}', { eager: true, query: '?url', import: 'default' });
/** The six shapes, then two of them again with the merge kept near the tip. */
export const SOLIDS: SolidPick[] = ['S2', 'V1', 'V2', 'V4', 'V5', 'V6', 'V1s', 'V6s'];
export const solidName = (pick: SolidPick) => `${pick[0] === 'S' ? 'Straight' : 'Vortex'} ${pick[1]}${pick[2] ? ', short merge' : ''}`;
const name = (pick: SolidPick, ground: Ground, tip: Tip) => `./logo-3d/${pick}-${tip === 'auto' ? (ground === 'dark' ? 'white' : 'black') : tip}-${ground}`;
export const solidFile = (pick: SolidPick, ground: Ground, tip: Tip) => FILES[`${name(pick, ground, tip)}.webp`];
export const solidTab = (pick: SolidPick, ground: Ground, tip: Tip) => FILES[`${name(pick, ground, tip)}-tab.png`];
