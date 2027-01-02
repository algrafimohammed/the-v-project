import { unpack } from './pack.ts';

/**
 * The files typed sentences need (scripts/typed-files.mjs writes them): read once from the site, then kept on
 * the device in a place of their own, so that a sentence can be translated without a connection.
 */
export const KEPT = 'typed';
export interface Manifest {
	version: string;
	/** Bytes of each file as it is downloaded. */
	files: Record<string, number>;
}
export interface Place {
	/** Where the site keeps them: "…/typed". */
	at: string;
	version: string;
}

const box = () => (typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(KEPT).catch(() => null));
const address = (p: Place, name: string) => `${p.at}/${p.version}/${name}`;

/** Which of them the device has already. */
export async function have(p: Place, names: string[]): Promise<Set<string>> {
	const c = await box();
	const on = await Promise.all(names.map((n) => c?.match(address(p, n))));
	return new Set(names.filter((_, i) => on[i]));
}
/** Files of a version the site has no more. */
export async function dropOthers(p: Place) {
	const c = await box();
	for (const r of (await c?.keys()) ?? []) if (!r.url.includes(`/${p.version}/`)) await c!.delete(r);
}

/** One of them as it is kept. `got` hears of the bytes as they come from the site. */
async function whole(p: Place, name: string, got: (bytes: number) => void): Promise<Blob> {
	const c = await box();
	const url = address(p, name);
	const hit = await c?.match(url);
	if (hit) return hit.blob();
	// The browser's own store would hold a second copy.
	const res = await fetch(url, { cache: 'no-store' });
	if (!res.ok || !res.body) throw new Error(`${name}: ${res.status}`);
	const parts: Uint8Array<ArrayBuffer>[] = [];
	for (const r = res.body.getReader(); ; ) {
		const { done, value } = await r.read();
		if (done) break;
		parts.push(value as Uint8Array<ArrayBuffer>);
		got(value.length);
	}
	const b = new Blob(parts);
	// A device without room for it translates all the same, and reads it again next time.
	await c?.put(url, new Response(b, { headers: { 'content-type': name.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' } })).catch(() => {});
	return b;
}
export const read = async (p: Place, name: string, got: (bytes: number) => void) => unpack(await whole(p, name, got));
/** A script of the site's own, as a module. */
export const script = (p: Place, name: string, got: (bytes: number) => void) => whole(p, name, got).then(() => address(p, name));
