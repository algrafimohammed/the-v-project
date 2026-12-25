import { resolve } from '$app/paths';

/**
 * Where the site sits, without a slash at the end: '' at the top of its address. Ask for it while a
 * component is being set up: in a prebuilt page the answer is relative to the page being drawn.
 */
export const siteBase = (): string => resolve('/').slice(0, -1);
