import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { clients } from '$lib/server/db/schema';
import { requireApiAccess } from '$lib/server/guards';

export const PATCH: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const updates: Partial<typeof clients.$inferInsert> = { updatedAt: new Date() };

	if (typeof body?.name === 'string' && body.name.trim()) updates.name = body.name.trim();
	if (typeof body?.pan === 'string') updates.pan = body.pan.trim().toUpperCase() || null;
	if (typeof body?.gstin === 'string') updates.gstin = body.gstin.trim().toUpperCase() || null;
	if (typeof body?.tan === 'string') updates.tan = body.tan.trim().toUpperCase() || null;
	if (typeof body?.entityType === 'string' && body.entityType.trim()) {
		updates.entityType = body.entityType.trim();
	}
	if (typeof body?.financialYear === 'string' && body.financialYear.trim()) {
		updates.financialYear = body.financialYear.trim();
	}
	if (typeof body?.notes === 'string') updates.notes = body.notes.trim() || null;

	const [updated] = await db
		.update(clients)
		.set(updates)
		.where(and(eq(clients.id, event.params.id), eq(clients.ownerKey, auth.ownerKey)))
		.returning();

	if (!updated) {
		return json({ error: 'Client not found.' }, { status: 404 });
	}

	return json({ client: updated });
};

export const DELETE: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const deleted = await db
		.delete(clients)
		.where(and(eq(clients.id, event.params.id), eq(clients.ownerKey, auth.ownerKey)))
		.returning();

	if (deleted.length === 0) {
		return json({ error: 'Client not found.' }, { status: 404 });
	}

	return json({ success: true });
};
