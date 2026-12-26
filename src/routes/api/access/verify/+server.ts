import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { setAccessCookie, verifySpecialAccessCode } from '$lib/server/access';
import { checkRateLimit, resetRateLimit } from '$lib/server/rateLimit';

export const POST: RequestHandler = async ({ request, cookies, locals, getClientAddress }) => {
	let ip = 'unknown';
	try {
		ip = getClientAddress();
	} catch {
		ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
	}

	const rateKey = `access_verify:${ip}`;
	const limit = checkRateLimit(rateKey, 10, 15 * 60 * 1000);
	if (!limit.allowed) {
		return json(
			{ error: `Too many attempts. Please try again in ${limit.retryAfterSeconds}s.` },
			{ status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
		);
	}

	const body = await request.json().catch(() => ({}));
	const code = typeof body?.code === 'string' ? body.code : '';

	if (!verifySpecialAccessCode(code)) {
		return json({ error: 'Invalid special access code.' }, { status: 403 });
	}

	resetRateLimit(rateKey);
	const guestId = setAccessCookie(cookies, locals.guestId);
	return json({ success: true, guestId });
};
