import crypto from 'node:crypto';
import { json } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { clients } from '$lib/server/db/schema';
import { requireApiAccess } from '$lib/server/guards';
import { validateIndianTaxIds } from '$lib/validation/taxIds';
import { recordAuditLog } from '$lib/server/quota';

export const GET: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const rows = await db
		.select()
		.from(clients)
		.where(eq(clients.ownerKey, auth.ownerKey))
		.orderBy(desc(clients.updatedAt));

	return json({ clients: rows });
};

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const name = typeof body?.name === 'string' ? body.name.trim() : '';
	const pan = typeof body?.pan === 'string' ? body.pan.trim().toUpperCase() : '';
	const gstin = typeof body?.gstin === 'string' ? body.gstin.trim().toUpperCase() : '';
	const tan = typeof body?.tan === 'string' ? body.tan.trim().toUpperCase() : '';
	const entityType =
		typeof body?.entityType === 'string' && body.entityType.trim()
			? body.entityType.trim()
			: 'Private Limited';
	const financialYear =
		typeof body?.financialYear === 'string' && body.financialYear.trim()
			? body.financialYear.trim()
			: 'FY 2025-26';
	const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

	if (!name || name.length < 2) {
		return json({ error: 'Client name is required (at least 2 characters).' }, { status: 400 });
	}

	const taxErr = validateIndianTaxIds({ pan, gstin, tan });
	if (taxErr) {
		return json({ error: taxErr }, { status: 400 });
	}

	const id = crypto.randomUUID();
	const [created] = await db
		.insert(clients)
		.values({
			id,
			ownerKey: auth.ownerKey,
			userId: auth.userId,
			name,
			pan: pan || null,
			gstin: gstin || null,
			tan: tan || null,
			entityType,
			financialYear,
			notes: notes || null
		})
		.returning();

	await recordAuditLog({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		actorName: event.locals.user?.name,
		action: 'client.create',
		targetType: 'client',
		targetId: created.id,
		targetTitle: created.name,
		details: [pan ? `PAN: ${pan}` : null, gstin ? `GSTIN: ${gstin}` : null].filter(Boolean).join(', ') || entityType
	});

	return json({ client: created }, { status: 201 });
};
