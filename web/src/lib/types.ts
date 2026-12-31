import type { Lang } from './i18n';

export type Status = 'proposed' | 'approved' | 'rejected';
export type TagMap = Partial<Record<string, string[]>>;

export interface Source {
	type: 'dictionary' | 'ai' | 'human' | 'author';
	name?: string;
	date?: string;
}

export interface Sense {
	concept: string;
	/** The word with the vowels it has in this meaning, when they aren't the entry's own. */
	vocalized?: string;
	pos: string;
	status: Status;
	sources: Source[];
	tags?: TagMap;
	confidence?: number;
	example?: { text: string; translation?: string };
	/** How this word came to have this meaning, when known. */
	history?: string;
	/** A meaning no link reaches yet, so no other word is known to share it. */
	unlinked?: boolean;
	/** The English word this meaning only names ("yes" for نعم): that word is its translation. */
	names?: string;
	/** Headings it is nested under (indexes into the entry's heads), outermost first. */
	heads?: number[];
	/** This meaning is itself the heading with this index: the bubble other meanings sit in. */
	isHead?: number;
}

export interface Entry {
	id: string;
	lang: Lang;
	lemma: string;
	pos: string;
	kind: 'word' | 'phrase';
	vocalized?: string;
	translit?: string;
	variety?: string;
	forms?: string[];
	root?: string;
	/** Arabic pattern (وزن), with ف ع ل for the root's letters. */
	pattern?: string;
	/** The root came from the morphological analyzer (or the word's shape), or two AI models agreed on it: not from a dictionary. */
	rootBy?: 'analyzer' | 'ai';
	/** The words whose own entries list this one as a form of theirs (رئيس for رئيسة). */
	of?: string[];
	etymology?: string;
	/** IPA pronunciation, e.g. "/ʕajn/". */
	ipa?: string;
	/** Dictionaries some of these facts came from, e.g. ["wiktionary"]. */
	dict?: string[];
	keys: string[];
	senses: Sense[];
	/** Has example sentences to download. */
	ex?: boolean;
	/** Headings its meanings are nested under, as Wiktionary nests them (see Sense.heads). */
	heads?: string[];
	/** Known only from the word lists of meanings: the rest of the word isn't read yet. */
	partial?: boolean;
}

export interface Concept {
	kind: 'meaning' | 'use';
	/** Hand-made meanings have a gloss in all four languages, dictionary meanings in one (most in English). */
	gloss: Partial<Record<Lang, string>>;
	status: Status;
	/** The dictionary's definition, kept where the gloss is only a word or two. */
	def?: string;
	/** A meaning of one word that no link reaches yet. */
	unlinked?: boolean;
	/** Glosses machine translated into languages it has none in (a dictionary's own gloss always wins). */
	mt?: Partial<Record<Lang, string>>;
}

export interface TagCategory {
	label: Record<Lang, string>;
	values: Record<string, Record<Lang, string>>;
}

export interface WordGroup {
	group: string;
	entries: Partial<Record<Lang, string[]>>;
}

export interface PartInfo {
	name: string;
	bytes: number;
	sha256: string;
}

export interface LangFiles {
	version: string;
	entries: number;
	core_entries: number;
	core: { parts: PartInfo[]; bytes: number };
	/** `needs`: the files of shared meanings that go with it (Manifest's concepts.shared). */
	full: { parts: PartInfo[]; bytes: number; needs: string[] };
	kb: { count: number };
	eb: { count: number };
	xb: { count: number };
	/** Arabic only: words by root, and roots by a word the dictionaries don't have. */
	rt?: { count: number };
	rk?: { count: number };
}

export interface Manifest {
	format_version: number;
	data_version: string;
	languages: Record<Lang, LangFiles>;
	/** Meanings by id with their words, for a meaning whose languages aren't downloaded. */
	concepts: { version: string; cb: { count: number }; shared: Record<string, { parts: PartInfo[]; bytes: number }> };
	/** Etymology trees by word, and the words that share each earlier form. */
	etymology?: import('./etymology').EtyManifest;
	/** Sentences laid out across the languages, for the study board. */
	sentences?: { version: string; count: number };
	/** `shared_concepts`: meanings with words in two languages or more. */
	counts: { concepts: number; shared_concepts: number; entries: number; links: number; links_by_status: Record<string, number> };
}

/** The words read so far, with their meanings and the words that share each meaning. */
export interface Data {
	concepts: Record<string, Concept>;
	tags: Record<string, TagCategory>;
	entries: Map<string, Entry>;
	byConcept: Map<string, Entry[]>;
	manifest: Manifest;
}
