import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { LOGO_SCRIPT } from './src/lib/logo-colors.ts';

/**
 * The hashes of the inline scripts in src/app.html (the theme and the front page's way on, before the first paint),
 * so the content security policy allows exactly those and no other inline code. Read from the
 * file itself, so editing one can never leave a page without it. The logo's colours are filled in by hooks.server.ts.
 */
function appHtmlScriptHashes() {
	const html = readFileSync(new URL('./src/app.html', import.meta.url), 'utf8').replace('%logo-script%', () => LOGO_SCRIPT);
	const scripts = html.split('<script>').slice(1).map((rest) => rest.slice(0, rest.indexOf('</script>')));
	return scripts.map((text) => `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}` as const);
}

export default defineConfig({
	plugins: [
		{
			// SvelteKit gives the parts of the word worker no names. The service worker needs one: the part only a
			// device with databases from before December 2026 uses (src/service-worker/index.ts).
			name: 'worker-part-names',
			config: {
				order: 'post',
				handler: (config) => {
					const output = config.worker?.rolldownOptions?.output;
					if (output && !Array.isArray(output)) output.chunkFileNames = '_app/immutable/workers/chunks/[name]-[hash].js';
				}
			}
		},
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter({ fallback: undefined, strict: true }),
			// Started by src/routes/[locale]/+layout.svelte, once the page has what it needs.
			serviceWorker: { register: false },
			// Written into every page as a <meta> tag with the hashes of SvelteKit's own inline scripts.
			// The other rules (framing, HTTPS, the rest of the policy) are response headers: static/_headers.
			csp: {
				mode: 'hash',
				directives: {
					'script-src': ['self', 'wasm-unsafe-eval', ...appHtmlScriptHashes()],
					'object-src': ['none'],
					'base-uri': ['self']
				}
			},
			prerender: {
				// The pages of the menu lead to the rest, but for these: About opens from the settings.
				entries: ['/', '/ar/', '/en/', '/it/', '/fa/', '/ar/meaning/', '/en/meaning/', '/it/meaning/', '/fa/meaning/', '/ar/about/', '/en/about/', '/it/about/', '/fa/about/'],
				handleHttpError: 'fail',
				handleMissingId: 'fail'
			}
		})
	],
	// SQLite (WASM) loads its .wasm file next to itself: keep it out of dependency pre-bundling.
	optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
	worker: { format: 'es' },
	test: {
		include: ['src/**/*.test.ts']
	}
});
