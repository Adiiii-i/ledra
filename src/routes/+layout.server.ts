import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return {
		user: locals.user ?? null,
		accessGranted: locals.accessGranted ?? false,
		firmName: locals.firmName ?? null,
		firmRole: locals.firmRole ?? null,
		firmLetterhead: locals.firmLetterhead ?? null
	};
};
