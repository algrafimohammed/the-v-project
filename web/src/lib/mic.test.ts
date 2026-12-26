import { describe, expect, it } from 'vitest';
import { BROWSERS, browserOf, cantHear, micGuide, SYSTEMS, systemOf, verdict } from './mic';
import { MIC_TEXT } from './i18n-mic';

const UA = {
	chromeWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
	edgeMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
	safariMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15',
	firefoxLinux: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
	operaWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 OPR/126.0.0.0',
	chromeAndroid: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
	chromeIphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1',
	chromebook: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
};

describe('the browser and system the person is on', () => {
	it('are read from what the browser says of itself', () => {
		const got = Object.fromEntries(Object.entries(UA).map(([k, ua]) => [k, `${browserOf(ua)} ${systemOf(ua)}`]));
		expect(got).toEqual({
			chromeWin: 'chrome windows', edgeMac: 'edge mac', safariMac: 'safari mac', firefoxLinux: 'firefox linux',
			operaWin: 'opera windows', chromeAndroid: 'chrome android', chromeIphone: 'chrome ios', chromebook: 'chrome chromeos'
		});
	});
	it('tell Brave, which says it is Chrome, and an iPad, which says it is a Mac', () => {
		expect(browserOf(UA.chromeWin, true)).toBe('brave');
		expect(systemOf(UA.safariMac, 5)).toBe('ios');
	});
});

describe('the microphone steps', () => {
	it('give the browser’s step, then the system’s', () => {
		expect(micGuide('chrome', 'windows').allow).toEqual(['siteChrome', 'sysWindows']);
		expect(micGuide('safari', 'mac').allow).toEqual(['siteSafariMac', 'sysMac']);
		expect(micGuide('chrome', 'gnome').allow).toEqual(['siteChrome', 'sysGnome']);
	});
	it('start with switching speech on in Brave, which then hears English only', () => {
		expect(micGuide('brave', 'windows').allow[0]).toBe('braveOn');
		expect(cantHear('brave', 'windows', 'en')).toBe(false);
		expect(cantHear('brave', 'windows', 'ar')).toBe(true);
	});
	it('have words in the four languages for every pair, and something to do in each', () => {
		for (const b of BROWSERS)
			for (const s of SYSTEMS) {
				const g = micGuide(b, s);
				expect(g.allow.length + g.other.length, `${b} on ${s}`).toBeGreaterThan(0);
				if (verdict(b, s) === 'no') expect(g.allow).toEqual([]);
				for (const locale of ['ar', 'en', 'it', 'fa'] as const)
					for (const k of [...g.allow, ...g.other]) expect(MIC_TEXT[locale].steps[k], `${k} in ${locale}`).toBeTruthy();
			}
	});
});
