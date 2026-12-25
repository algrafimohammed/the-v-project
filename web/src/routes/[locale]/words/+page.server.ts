import type { PageServerLoad } from './$types';

/** The words screen searches the downloaded dictionaries on the device, so the server gives it nothing. */
export const load: PageServerLoad = () => ({});
