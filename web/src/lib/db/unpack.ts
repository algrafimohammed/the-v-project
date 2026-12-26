/** A download's bytes, unpacked when they are gzip: a server may have unpacked them already. */
export async function unpacked(raw: ReadableStream<Uint8Array>): Promise<ReadableStream<Uint8Array>> {
	const reader = raw.getReader();
	// Two bytes say which it is, and the first piece can be a single one.
	const start: Uint8Array[] = [];
	let n = 0;
	while (n < 2) {
		const { done, value } = await reader.read();
		if (done) break;
		start.push(value);
		n += value.byteLength;
	}
	if (!n) throw new Error('empty download');
	const [a, b] = start.flatMap((x) => [...x.subarray(0, 2)]);
	const rest = new ReadableStream<Uint8Array>({
		start(ctrl) {
			for (const x of start) ctrl.enqueue(x);
		},
		async pull(ctrl) {
			const { done, value } = await reader.read();
			if (done) ctrl.close();
			else ctrl.enqueue(value);
		}
	});
	return a === 0x1f && b === 0x8b ? rest.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>) : rest;
}
