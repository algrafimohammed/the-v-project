import { error } from '@sveltejs/kit';
import { isLocale, LOCALE_DIR, t } from '#lib/i18n.ts';
import type { RequestHandler } from './$types';

export const prerender = true;
export const trailingSlash = 'never';

/**
 * The name and icon a phone uses when the site is put on its home screen. It opens in the browser as before
 * ('browser'): nothing offers to install it.
 */
export const GET: RequestHandler = ({ params }) => {
	if (!isLocale(params.locale)) error(404, 'Not found');
	const name = t(params.locale).siteName;
	const icon = (file: string, size: number, purpose: 'any' | 'maskable' | 'monochrome') => ({ src: `../icons/${file}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose });
	return new Response(
		JSON.stringify({
			name,
			short_name: name,
			lang: params.locale,
			dir: LOCALE_DIR[params.locale],
			start_url: './',
			scope: '../',
			display: 'browser',
			background_color: '#fbfaf7',
			theme_color: '#fbfaf7',
			icons: [icon('icon-192', 192, 'any'), icon('icon-512', 512, 'any'), icon('icon-full-512', 512, 'maskable'), icon('icon-mono-512', 512, 'monochrome')]
		}),
		{ headers: { 'Content-Type': 'application/manifest+json' } }
	);
};
