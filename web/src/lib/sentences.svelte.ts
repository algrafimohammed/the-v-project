import { dictionary } from './dictionary.svelte';
import type { Locale } from './i18n';
import type { Sentence, SentenceNote } from './sentences';

/** The study board's sentences and their notes, read when a board first has one. */
class Sentences {
	list = $state.raw<Sentence[] | null>(null);
	private notes = $state.raw<Partial<Record<Locale, Record<string, SentenceNote>>>>({});
	/** They couldn't be reached. */
	failed = $state(false);
	private asked = new Set<Locale>();

	async load(locale: Locale) {
		if (this.asked.has(locale)) return;
		this.asked.add(locale);
		this.failed = false;
		try {
			const [list, notes] = await Promise.all([dictionary.sentenceFile('list.json'), dictionary.sentenceFile(`notes-${locale}.json`)]);
			if (!Array.isArray(list)) throw new Error('no sentences');
			this.list = list as Sentence[];
			this.notes = { ...this.notes, [locale]: notes as Record<string, SentenceNote> };
		} catch {
			this.asked.delete(locale);
			this.failed = true;
		}
	}
	find = (id: string) => this.list?.find((s) => s.id === id);
	note = (locale: Locale, id: string | undefined): SentenceNote | undefined => (id ? this.notes[locale]?.[id] : undefined);
}
export const sentences = new Sentences();
