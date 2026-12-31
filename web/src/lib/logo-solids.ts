/**
 * TRIAL ONLY until one is picked: small icons with real depth. Six circles lie flat on the ground in a ring and curve up
 * until their tips meet and point at the sky; in the V ones the whole shape also turns like a vortex and each circle is
 * wavy. They are pictures of a computed surface with light and soft shadows, as flat shapes can't show the curve.
 *
 * Each is a 320 by 320 picture, and a 32 by 32 one for the browser's tab. They look the same on dark and on light.
 */
export type SolidPick = `S${1 | 2 | 3 | 4}` | `V${1 | 2 | 3 | 4 | 5 | 6}`;
const FILES = import.meta.glob<string>('./logo-3d/*.{webp,png}', { eager: true, query: '?url', import: 'default' });
export const STRAIGHT: SolidPick[] = ['S1', 'S2', 'S3', 'S4'];
export const VORTEX: SolidPick[] = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
export const solidFile = (pick: SolidPick) => FILES[`./logo-3d/${pick}.webp`];
export const solidTab = (pick: SolidPick) => FILES[`./logo-3d/${pick}-tab.png`];
