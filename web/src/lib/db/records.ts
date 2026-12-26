/**
 * Words from prebuilt records (build/site/featured.json, the per-word files' shape) as a
 * `Data`, for pages built ahead of time. Words a meaning lists that have no record of their
 * own stand in as partial words.
 */
import { expandConcept, expandEntry, stubEntry, type WordRecord } from './pack';
import type { Data, Entry, Manifest, TagCategory } from '../types';

export function indexRecords(records: Record<string, WordRecord>, tags: Record<string, TagCategory>, manifest: Manifest): Data {
	const data: Data = { concepts: {}, tags, entries: new Map(), byConcept: new Map(), manifest };
	for (const [id, rec] of Object.entries(records)) {
		const { entry, own } = expandEntry(id, rec.e);
		data.entries.set(id, entry);
		Object.assign(data.concepts, own);
		for (const [cid, c] of Object.entries(rec.c)) data.concepts[cid] ??= expandConcept(c);
	}
	for (const rec of Object.values(records)) {
		for (const [cid, refs] of Object.entries(rec.q)) {
			if (data.byConcept.has(cid)) continue;
			const list: Entry[] = [];
			for (const ref of refs) {
				let e = data.entries.get(ref[0]);
				if (!e) {
					e = stubEntry(ref, cid);
					data.entries.set(e.id, e);
				} else if (e.partial && !e.senses.some((s) => s.concept === cid)) e.senses.push(stubEntry(ref, cid).senses[0]);
				list.push(e);
			}
			data.byConcept.set(cid, list);
		}
	}
	for (const e of data.entries.values()) {
		if (e.partial) continue;
		for (const s of e.senses) {
			const list = data.byConcept.get(s.concept) ?? [];
			if (!list.includes(e)) list.push(e);
			data.byConcept.set(s.concept, list);
		}
	}
	return data;
}
