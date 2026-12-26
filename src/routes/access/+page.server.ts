import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { setAccessCookie, verifySpecialAccessCode } from '$lib/server/access';
import { sanitizeNextPath } from '$lib/server/guards';

export const load: PageServerLoad = (event) => {
	const next = sanitizeNextPath(event.url.searchParams.get('next'), '/dashboard');
	if (event.locals.accessGranted) {
		throw redirect(302, next);
	}
	return { next };
};

export const actions: Actions = {
	default: async (event) => {
		const formData = await event.request.formData();
		const code = formData.get('code')?.toString().trim() ?? '';
		const next = sanitizeNextPath(formData.get('next')?.toString(), '/dashboard');

		if (!verifySpecialAccessCode(code)) {
			return fail(403, {
				message: 'Invalid access code. Please enter a valid invite code or sign in.'
			});
		}

		setAccessCookie(event.cookies, event.locals.guestId);
		throw redirect(302, next);
	}
};
