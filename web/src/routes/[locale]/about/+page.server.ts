import { serverData } from '#lib/server/data.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const { manifest } = serverData().data;
	return { manifest };
};
