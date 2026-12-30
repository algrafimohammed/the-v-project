/// <reference lib="webworker" />
/**
 * One dictionary for every tab. Each tab has one of these workers, and all of them ask for one lock. The
 * worker that has it opens the databases (engine.ts) and answers for every tab; the others pass their
 * tab's requests to it and wait in line for the lock. When the holder's tab closes, crashes or rests, the
 * browser gives the lock to the next in line, which opens the databases; whatever was not answered yet is
 * asked again there, so nobody loses a search. A tab that only asks has SQLite's code at hand, to take
 * over without a connection too, but doesn't start it or read any words.
 *
 * It works alone, as if it were the only tab, with words in memory and in the per-word files:
 * - in a browser without locks or channels between tabs;
 * - when the holder has gone silent (a phone can put its tab to sleep), until it answers again;
 * - while a tab with an older version of the app has the files, until that one closes.
 */
import type { News, Req, Res, State, TabMsg } from './protocol';
import { CHANNEL, LOCK } from './protocol';

type Engine = typeof import('./engine');

/** How long to wait for files that another page has yet to let go of, before going on without them. */
const PATIENCE = 3000;
/** Seconds without a word from the holder, while something waits for it, before this tab goes on alone. */
const SILENCE = 5;

const post = (msg: Res) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg);
const newName = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

const me = newName();
const shared = !!navigator.locks && typeof BroadcastChannel !== 'undefined';
const channel = shared ? new BroadcastChannel(CHANNEL) : null;
const send = (msg: TabMsg) => channel?.postMessage(msg);

/** This tab's requests that have no answer yet. */
const mine = new Map<number, Req>();
/** The name this worker goes by as the holder; empty while another tab is, or none. */
let holding = '';
/** The holder this tab asks, once it has been heard. */
let holder = '';
let alone = false;
/** Counts the changes of who answers: an answer from before the last one is not waited for any more. */
let turn = 0;

/* ---- Answering: as the holder, or alone ---- */

let engine: Promise<Engine> | null = null;
/** Work running here for any tab. */
let jobs = 0;
let idleAsks: number[] = [];

/** News for every tab, this one included. A tab on its own has news only for itself. */
function tell(news: News) {
	if (holding) send({ t: 'news', news });
	if (holding || alone) post(news);
}

let code: Promise<Engine> | null = null;
/** The code that opens the databases, read but not started. */
function readCode(): Promise<Engine> {
	code ??= import('./engine').then((e) => {
		// What reads an older version's databases comes when it can: the rest doesn't wait for it.
		void e.ready().catch(() => {});
		return e;
	});
	code.catch(() => (code = null));
	return code;
}

async function startEngine(): Promise<Engine> {
	const e = await readCode();
	await e.start(tell);
	return e;
}

/** The engine of a tab on its own. One that couldn't start (no connection, say) is started again for the next request. */
function ownEngine(): Promise<Engine> {
	if (engine) return engine;
	const e = shared ? startEngine() : startEngine().then(async (x) => (await openFiles(x), x));
	engine = e;
	// Alone, this tab has only what it opened itself, not what the holder had: the page hears it before any answer.
	if (shared) void e.then((x) => alone && post({ type: 'state', ...x.state() }), () => {});
	e.catch(() => engine === e && (engine = null));
	return e;
}

/** Opens the files, or goes on in memory and keeps trying while another page has them. */
async function openFiles(e: Engine) {
	let got = await e.openFiles(PATIENCE);
	if (got !== 'busy') return;
	void (async () => {
		// Often at first, as a crashed page may only be slow to let go; then now and then.
		for (let n = 0; got === 'busy'; n++) {
			await new Promise((r) => setTimeout(r, n < 20 ? 500 : PATIENCE));
			got = await e.openFiles(0);
		}
		if (got === 'open') tell({ type: 'state', ...e.state() });
	})();
}

async function work(req: Req): Promise<Res> {
	jobs++;
	try {
		const e = await (alone ? ownEngine() : engine!);
		return { type: 'result', id: req.id, ok: true, result: await e.run(req.op, req.args) };
	} catch (e) {
		return { type: 'result', id: req.id, ok: false, error: e instanceof Error ? e.message : String(e) };
	} finally {
		jobs--;
		// After the answer has been sent.
		setTimeout(tellIdle);
	}
}

function tellIdle() {
	if (jobs || mine.size) return;
	for (const id of idleAsks) post({ type: 'result', id, ok: true, result: null });
	idleAsks = [];
}

/* ---- Asking ---- */

/** Hands one of this tab's requests to whoever answers now; with nobody yet, it waits. */
function pass(req: Req) {
	if (holding || alone) {
		const asked = turn;
		void work(req).then((res) => asked === turn && answered(res));
	} else if (holder) send({ t: 'ask', from: me, req });
	watch();
}

function passAll() {
	turn++;
	for (const req of mine.values()) pass(req);
}

function answered(res: Res) {
	if (res.type !== 'result' || !mine.delete(res.id)) return;
	post(res);
	tellIdle();
}

let silent = 0;
let watching: ReturnType<typeof setInterval> | undefined;
/** While something waits for another tab, checks that it is still there. */
function watch() {
	if (watching || holding || alone || !shared) return;
	silent = 0;
	watching = setInterval(() => {
		if (!mine.size || holding || alone) {
			clearInterval(watching);
			watching = undefined;
		} else if (++silent > SILENCE) goAlone();
		else send({ t: 'ping' });
	}, 1000);
}

function goAlone() {
	alone = true;
	holder = '';
	// Opened before, it says again what it has: the page went by the holder's word since.
	if (engine) void engine.then((e) => alone && post({ type: 'state', ...e.state() }), () => {});
	else void ownEngine().catch(() => {});
	passAll();
}

/** The holder spoke: from now on it answers. */
function heard(id: string, state?: State) {
	silent = 0;
	if (holding) return;
	void readCode().catch(() => {});
	if (state) post({ type: 'state', ...state });
	if (holder === id) return;
	holder = id;
	if (alone) {
		alone = false;
		void engine?.then((e) => !holding && !alone && e.closeAll(), () => {});
		// What is on the device is the holder's to say.
		send({ t: 'who', from: me });
	}
	passAll();
}

/** Has the lock, for as long as this worker lives. */
async function hold() {
	const e = startEngine();
	engine = e.then(async (x) => (await openFiles(x), x));
	holding = newName();
	holder = '';
	alone = false;
	send({ t: 'holder', id: holding });
	passAll();
	try {
		tell({ type: 'state', ...(await engine).state() });
	} catch (err) {
		// The code itself couldn't be loaded (no connection, and not kept): the next in line may have it.
		console.warn('The dictionaries could not be opened in this tab:', err);
		holding = '';
		engine = null;
		throw err;
	}
	await new Promise(() => {});
}

if (channel) {
	channel.onmessage = ({ data }: MessageEvent<TabMsg>) => {
		if (data.t === 'holder') heard(data.id, data.state);
		else if (data.t === 'news') {
			if (!holding && !alone) post(data.news);
		} else if (!holding) return;
		else if (data.t === 'ping') send({ t: 'holder', id: holding });
		else if (data.t === 'who') {
			send({ t: 'holder', id: holding });
			void engine!.then((e) => reply(data.from, { t: 'holder', id: holding, state: e.state() }), () => {});
		} else if (data.t === 'ask') void work(data.req).then((res) => reply(data.from, { t: 'answer', res }));
	};
	const own = new BroadcastChannel(`${CHANNEL}:${me}`);
	own.onmessage = ({ data }: MessageEvent<TabMsg>) => {
		if (data.t === 'holder') heard(data.id, data.state);
		else if (data.t === 'answer' && !holding && !alone) answered(data.res);
	};
	const line = () => navigator.locks.request(LOCK, hold).catch(() => setTimeout(line, 5000));
	void line();
	send({ t: 'who', from: me });
} else {
	alone = true;
	void ownEngine().catch(() => {});
}

/** The tabs that asked lately, each with its own channel. */
const askers = new Map<string, BroadcastChannel>();
function reply(to: string, msg: TabMsg) {
	const ch = askers.get(to) ?? new BroadcastChannel(`${CHANNEL}:${to}`);
	askers.delete(to);
	askers.set(to, ch);
	ch.postMessage(msg);
	// A closed tab says nothing, so the one that has been quiet longest goes.
	if (askers.size > 20) {
		const [old, c] = askers.entries().next().value!;
		c.close();
		askers.delete(old);
	}
}

self.onmessage = ({ data: req }: MessageEvent<Req>) => {
	if (req.op === 'idle') {
		idleAsks.push(req.id);
		tellIdle();
		return;
	}
	mine.set(req.id, req);
	pass(req);
};
