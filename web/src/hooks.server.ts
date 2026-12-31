import type { Handle } from '@sveltejs/kit/hooks';
import { isLocale, LOCALE_DIR, DEFAULT_LOCALE } from '#lib/i18n.ts';
import { LOGO_SCRIPT } from '#lib/logo-colors.ts';

/** Puts the logo's colours in the head (logo-colors.ts) and sets <html lang dir> from the first path segment, so every prerendered page is correct without JavaScript. */
export const handle: Handle = async ({ event, resolve }) => {
	const first = event.url.pathname.split('/')[1] ?? '';
	const locale = isLocale(first) ? first : DEFAULT_LOCALE;
	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', locale).replace('%dir%', LOCALE_DIR[locale]).replace('%logo-script%', () => LOGO_SCRIPT)
	});
};
