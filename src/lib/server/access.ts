import crypto from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import { auditLogs, clients, documents, usageEvents } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export const ACCESS_COOKIE_NAME = 'ledra_access';

function getSigningSecret(): string {
	if (env.BETTER_AUTH_SECRET) return env.BETTER_AUTH_SECRET;
	if (process.env.NODE_ENV === 'production') {
		throw new Error('BETTER_AUTH_SECRET must be set in production');
	}
	return 'ledra-dev-secret-change-in-production';
}

function getAllowedCodes(): string[] {
	if (!env.LEDRA_ACCESS_CODE && process.env.NODE_ENV === 'production') {
		return [];
	}
	const raw = env.LEDRA_ACCESS_CODE || 'LEDRA-CA-2026';
	return raw
		.split(',')
		.map((c) => c.trim())
		.filter(Boolean);
}

export function verifySpecialAccessCode(inputCode: string): boolean {
	const candidate = inputCode.trim();
	if (!candidate) return false;

	const allowed = getAllowedCodes();
	const candidateBuf = Buffer.from(candidate);

	for (const code of allowed) {
		const codeBuf = Buffer.from(code);
		if (
			candidateBuf.length === codeBuf.length &&
			crypto.timingSafeEqual(candidateBuf, codeBuf)
		) {
			return true;
		}
	}
	return false;
}

function signGuestId(guestId: string): string {
	return crypto.createHmac('sha256', getSigningSecret()).update(guestId).digest('hex');
}

export function createAccessCookieValue(guestId?: string): {
	value: string;
	guestId: string;
} {
	const id = guestId || crypto.randomUUID();
	const sig = signGuestId(id);
	return { value: `${id}.${sig}`, guestId: id };
}

export function verifyAccessCookieValue(cookieVal: string | undefined): string | null {
	if (!cookieVal) return null;
	const parts = cookieVal.split('.');
	if (parts.length !== 2) return null;

	const [guestId, providedSig] = parts;
	if (!guestId || !providedSig) return null;

	const expectedSig = signGuestId(guestId);
	const a = Buffer.from(providedSig);
	const b = Buffer.from(expectedSig);
	if (a.length !== b.length) return null;

	return crypto.timingSafeEqual(a, b) ? guestId : null;
}

export function setAccessCookie(cookies: Cookies, existingGuestId?: string): string {
	const { value, guestId } = createAccessCookieValue(existingGuestId);
	cookies.set(ACCESS_COOKIE_NAME, value, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: 60 * 60 * 24 * 30 // 30 days
	});
	return guestId;
}

export function clearAccessCookie(cookies: Cookies): void {
	cookies.delete(ACCESS_COOKIE_NAME, { path: '/' });
}

export async function migrateGuestWorkspaceToUser(
	guestId: string | undefined,
	userId: string
): Promise<void> {
	if (!guestId) return;
	const guestOwnerKey = `guest:${guestId}`;
	const userOwnerKey = `user:${userId}`;

	await db
		.update(clients)
		.set({ ownerKey: userOwnerKey, userId })
		.where(eq(clients.ownerKey, guestOwnerKey));

	await db
		.update(documents)
		.set({ ownerKey: userOwnerKey, userId })
		.where(eq(documents.ownerKey, guestOwnerKey));

	await db
		.update(usageEvents)
		.set({ ownerKey: userOwnerKey, userId })
		.where(eq(usageEvents.ownerKey, guestOwnerKey));

	await db
		.update(auditLogs)
		.set({ ownerKey: userOwnerKey, userId })
		.where(eq(auditLogs.ownerKey, guestOwnerKey));
}
