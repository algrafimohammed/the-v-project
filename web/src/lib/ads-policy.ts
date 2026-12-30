/**
 * The security policy of a page that may show Google's ads. Every page is sent with a strict policy that
 * lets no outside code in (static/_headers and vite.config.ts), and it stays so for everyone who hasn't
 * allowed ads. For someone who has, the service worker gives the page this policy instead: the one kind
 * Google supports for its ads, a new random number on each page that its own scripts carry
 * (https://support.google.com/adsense/answer/16283098). A list of Google's addresses wouldn't do: they change.
 */

/** The cache that tells the service worker, which can't read localStorage, that ads were allowed. */
export const ADS_CACHE = 'ads-allowed';
export const ADS_FLAG = '/ads-allowed';

/** The <meta> that tells the page's own code it has this policy, so Google's code can load. */
export const OPEN_META = 'ads-allowed';

export const adsPolicy = (nonce: string) =>
	`object-src 'none'; script-src 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https: http:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;

export function newNonce(): string {
	return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
}

/** The page with the number on its scripts, and without the strict policy in its <head>. */
export function openPage(html: string, nonce: string): string {
	return html
		.replace(/<meta\s+http-equiv="content-security-policy"[^>]*>/i, '')
		.replace(/<meta name="referrer"[^>]*>/i, '<meta name="referrer" content="strict-origin-when-cross-origin" />')
		.replace(/<script(?=[\s>])/gi, `<script nonce="${nonce}"`)
		.replace(/<link(?=[^>]*\brel="modulepreload")/gi, `<link nonce="${nonce}"`)
		.replace(/<head>/i, `<head><meta name="${OPEN_META}" content="yes" />`);
}

export function openHeaders(from: Headers, nonce: string): Headers {
	const h = new Headers(from);
	h.set('content-security-policy', adsPolicy(nonce));
	// Google checks which site an ad is on; other sites still get this one's name only, never the page.
	h.set('referrer-policy', 'strict-origin-when-cross-origin');
	// The text is changed and unpacked here.
	for (const k of ['content-length', 'content-encoding', 'etag']) h.delete(k);
	return h;
}

export async function openForAds(res: Response): Promise<Response> {
	if (!res.ok || !res.headers.get('content-type')?.includes('text/html')) return res;
	const nonce = newNonce();
	return new Response(openPage(await res.text(), nonce), { status: res.status, statusText: res.statusText, headers: openHeaders(res.headers, nonce) });
}
