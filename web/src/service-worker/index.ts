/**
 * Keeps the site itself on the device, so it opens offline as the dictionaries do (they live
 * in the origin private file system, not here). Pages and code: from the network when it
 * answers, else from this cache. Per-word files: kept once read, as they never change (their
 * folder carries the data version). Dictionary downloads (*.bin) pass straight through.
 */
import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { resolve } from '$app/paths';
import { self as sw } from '$app/service-worker';
import { adsOn } from '#lib/ads.ts';
import { ADS_CACHE, ADS_FLAG, openForAds } from '#lib/ads-policy.ts';
import { FILES_AT } from '#lib/db/protocol.ts';

// The lists hold paths without the slash in front; requests are matched by the whole path.
const at = (list: { path: string }[]) => list.map((f) => resolve('/') + f.path);
const build = at(immutable);
const SHELL = `shell-${version}`;
const WORDS = 'words';
/** Where typed sentences keep the translator and their other files themselves (lib/typed/files.ts). */
const TYPED = 'typed';
/** Word, meaning and etymology files: their folder carries the data's version, so they never change. */
const VERSIONED = /\/data\/(?:[a-z]{2}|concepts|ety|sentences)\/([0-9a-f]+)\//;
// Some hosts say a file varies by who asks for it (vite preview: "Vary: Origin"). These files don't, and
// going by it would leave the kept copy unfound offline, because the page asks for it differently.
const ANY = { ignoreVary: true };
/** Fonts only the font choice in the settings uses (src/routes/[locale]/+layout.svelte), and .woff copies for browsers too old to run this. */
const OPTIONAL = /\/(?:noto-sans-arabic|amiri|atkinson-hyperlegible)-[^/]+\.woff2$/;
const NEVER = /\.woff$/;
/** SQLite: only a device with dictionaries from before the word files needs it, until they have been replaced. */
const OLD = /\/workers\/(?:chunks\/legacy|assets\/sqlite3)-/;
const LATER = build.filter((f) => OPTIONAL.test(f));
const ASSETS = [
	...build.filter((f) => !OPTIONAL.test(f) && !NEVER.test(f) && !OLD.test(f)),
	// _headers is read by the host, never served, so it can't be cached.
	...at(assets).filter((f) => !f.startsWith('/data/') && !f.startsWith('/typed/') && f !== '/_headers'),
	// The screens of every language; word pages are many and load from the network.
	...at(prerendered).filter((p) => !p.includes('/word/'))
];

/** Behind whatever the page itself is reading. */
const quietly = (files: string[]) => files.map((f) => new Request(f, { priority: 'low' }));

/** Whether the device has dictionaries of a version of the app before December 2026. */
const oldFiles = async () => {
	// An older browser has no such place, and so no such files: the app is kept there all the same.
	if (!navigator.storage?.getDirectory) return false;
	return navigator.storage.getDirectory().then((d) => d.getDirectoryHandle(FILES_AT[0])).then(
		() => true,
		() => false
	);
};

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(SHELL)
			.then(async (c) => c.addAll(quietly([...ASSETS, ...((await oldFiles()) ? build.filter((f) => OLD.test(f)) : [])])))
			.then(() => sw.skipWaiting())
	);
});

/** The other fonts, so they can be chosen offline too; not on mobile data or a device saving data, where one is kept once it is chosen. */
async function keepFonts() {
	const cache = await caches.open(SHELL);
	const line = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string } }).connection;
	if (line?.saveData || line?.type === 'cellular') return;
	const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
	await cache.addAll(quietly(LATER.filter((f) => !have.has(f))));
}

/** Fonts kept with the version before this one. */
async function handOver() {
	const cache = await caches.open(SHELL);
	for (const f of LATER) {
		const hit = await caches.match(f, ANY);
		if (hit) await cache.put(f, hit);
	}
}

/**
 * Files of data the site doesn't have any more go, unless another tab is open: it may have opened with
 * them, and without a connection it has no others. The next version finds them.
 */
async function dropOldWords() {
	if ((await sw.clients.matchAll({ type: 'window', includeUncontrolled: true })).length > 1) return;
	const res = await fetch(resolve('/') + 'data/manifest.json', { cache: 'no-cache' });
	if (!res.ok) return;
	const m = (await res.json()) as { languages: Record<string, { version: string }>; concepts?: { version: string }; etymology?: { version: string }; sentences?: { version: string } };
	const now = new Set([...Object.values(m.languages), m.concepts, m.etymology, m.sentences].map((x) => x?.version));
	const cache = await caches.open(WORDS);
	for (const req of await cache.keys()) if (!now.has(VERSIONED.exec(new URL(req.url).pathname)?.[1])) await cache.delete(req);
}

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		handOver()
			.then(() => caches.keys())
			.then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== WORDS && k !== TYPED && !(k === ADS_CACHE && adsOn())).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
			.then(() => void Promise.all([keepFonts(), dropOldWords()]).catch(() => {}))
	);
});

/** How long the network may take before the copy from the last visit shows instead, in milliseconds. */
const PATIENCE = 4000;

/** From the network; from the cache when there is no connection, or one so poor that nothing comes. */
async function networkFirst(event: FetchEvent, cacheName: string): Promise<Response> {
	const request = event.request;
	const cache = await caches.open(cacheName);
	const kept = async () => (await cache.match(request, { ...ANY, ignoreSearch: request.mode === 'navigate' })) ?? (await caches.match(request, { ...ANY, ignoreSearch: true }));
	const fresh = fetch(request).then((res) => {
		if (res.ok) event.waitUntil(cache.put(request, res.clone()));
		return res;
	});
	// It goes on after the kept copy has been given, for the next visit.
	event.waitUntil(fresh.catch(() => {}));
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<void>((r) => (timer = setTimeout(r, PATIENCE)));
	try {
		return (await Promise.race([fresh, late.then(kept)])) ?? (await fresh);
	} catch (e) {
		const hit = await kept();
		if (hit) return hit;
		throw e;
	} finally {
		clearTimeout(timer);
	}
}

async function cacheFirst(request: Request, cacheName: string): Promise<Response> {
	const hit = await caches.match(request, ANY);
	if (hit) return hit;
	const res = await fetch(request);
	if (res.ok) (await caches.open(cacheName)).put(request, res.clone());
	return res;
}

/**
 * A page, for someone who allowed ads: with the policy Google's code needs (ads-policy.ts). Everyone else
 * gets it as the host sent it, and so does everyone on the Persian pages, which have no ads.
 */
async function forReader(page: Promise<Response>, path: string): Promise<Response> {
	const res = await page;
	// By the page's own language: an English page about a Persian word (/en/word/fa/…) has them.
	if (path.slice(resolve('/').length).split('/')[0] === 'fa') return res;
	const allowed = await caches.match(ADS_FLAG, { cacheName: ADS_CACHE }).catch(() => undefined);
	return allowed ? openForAds(res) : res;
}

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== sw.location.origin) return;
	const path = url.pathname;
	if (path.endsWith('.bin')) return;
	// The engine's script, which the browser itself asks for: the page has put it there.
	if (path.startsWith('/typed/') && path.endsWith('.js')) {
		event.respondWith(caches.match(req, { ...ANY, cacheName: TYPED }).then((hit) => hit ?? fetch(req)));
		return;
	}
	if (path.startsWith('/data/')) {
		// Versioned folders never change; the manifest and tag labels do.
		if (VERSIONED.test(path)) event.respondWith(cacheFirst(req, WORDS));
		else event.respondWith(networkFirst(event, SHELL));
		return;
	}
	// Files under _app/immutable never change. Any that the build list leaves out are kept the first time
	// they load, so they still open offline once the browser's own cache has expired them.
	if (build.includes(path) || path.startsWith('/_app/immutable/')) event.respondWith(cacheFirst(req, SHELL));
	else if (adsOn() && req.mode === 'navigate') event.respondWith(forReader(networkFirst(event, SHELL), path));
	else event.respondWith(networkFirst(event, SHELL));
});
