import crypto from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import {
	auditLogs,
	clients,
	documents,
	firmMembers,
	firms,
	usageEvents
} from '$lib/server/db/schema';
import { requirePageAccess } from '$lib/server/guards';
import { recordAuditLog } from '$lib/server/quota';

export const load: PageServerLoad = async (event) => {
	requirePageAccess(event);

	if (!event.locals.user) {
		return {
			requiresAccount: true as const,
			firm: null,
			members: [],
			role: null
		};
	}

	if (!event.locals.firmId) {
		return {
			requiresAccount: false as const,
			firm: null,
			members: [],
			role: null
		};
	}

	const [[firm], members] = await Promise.all([
		db.select().from(firms).where(eq(firms.id, event.locals.firmId)).limit(1),
		db
			.select()
			.from(firmMembers)
			.where(eq(firmMembers.firmId, event.locals.firmId))
			.orderBy(asc(firmMembers.createdAt))
	]);

	return {
		requiresAccount: false as const,
		firm: firm ?? null,
		members,
		role: event.locals.firmRole ?? 'article'
	};
};

export const actions: Actions = {
	createFirm: async (event) => {
		if (!event.locals.user) {
			return fail(401, { message: 'Please sign in with an account to create a CA Firm.' });
		}
		if (event.locals.firmId) {
			return fail(400, { message: 'You already belong to a firm workspace.' });
		}

		const formData = await event.request.formData();
		const name = formData.get('name')?.toString().trim() ?? '';
		const frn = formData.get('frn')?.toString().trim().toUpperCase() ?? '';

		if (!name || name.length < 2) {
			return fail(400, { message: 'Firm name is required (at least 2 characters).' });
		}

		const firmId = crypto.randomUUID();
		await db.insert(firms).values({
			id: firmId,
			name,
			frn: frn || null,
			ownerUserId: event.locals.user.id
		});

		await db.insert(firmMembers).values({
			id: crypto.randomUUID(),
			firmId,
			email: event.locals.user.email.toLowerCase(),
			userId: event.locals.user.id,
			role: 'partner',
			status: 'active'
		});

		// Migrate existing personal documents/clients into the new shared Firm workspace
		const oldOwnerKey = `user:${event.locals.user.id}`;
		const firmOwnerKey = `firm:${firmId}`;
		await Promise.all([
			db.update(clients).set({ ownerKey: firmOwnerKey }).where(eq(clients.ownerKey, oldOwnerKey)),
			db.update(documents).set({ ownerKey: firmOwnerKey }).where(eq(documents.ownerKey, oldOwnerKey)),
			db
				.update(usageEvents)
				.set({ ownerKey: firmOwnerKey })
				.where(eq(usageEvents.ownerKey, oldOwnerKey)),
			db.update(auditLogs).set({ ownerKey: firmOwnerKey }).where(eq(auditLogs.ownerKey, oldOwnerKey))
		]);

		await recordAuditLog({
			ownerKey: firmOwnerKey,
			userId: event.locals.user.id,
			actorName: event.locals.user.name,
			action: 'firm.create',
			targetType: 'client',
			targetId: firmId,
			targetTitle: name,
			details: `Created CA Firm workspace${frn ? ` (FRN: ${frn})` : ''}`
		});

		return { created: true };
	},

	inviteMember: async (event) => {
		if (!event.locals.user || !event.locals.firmId) {
			return fail(401, { message: 'Firm workspace required.' });
		}
		if (event.locals.firmRole !== 'partner' && event.locals.firmRole !== 'manager') {
			return fail(403, { message: 'Only Partners or Managers can invite team members.' });
		}

		const formData = await event.request.formData();
		const email = formData.get('email')?.toString().trim().toLowerCase() ?? '';
		const role = formData.get('role')?.toString() ?? 'article';

		if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return fail(400, { message: 'Valid member email is required.' });
		}
		if (!['partner', 'manager', 'article'].includes(role)) {
			return fail(400, { message: 'Invalid role.' });
		}

		const existing = await db
			.select()
			.from(firmMembers)
			.where(and(eq(firmMembers.firmId, event.locals.firmId), eq(firmMembers.email, email)))
			.limit(1);

		if (existing.length > 0) {
			return fail(400, { message: 'This email is already in your firm.' });
		}

		await db.insert(firmMembers).values({
			id: crypto.randomUUID(),
			firmId: event.locals.firmId,
			email,
			role,
			status: 'invited'
		});

		return { invited: true };
	},

	updateRole: async (event) => {
		if (!event.locals.user || !event.locals.firmId || event.locals.firmRole !== 'partner') {
			return fail(403, { message: 'Only a Partner can change member roles.' });
		}
		const formData = await event.request.formData();
		const memberId = formData.get('memberId')?.toString() ?? '';
		const role = formData.get('role')?.toString() ?? 'article';

		if (!['partner', 'manager', 'article'].includes(role)) {
			return fail(400, { message: 'Invalid role.' });
		}

		await db
			.update(firmMembers)
			.set({ role })
			.where(and(eq(firmMembers.id, memberId), eq(firmMembers.firmId, event.locals.firmId)));

		return { updated: true };
	},

	removeMember: async (event) => {
		if (!event.locals.user || !event.locals.firmId || event.locals.firmRole !== 'partner') {
			return fail(403, { message: 'Only a Partner can remove members.' });
		}
		const formData = await event.request.formData();
		const memberId = formData.get('memberId')?.toString() ?? '';

		await db
			.delete(firmMembers)
			.where(and(eq(firmMembers.id, memberId), eq(firmMembers.firmId, event.locals.firmId)));

		return { removed: true };
	},

	updateLetterhead: async (event) => {
		if (!event.locals.user || !event.locals.firmId) {
			return fail(401, { message: 'Firm workspace required.' });
		}
		if (event.locals.firmRole !== 'partner' && event.locals.firmRole !== 'manager') {
			return fail(403, { message: 'Only a Partner or Manager can update firm letterhead.' });
		}
		const formData = await event.request.formData();
		const address = formData.get('address')?.toString().trim() ?? '';
		const partnerName = formData.get('partnerName')?.toString().trim() ?? '';
		const membershipNo = formData.get('membershipNo')?.toString().trim() ?? '';
		const letterheadTagline = formData.get('letterheadTagline')?.toString().trim() ?? '';
		const frn = formData.get('frn')?.toString().trim().toUpperCase() ?? '';

		await db
			.update(firms)
			.set({
				frn: frn || null,
				address: address || null,
				partnerName: partnerName || null,
				membershipNo: membershipNo || null,
				letterheadTagline: letterheadTagline || null
			})
			.where(eq(firms.id, event.locals.firmId));

		return { letterheadSaved: true };
	}
};
