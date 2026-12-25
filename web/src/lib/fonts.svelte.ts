/**
 * Fonts the person added to the font menu from files on their device. The files stay on this device
 * (IndexedDB); nothing is sent anywhere. The chosen one is drawn first for every language, with the
 * app's own fonts behind it for letters it doesn't have.
 */
export interface OwnFont {
	id: string;
	name: string;
}
const DB = 'own-fonts';
const CHOSEN = 'own-font';
/** The CSS family an added font is drawn with. */
export const OWN_FAMILY = 'Own Font';
/** Larger files are not fonts for reading on screen, and would fill the device. */
export const MAX_FONT_BYTES = 30 * 1024 * 1024;

function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		const open = indexedDB.open(DB, 1);
		open.onupgradeneeded = () => open.result.createObjectStore('fonts', { keyPath: 'id' });
		open.onerror = () => reject(open.error);
		open.onsuccess = () => {
			const tx = open.result.transaction('fonts', mode);
			const req = run(tx.objectStore('fonts'));
			tx.oncomplete = () => (open.result.close(), resolve(req.result));
			tx.onerror = tx.onabort = () => (open.result.close(), reject(tx.error));
		};
	});
}

class Fonts {
	list = $state<OwnFont[]>([]);
	/** The added font in use, when the font choice is one of the person's own. */
	chosen = $state<string | null>(null);
	private face: FontFace | null = null;
	loaded = false;

	async load() {
		if (this.loaded || typeof indexedDB === 'undefined') return;
		this.loaded = true;
		// Another tab added a font, chose another or deleted it.
		window.addEventListener('storage', (e) => {
			if (e.key !== CHOSEN && e.key !== null) return;
			this.another();
			this.again();
		});
		await this.again();
	}

	private async again() {
		const mine = this.turn;
		try {
			this.chosen = localStorage.getItem(CHOSEN);
			const all = await store<{ id: string; name: string; data: ArrayBuffer }[]>('readonly', (s) => s.getAll());
			this.list = all.map(({ id, name }) => ({ id, name }));
			const f = all.find((x) => x.id === this.chosen);
			if (!f) {
				if (this.face) document.fonts.delete(this.face);
				this.face = null;
				return;
			}
			const face = await this.read(f.data);
			// The person may have chosen another meanwhile, or deleted this one.
			if (mine === this.turn && this.chosen === f.id) this.draw(face);
		} catch {
			/* private mode, or no storage: only the app's own fonts */
		}
	}

	/** Counts the choices made, so a font that took long to read doesn't replace a later choice. */
	private turn = 0;
	/** The kept font being read to be put in use. */
	private reading: string | null = null;
	/** Another font was chosen: one still being read is not put in use. */
	another() {
		this.reading = null;
		this.turn++;
	}

	private async read(data: ArrayBuffer) {
		return new FontFace(OWN_FAMILY, data).load();
	}
	private draw(face: FontFace) {
		if (this.face) document.fonts.delete(this.face);
		document.fonts.add(face);
		this.face = face;
	}

	/**
	 * Reads a font file, keeps it and puts it in use; false when another was chosen meanwhile.
	 * Throws, with the font in use as it was, when the file is no font the browser can draw or can't be kept.
	 */
	async add(file: File): Promise<boolean> {
		const mine = ++this.turn;
		this.reading = null;
		if (file.size > MAX_FONT_BYTES) throw new Error('size');
		const data = await file.arrayBuffer();
		const face = await this.read(data);
		const f = { id: `f${Date.now().toString(36)}`, name: file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').replace(/[-_]+/g, ' ').trim() || file.name };
		await store('readwrite', (s) => s.put({ ...f, data }));
		this.list = [...this.list, f];
		if (mine !== this.turn) return false;
		this.draw(face);
		this.keep(f.id);
		return true;
	}

	/** Puts a kept font in use; false when it is gone, or another was chosen meanwhile. */
	async use(id: string): Promise<boolean> {
		const mine = ++this.turn;
		this.reading = id;
		const f = await store<{ data: ArrayBuffer } | undefined>('readonly', (s) => s.get(id));
		if (!f) return false;
		const face = await this.read(f.data);
		if (mine !== this.turn) return false;
		this.reading = null;
		this.draw(face);
		this.keep(id);
		return true;
	}

	async remove(id: string) {
		// Chosen but still being read: it is not put in use any more.
		if (this.reading === id) this.another();
		await store('readwrite', (s) => s.delete(id));
		this.list = this.list.filter((f) => f.id !== id);
		if (this.chosen === id) this.keep(null);
	}

	private keep(id: string | null) {
		this.chosen = id;
		try {
			if (id) localStorage.setItem(CHOSEN, id);
			else localStorage.removeItem(CHOSEN);
		} catch {
			/* private mode */
		}
	}
}
export const fonts = new Fonts();
