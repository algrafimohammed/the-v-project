/** One file of a dictionary download (engine.ts), on a connection that may break. */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
class HttpError extends Error {}

/** Seconds waited before each new try, when the connection breaks in the middle of a download. */
const RETRIES = [1, 2, 4, 8];

/** One part's bytes. When the connection breaks, it goes on from where it was, so a poor line loses little. `begun`: other parts came before it. */
export async function* part(url: string, size: number, begun: boolean, wait = sleep): AsyncGenerator<Uint8Array> {
	let got = 0;
	for (let tries = 0; ; tries++) {
		try {
			const res = await fetch(url, got ? { headers: { Range: `bytes=${got}-` } } : undefined);
			if (!res.ok || !res.body) throw new HttpError(`${url.split('/').pop()}: HTTP ${res.status}`);
			if (res.status === 206 && !res.headers.get('content-range')?.endsWith(`/${size}`)) throw new HttpError('another file');
			// A server that doesn't know ranges sends all of it again: what is here already is passed over.
			let skip = res.status === 206 ? 0 : got;
			const reader = res.body.getReader();
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				if (skip >= value.byteLength) {
					skip -= value.byteLength;
					continue;
				}
				const fresh = skip ? value.subarray(skip) : value;
				skip = 0;
				got += fresh.byteLength;
				tries = 0;
				yield fresh;
			}
			return;
		} catch (e) {
			// Nothing came at all, or the server said no: that is no broken connection.
			if (e instanceof HttpError || !(got || begun) || got >= size || tries >= RETRIES.length) throw e;
			await wait(RETRIES[tries] * 1000);
		}
	}
}
