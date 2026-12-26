import { json, redirect, type RequestEvent } from '@sveltejs/kit';

export function sanitizeNextPath(rawNext: string | null | undefined, fallback = '/dashboard'): string {
	if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
		return fallback;
	}
	return rawNext;
}

export function requirePageAccess(event: RequestEvent): {
	ownerKey: string;
	userId: string | null;
	isGuest: boolean;
} {
	if (!event.locals.accessGranted || !event.locals.ownerKey) {
		const next = encodeURIComponent(event.url.pathname + event.url.search);
		throw redirect(302, `/access?next=${next}`);
	}

	return {
		ownerKey: event.locals.ownerKey,
		userId: event.locals.user?.id ?? null,
		isGuest: !event.locals.user
	};
}

export function requireApiAccess(event: RequestEvent):
	| { ok: true; ownerKey: string; userId: string | null }
	| { ok: false; response: Response } {
	if (!event.locals.accessGranted || !event.locals.ownerKey) {
		return {
			ok: false,
			response: json(
				{
					error: 'Access code or account login required. Unlock Ledra with your special access code first.',
					requiresAccessCode: true
				},
				{ status: 401 }
			)
		};
	}

	return {
		ok: true,
		ownerKey: event.locals.ownerKey,
		userId: event.locals.user?.id ?? null
	};
}
