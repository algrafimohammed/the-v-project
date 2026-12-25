/**
 * The last things read, up to a number of them: reading on doesn't fill the memory. What has gone is
 * read again from the device or the browser's cache when it is needed.
 */
export class Recent<V> {
	private kept = new Map<string, V>();
	constructor(private most: number) {}

	get(key: string): V | undefined {
		const v = this.kept.get(key);
		if (v !== undefined) {
			// Used again: it is the newest now.
			this.kept.delete(key);
			this.kept.set(key, v);
		}
		return v;
	}

	set(key: string, v: V) {
		this.kept.delete(key);
		this.kept.set(key, v);
		if (this.kept.size > this.most) this.kept.delete(this.kept.keys().next().value!);
	}

	delete(key: string) {
		this.kept.delete(key);
	}
}
