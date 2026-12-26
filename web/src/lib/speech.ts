import type { Lang } from './i18n';
import { cantHear, here } from './mic';

/**
 * Reading aloud and speaking into a search box, with the browser's own speech (Web Speech API).
 * Nothing leaves the device through the app; some browsers send speech input to their maker's
 * service, which is why speaking into a box stays off until it is switched on in the settings.
 */
const VOICE_LANG: Record<string, string> = { ar: 'ar-SA', en: 'en-US', it: 'it-IT', fa: 'fa-IR' };

export function canSpeak(): boolean {
	return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/** Reads the text aloud in its language, stopping anything already being read. */
export function speak(text: string, lang: Lang | string): void {
	if (!canSpeak() || !text.trim()) return;
	const u = new SpeechSynthesisUtterance(text);
	u.lang = VOICE_LANG[lang] ?? lang;
	const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(String(lang).toLowerCase()));
	if (voice) u.voice = voice;
	speechSynthesis.cancel();
	speechSynthesis.speak(u);
}

export type Recognition = {
	lang: string;
	interimResults: boolean;
	maxAlternatives: number;
	processLocally?: boolean;
	onstart: (() => void) | null;
	onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
	onend: (() => void) | null;
	onerror: ((ev: { error?: string }) => void) | null;
	start(): void;
	abort(): void;
};
type RecognitionClass = (new () => Recognition) & {
	available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
};

function recognitionClass(): RecognitionClass | null {
	if (typeof window === 'undefined') return null;
	const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
	return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Why nothing was heard: each has its own words in the messages. */
export type Unheard = 'unsupported' | 'stuck' | 'setup' | 'denied' | 'nomic' | 'nothing' | 'network' | 'language';

/** What a recognition error means for the person; null for one they caused themselves by stopping. */
export function reasonFor(error: string | undefined): Unheard | null {
	switch (error) {
		case 'aborted':
			return null;
		case 'not-allowed':
			return 'denied';
		case 'service-not-allowed':
			return 'unsupported';
		case 'audio-capture':
			return 'nomic';
		case 'network':
			return 'network';
		case 'language-not-supported':
			return 'language';
		default:
			return 'nothing';
	}
}

/** How long to wait for the browser to start listening once it may use the microphone. */
const START_WAIT = 5000;
/** And while the browser is still asking the person whether it may. */
const ASK_WAIT = 30000;

/**
 * Listens once in the given language and hands over what was heard, or says why nothing was.
 * Returns a function that stops listening; after it, or after an end, nothing more is called.
 */
export function listen(lang: Lang | string, onText: (text: string) => void, onEnd: (why: Unheard | null) => void): () => void {
	let done = false;
	let r: Recognition | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const finish = (why: Unheard | null) => {
		if (done) return;
		done = true;
		clearTimeout(timer);
		onEnd(why);
	};
	const at = here();
	const R = recognitionClass();
	if (!R || cantHear(at.browser, at.system, lang)) {
		// Never in the same step as the press: the button shows that it was pressed first.
		queueMicrotask(() => finish(at.browser === 'brave' && lang !== 'en' && R ? 'language' : 'unsupported'));
		return () => finish(null);
	}
	const code = VOICE_LANG[lang] ?? lang;
	const go = (local: boolean) => {
		if (done) return;
		r = new R();
		r.lang = code;
		r.interimResults = false;
		r.maxAlternatives = 1;
		if (local) r.processLocally = true;
		let heard = false;
		let started = false;
		let why: Unheard | null = null;
		r.onstart = () => {
			started = true;
			clearTimeout(timer);
		};
		r.onresult = (ev) => {
			const text = (ev.results[0]?.[0]?.transcript ?? '').trim();
			if (text && !done) {
				heard = true;
				onText(text);
			}
		};
		r.onerror = (ev) => {
			why = reasonFor(ev?.error);
			if (ev?.error === 'aborted') heard = true;
		};
		r.onend = () => finish(heard ? null : (why ?? 'nothing'));
		// Some browsers have the button's machinery but nothing behind it, and never answer.
		const giveUp = () => {
			r?.abort();
			finish('stuck');
		};
		const wait = (ms = START_WAIT) => {
			clearTimeout(timer);
			if (!done && !started) timer = setTimeout(giveUp, ms);
		};
		const asked = navigator.permissions?.query({ name: 'microphone' as PermissionName });
		if (asked) asked.then((p) => {
				p.onchange = () => wait();
				wait(p.state === 'prompt' ? ASK_WAIT : START_WAIT);
			}).catch(() => wait());
		else wait();
		try {
			r.start();
		} catch {
			finish('unsupported');
		}
	};
	// Brave and Firefox hear only with a model of their own on the device; the app never starts that download.
	if ((at.browser === 'brave' && at.system !== 'android') || at.browser === 'firefox') {
		if (R.available) R.available({ langs: [code], processLocally: true }).then((a) => (a === 'available' ? go(true) : finish('setup')), () => finish('setup'));
		else queueMicrotask(() => finish('setup'));
	} else go(false);
	return () => {
		const was = r;
		finish(null);
		was?.abort();
	};
}
