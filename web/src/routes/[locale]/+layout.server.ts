import { error } from '@sveltejs/kit';
import { isLocale } from '#lib/i18n.ts';
import { serverData } from '#lib/server/data.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ params }) => {
	if (!isLocale(params.locale)) error(404, 'Not found');
	const { manifest } = serverData().data;
	return { locale: params.locale, dataVersion: manifest.data_version, counts: manifest.counts };
};
