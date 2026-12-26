import { credits, licenseTexts } from '#lib/server/credits.ts';
import type { PageServerLoad } from './$types';

/** Read from CREDITS.md and web/licenses/ at build time, so the page and those files never disagree. */
export const load: PageServerLoad = () => ({
	credits: credits(),
	licenses: licenseTexts().map((l) => ({ license: l.license, text: l.text, covers: l.covers.map(({ name, notice }) => ({ name, notice })) }))
});
