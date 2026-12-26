import { env } from '$env/dynamic/private';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { auth } from '$lib/server/auth';
import { APIError } from 'better-auth/api';
import {
	clearAccessCookie,
	migrateGuestWorkspaceToUser,
	setAccessCookie,
	verifySpecialAccessCode
} from '$lib/server/access';
import { sanitizeNextPath } from '$lib/server/guards';

export const load: PageServerLoad = (event) => {
	const next = sanitizeNextPath(event.url.searchParams.get('next'), '/dashboard');
	if (event.locals.user) {
		throw redirect(302, next);
	}
	return {
		next,
		accessGranted: event.locals.accessGranted,
		googleEnabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
	};
};

export const actions: Actions = {
	signInEmail: async (event) => {
		const formData = await event.request.formData();
		const email = formData.get('email')?.toString().trim() ?? '';
		const password = formData.get('password')?.toString() ?? '';
		const next = sanitizeNextPath(formData.get('next')?.toString(), '/dashboard');

		if (!email || !password) {
			return fail(400, { mode: 'signin', message: 'Email and password are required.', email });
		}

		try {
			const result = await auth.api.signInEmail({
				body: { email, password }
			});
			if (result?.user?.id) {
				await migrateGuestWorkspaceToUser(event.locals.guestId, result.user.id);
				clearAccessCookie(event.cookies);
			}
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, { mode: 'signin', message: error.message || 'Sign in failed.', email });
			}
			return fail(500, { mode: 'signin', message: 'Unexpected error during sign in.', email });
		}

		throw redirect(302, next);
	},

	signUpEmail: async (event) => {
		const formData = await event.request.formData();
		const name = formData.get('name')?.toString().trim() ?? '';
		const email = formData.get('email')?.toString().trim() ?? '';
		const password = formData.get('password')?.toString() ?? '';
		const accessCode = formData.get('accessCode')?.toString().trim() ?? '';
		const next = sanitizeNextPath(formData.get('next')?.toString(), '/dashboard');

		if (!name || !email || !password) {
			return fail(400, {
				mode: 'signup',
				message: 'Name, email, and password are required.',
				name,
				email
			});
		}

		if (password.length < 8) {
			return fail(400, {
				mode: 'signup',
				message: 'Password must be at least 8 characters.',
				name,
				email
			});
		}

		// Require either existing access code cookie or valid special access code during public signup
		if (!event.locals.accessGranted && !verifySpecialAccessCode(accessCode)) {
			return fail(403, {
				mode: 'signup',
				message: 'Invalid or missing special access code.',
				name,
				email
			});
		}

		try {
			const result = await auth.api.signUpEmail({
				body: { email, password, name }
			});
			if (result?.user?.id) {
				await migrateGuestWorkspaceToUser(event.locals.guestId, result.user.id);
				clearAccessCookie(event.cookies);
			}
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, {
					mode: 'signup',
					message: error.message || 'Registration failed.',
					name,
					email
				});
			}
			return fail(500, {
				mode: 'signup',
				message: 'Unexpected error during registration.',
				name,
				email
			});
		}

		throw redirect(302, next);
	},

	unlockWithCode: async (event) => {
		const formData = await event.request.formData();
		const code = formData.get('code')?.toString().trim() ?? '';
		const next = sanitizeNextPath(formData.get('next')?.toString(), '/dashboard');

		if (!verifySpecialAccessCode(code)) {
			return fail(403, {
				mode: 'code',
				message: 'Invalid access code. Please check your invite code or join the waitlist.'
			});
		}

		setAccessCookie(event.cookies, event.locals.guestId);
		throw redirect(302, next);
	},

	signOut: async (event) => {
		if (event.locals.session) {
			await auth.api.signOut({
				headers: event.request.headers
			});
		}
		clearAccessCookie(event.cookies);
		throw redirect(302, '/');
	}
};
