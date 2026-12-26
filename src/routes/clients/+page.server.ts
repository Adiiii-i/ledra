import crypto from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { clients, documents } from '$lib/server/db/schema';
import { requirePageAccess } from '$lib/server/guards';
import { validateIndianTaxIds } from '$lib/validation/taxIds';
import { recordAuditLog } from '$lib/server/quota';

export const load: PageServerLoad = async (event) => {
	const access = requirePageAccess(event);

	const [clientRows, docRows] = await Promise.all([
		db
			.select()
			.from(clients)
			.where(eq(clients.ownerKey, access.ownerKey))
			.orderBy(desc(clients.updatedAt)),
		db
			.select({ id: documents.id, clientId: documents.clientId })
			.from(documents)
			.where(eq(documents.ownerKey, access.ownerKey))
	]);

	const docCounts: Record<string, number> = {};
	for (const d of docRows) {
		if (d.clientId) {
			docCounts[d.clientId] = (docCounts[d.clientId] || 0) + 1;
		}
	}

	return {
		clients: clientRows,
		docCounts
	};
};

export const actions: Actions = {
	createClient: async (event) => {
		const access = requirePageAccess(event);
		const formData = await event.request.formData();

		const name = formData.get('name')?.toString().trim() ?? '';
		const pan = formData.get('pan')?.toString().trim().toUpperCase() ?? '';
		const gstin = formData.get('gstin')?.toString().trim().toUpperCase() ?? '';
		const tan = formData.get('tan')?.toString().trim().toUpperCase() ?? '';
		const entityType = formData.get('entityType')?.toString().trim() || 'Private Limited';
		const financialYear = formData.get('financialYear')?.toString().trim() || 'FY 2025-26';
		const notes = formData.get('notes')?.toString().trim() ?? '';

		if (!name || name.length < 2) {
			return fail(400, { message: 'Client name is required.' });
		}

		const taxErr = validateIndianTaxIds({ pan, gstin, tan });
		if (taxErr) {
			return fail(400, { message: taxErr });
		}

		const id = crypto.randomUUID();
		await db.insert(clients).values({
			id,
			ownerKey: access.ownerKey,
			userId: access.userId,
			name,
			pan: pan || null,
			gstin: gstin || null,
			tan: tan || null,
			entityType,
			financialYear,
			notes: notes || null
		});

		await recordAuditLog({
			ownerKey: access.ownerKey,
			userId: access.userId,
			actorName: event.locals.user?.name,
			action: 'client.create',
			targetType: 'client',
			targetId: id,
			targetTitle: name,
			details: [pan ? `PAN: ${pan}` : null, gstin ? `GSTIN: ${gstin}` : null].filter(Boolean).join(', ') || entityType
		});

		return { created: true };
	},

	deleteClient: async (event) => {
		const access = requirePageAccess(event);
		const formData = await event.request.formData();
		const id = formData.get('id')?.toString() ?? '';

		if (id) {
			const deleted = await db
				.delete(clients)
				.where(and(eq(clients.id, id), eq(clients.ownerKey, access.ownerKey)))
				.returning();
			if (deleted[0]) {
				await recordAuditLog({
					ownerKey: access.ownerKey,
					userId: access.userId,
					actorName: event.locals.user?.name,
					action: 'client.delete',
					targetType: 'client',
					targetId: deleted[0].id,
					targetTitle: deleted[0].name,
					details: 'Removed client from workspace'
				});
			}
		}

		return { deleted: true };
	}
};
