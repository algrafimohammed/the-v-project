import { expect, test, type Page } from '@playwright/test';

/**
 * The security headers in static/_headers, checked in a browser. They only exist where the host reads
 * that file (Cloudflare, or `wrangler dev` locally: see playwright.headers.config.ts), so under
 * `vite preview` these tests skip. The page's own rule for scripts (the <meta> tag from
 * vite.config.ts) is checked everywhere by the first test.
 */

/** Records every content security policy violation the page reports. */
async function watchViolations(page: Page): Promise<string[]> {
	const seen: string[] = [];
	page.on('console', (msg) => {
		if (/Content Security Policy|Refused to (load|execute|apply|connect|create|compile|frame)/i.test(msg.text())) seen.push(msg.text());
	});
	await page.exposeFunction('__cspViolation', (s: string) => seen.push(s));
	await page.addInitScript(() => {
		document.addEventListener('securitypolicyviolation', (e) =>
			(window as unknown as { __cspViolation: (s: string) => void }).__cspViolation(`${e.violatedDirective} ${e.blockedURI}`)
		);
	});
	return seen;
}

async function served(page: Page): Promise<boolean> {
	const res = await page.request.get('/en/');
	return 'content-security-policy' in res.headers();
}

test('the app runs under its content security policy: search, saved theme, added font, speech', async ({ page }) => {
	test.setTimeout(90_000);
	const seen = await watchViolations(page);
	// The saved light theme is applied by the inline script in app.html, which the policy allows by hash.
	await page.addInitScript(() => localStorage.setItem('theme', 'light'));
	await page.goto('/en/?w=en%3Aeye,it%3Aocchio');
	await expect(page.locator('.bigword')).toHaveText(['eye', 'occhio']);
	expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
	// A search opens the dictionary in its worker (SQLite compiled to WebAssembly).
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('dialog').getByRole('button', { name: /العربية/ }).click();
	await page.getByRole('combobox', { name: 'Search in Arabic' }).fill('عين');
	await expect(page.getByRole('option').first()).toBeVisible();
	// A font added from the person's own file is drawn from its bytes, as the font menu does.
	const drawn = await page.evaluate(async () => {
		let url: string | null = null;
		for (const sheet of document.styleSheets) {
			const found = [...sheet.cssRules].map((r) => r.cssText).join('\n').match(/url\("?([^")]+\.woff2)"?\)/)?.[1];
			if (found) {
				url = new URL(found, sheet.href ?? location.href).href;
				break;
			}
		}
		if (!url) return 'no font file found';
		const bytes = await (await fetch(url)).arrayBuffer();
		const face = new FontFace('Own Font Test', bytes);
		await face.load();
		document.fonts.add(face);
		return face.status;
	});
	expect(drawn).toBe('loaded');
	// Reading aloud uses the browser's own voices; the policy has nothing to block there.
	await page.evaluate(() => {
		if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance('eye'));
	});
	// The front page sends the visitor on to their language with an inline script, allowed by hash too.
	await page.goto('/');
	await expect(page).toHaveURL(/\/(ar|en|it|fa)\/(\?.*)?$/);
	await page.goto('/en/privacy/');
	await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
	expect(seen).toEqual([]);
});

test('the host sends the security headers', async ({ page }) => {
	test.skip(!(await served(page)), 'served without static/_headers (vite preview)');
	const res = await page.request.get('/en/');
	const h = res.headers();
	expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
	expect(h['content-security-policy']).toContain("object-src 'none'");
	expect(h['strict-transport-security']).toContain('max-age=31536000');
	expect(h['x-content-type-options']).toBe('nosniff');
	expect(h['x-frame-options']).toBe('DENY');
	expect(h['referrer-policy']).toBe('same-origin');
	expect(h['permissions-policy']).toContain('microphone=(self)');
	expect(h['permissions-policy']).toContain('camera=()');
	// Files the app downloads carry them too, and _headers itself is never served.
	const data = await page.request.get('/data/manifest.json');
	expect(data.headers()['x-content-type-options']).toBe('nosniff');
	expect((await page.request.get('/_headers')).status()).toBe(404);
});

test('the microphone is allowed for this site and the camera for none', async ({ page, context, baseURL }) => {
	test.skip(!(await served(page)), 'served without static/_headers (vite preview)');
	await context.grantPermissions(['microphone'], { origin: baseURL! });
	await page.goto('/en/');
	const policy = await page.evaluate(() => {
		const fp = (document as unknown as { featurePolicy?: { allowsFeature(f: string): boolean } }).featurePolicy;
		return fp ? { mic: fp.allowsFeature('microphone'), camera: fp.allowsFeature('camera'), geo: fp.allowsFeature('geolocation') } : null;
	});
	if (policy) expect(policy).toEqual({ mic: true, camera: false, geo: false });
	const mic = await page.evaluate(async () => {
		try {
			const s = await navigator.mediaDevices.getUserMedia({ audio: true });
			s.getTracks().forEach((t) => t.stop());
			return 'ok';
		} catch (e) {
			return (e as Error).name;
		}
	});
	// With a fake microphone the browser grants it; without any device it can only say none was found.
	expect(['ok', 'NotFoundError']).toContain(mic);
	const camera = await page.evaluate(async () => {
		try {
			await navigator.mediaDevices.getUserMedia({ video: true });
			return 'ok';
		} catch (e) {
			return (e as Error).name;
		}
	});
	expect(camera).not.toBe('ok');
});

test('another site cannot show the app inside a frame', async ({ page, baseURL }) => {
	test.skip(!(await served(page)), 'served without static/_headers (vite preview)');
	await page.setContent(`<iframe src="${baseURL}/en/" width="800" height="600"></iframe>`);
	await page.waitForTimeout(3000);
	await expect(page.frameLocator('iframe').locator('.shell')).toHaveCount(0);
});
