import type { Handle } from '@sveltejs/kit';
import { eq, or } from 'drizzle-orm';
import { building } from '$app/environment';
import { auth } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { firmMembers, firms } from '$lib/server/db/schema';
import {
	ACCESS_COOKIE_NAME,
	clearAccessCookie,
	migrateGuestWorkspaceToUser,
	verifyAccessCookieValue
} from '$lib/server/access';
import { svelteKitHandler } from 'better-auth/svelte-kit';

const handleAuthAndAccess: Handle = async ({ event, resolve }) => {
	const session = await auth.api.getSession({ headers: event.request.headers });

	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user;
	}

	const guestId = verifyAccessCookieValue(event.cookies.get(ACCESS_COOKIE_NAME));
	if (guestId) {
		event.locals.guestId = guestId;
	}

	if (session?.user) {
		if (guestId) {
			await migrateGuestWorkspaceToUser(guestId, session.user.id);
			clearAccessCookie(event.cookies);
			event.locals.guestId = undefined;
		}
		event.locals.accessGranted = true;
		event.locals.ownerKey = `user:${session.user.id}`;

		// Check if user belongs to a shared CA Firm workspace
		const [membership] = await db
			.select({
				memberId: firmMembers.id,
				firmId: firmMembers.firmId,
				role: firmMembers.role,
				status: firmMembers.status,
				userId: firmMembers.userId,
				firmName: firms.name,
				frn: firms.frn,
				address: firms.address,
				partnerName: firms.partnerName,
				membershipNo: firms.membershipNo,
				tagline: firms.letterheadTagline
			})
			.from(firmMembers)
			.innerJoin(firms, eq(firmMembers.firmId, firms.id))
			.where(
				or(
					eq(firmMembers.userId, session.user.id),
					eq(firmMembers.email, session.user.email.toLowerCase())
				)
			)
			.limit(1);

		if (membership) {
			if (!membership.userId || membership.status !== 'active') {
				await db
					.update(firmMembers)
					.set({ userId: session.user.id, status: 'active' })
					.where(eq(firmMembers.id, membership.memberId));
			}
			event.locals.firmId = membership.firmId;
			event.locals.firmName = membership.firmName;
			event.locals.firmRole = membership.role as 'partner' | 'manager' | 'article';
			event.locals.firmLetterhead = {
				name: membership.firmName,
				frn: membership.frn,
				address: membership.address,
				partnerName: membership.partnerName,
				membershipNo: membership.membershipNo,
				tagline: membership.tagline
			};
			event.locals.ownerKey = `firm:${membership.firmId}`;
		}
	} else if (guestId) {
		event.locals.accessGranted = true;
		event.locals.ownerKey = `guest:${guestId}`;
	} else {
		event.locals.accessGranted = false;
	}

	const response = await svelteKitHandler({ event, resolve, auth, building });

	// Production security headers
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

	return response;
};

export const handle: Handle = handleAuthAndAccess;
