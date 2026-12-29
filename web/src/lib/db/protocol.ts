/** Messages between the app and its database worker (worker.ts), and between the workers of its tabs. */
import { STORED_NAME } from '../name';
export type Kind = 'core' | 'full';

export interface InstalledDb {
	kind: Kind;
	version: string;
	file?: string;
	memory?: boolean;
	/** A database of an older version of the app: the word files take its place as soon as they can. */
	old?: boolean;
}
/** The folder in the browser's private files where the word files are. */
export const WORDS_AT = `${STORED_NAME}-words`;
/** Where versions of the app before December 2026 kept SQLite databases: "." and the pool's name, then SQLite's own folder for them. */
export const POOL = STORED_NAME;
export const FILES_AT = [`.${POOL}`, '.opaque'];

/** A file to download, and what it is called on the device. */
export interface FileInfo {
	name: string;
	base: string;
	parts: { name: string; bytes: number }[];
}

/** What is on the device per language, the best (full before core) first; under "shared", the files of meanings that languages share. */
export type Installed = Record<string, InstalledDb[]>;

/** What every tab can read: whether it is kept on the device, and each language's databases. */
export interface State {
	/** False when words are only in memory: this browser can't keep files, or something else holds them. */
	opfs: boolean;
	installed: Installed;
}

export interface SearchRow {
	id: string;
	score: number;
	fuzzy: boolean;
	pop: number;
	j: string;
}

export interface Req {
	id: number;
	op: string;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	args: any;
}

/** What concerns every tab: a download's progress and end, and what is on the device after a change. */
export type News =
	| { type: 'progress'; lang: string; kind: Kind; loaded: number; total: number }
	| { type: 'done'; lang: string; kind: Kind }
	| ({ type: 'state' } & State);

export type Res = { type: 'result'; id: number; ok: true; result: unknown } | { type: 'result'; id: number; ok: false; error: string } | News;

/**
 * Between tabs. One tab holds the databases (it has the lock); the others ask it. "who" and "ping" look
 * for it, "holder" is its answer and what it says when it takes over. Answers to an "ask" go to the
 * asking tab's own channel (`${CHANNEL}:${from}`), so the other tabs never have to unpack them.
 *
 * The number is the version of these messages: change it with them, so that tabs still running an older
 * version of the app don't misread them. The lock stands for the word files: whoever has it writes them.
 */
export const CHANNEL = `${STORED_NAME}-db-2`;
export const LOCK = WORDS_AT;
export type TabMsg =
	| { t: 'who'; from: string }
	| { t: 'ping' }
	| { t: 'holder'; id: string; state?: State }
	| { t: 'ask'; from: string; req: Req }
	| { t: 'answer'; res: Res }
	| { t: 'news'; news: News };
