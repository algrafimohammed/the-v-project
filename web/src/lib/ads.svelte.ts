import { ADS, ADS_SCRIPT, ANSWER_KEY, LOOK_ONLY, adsOn, isAdCookie, isAdStorage, readAnswer, writeAnswer, type Answer, type Screen } from './ads';
import { ADS_CACHE, ADS_FLAG, OPEN_META } from './ads-policy';

type Queue = object[] & { requestNonPersonalizedAds?: number };

/** The visitor's answer about ads, what is on the screen, and Google's code once it may load. */
class Ads {
	/** Null until they answer. Asked once, and never again after a no. */
	answer = $state<Answer | null>(null);
	/** The page has read the answer, and could show an ad at all. */
	ready = $state(false);
	/** This page has the policy that lets Google's code in (ads-policy.ts). */
	open = $state(false);
	/** Set by the screens that show words. */
	words = $state<Screen['words']>('none');
	/** Google's code didn't come: blocked, or no connection. No ad is tried again on this page. */
	failed = $state(false);
	private script: Promise<void> | null = null;

	load() {
		if (this.ready || !adsOn()) return;
		// Without a service worker (some private windows) no page can be given that policy: nobody is asked.
		if (!('serviceWorker' in navigator) || !('caches' in window)) return;
		this.read();
		this.open = !!document.querySelector(`meta[name="${OPEN_META}"]`);
		this.ready = true;
		// The service worker's own note may be missing or left behind.
		void this.tell();
		window.addEventListener('storage', (e) => {
			if (e.key !== ANSWER_KEY && e.key !== null) return;
			this.read();
			// What Google's code kept in this tab alone, only this tab can take away.
			if (this.answer === 'no') this.clear();
		});
	}

	private read() {
		try {
			this.answer = readAnswer(localStorage.getItem(ANSWER_KEY));
		} catch {
			this.answer = null;
		}
	}

	/** Lets the service worker know, so the next page it gives can have ads, or can't. */
	private async tell() {
		try {
			if (this.answer !== 'yes') await caches.delete(ADS_CACHE);
			else await (await caches.open(ADS_CACHE)).put(ADS_FLAG, new Response('yes'));
		} catch {
			/* nothing can be kept here: no page gets the policy, so no ad shows */
		}
	}

	async set(answer: Answer) {
		this.answer = answer;
		try {
			localStorage.setItem(ANSWER_KEY, writeAnswer(answer));
		} catch {
			/* private mode: the answer holds for this page */
		}
		if (answer === 'no') this.clear();
		await this.tell();
	}

	/** Removes what Google's code kept under this site's address. */
	private clear() {
		for (const c of document.cookie.split('; ')) {
			const name = c.split('=')[0];
			if (!isAdCookie(name)) continue;
			const parts = location.hostname.split('.');
			const hosts = ['', ...parts.map((_, i) => `; domain=.${parts.slice(i).join('.')}`)];
			for (const d of hosts) document.cookie = `${name}=; max-age=0; path=/${d}`;
		}
		try {
			for (const store of [localStorage, sessionStorage]) for (const k of Object.keys(store)) if (isAdStorage(k)) store.removeItem(k);
		} catch {
			/* private mode */
		}
	}

	/** Google's code, once, and only for someone who said yes on a page that allows it. */
	private code(): Promise<void> {
		return (this.script ??= new Promise((done, fail) => {
			const queue = ((window as unknown as { adsbygoogle?: Queue }).adsbygoogle ??= [] as Queue);
			// Chosen by the page and not by the person: https://support.google.com/adsense/answer/9007336
			queue.requestNonPersonalizedAds = 1;
			const s = document.createElement('script');
			s.src = `${ADS_SCRIPT}?client=${ADS.client}`;
			s.async = true;
			s.crossOrigin = 'anonymous';
			s.nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce ?? '';
			s.onload = () => done();
			s.onerror = () => fail(new Error('ads'));
			document.head.append(s);
		}));
	}

	/** Asks Google for the ad of the <ins> just put on the page. */
	async ask(ins: HTMLElement) {
		const wanted = () => this.answer === 'yes' && this.open && !this.failed && ins.isConnected;
		if (!wanted()) return;
		if (LOOK_ONLY) {
			ins.style.background = 'repeating-linear-gradient(45deg, #8886 0 12px, #8883 12px 24px)';
			ins.dataset.adStatus = 'filled';
			return;
		}
		try {
			await this.code();
			// A no said while it loaded counts, and so does leaving the page.
			if (!wanted()) return;
			(window as unknown as { adsbygoogle: Queue }).adsbygoogle.push({});
		} catch {
			this.failed = true;
		}
	}
}

export const ads = new Ads();
