/** One store in the browser's bigger place for a site's data (IndexedDB), opened for each use so that no tab holds it. */
export function deviceStore(db: string, name: string, keyPath: string) {
	return <T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
		new Promise((resolve, reject) => {
			const open = indexedDB.open(db, 1);
			open.onupgradeneeded = () => open.result.createObjectStore(name, { keyPath });
			open.onerror = () => reject(open.error);
			open.onsuccess = () => {
				const tx = open.result.transaction(name, mode);
				const req = run(tx.objectStore(name));
				tx.oncomplete = () => (open.result.close(), resolve(req.result));
				tx.onerror = tx.onabort = () => (open.result.close(), reject(tx.error));
			};
		});
}
