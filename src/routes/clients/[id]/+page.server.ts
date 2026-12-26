import { error, fail } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { clients, documents } from '$lib/server/db/schema';
import { requirePageAccess } from '$lib/server/guards';
import { validateIndianTaxIds } from '$lib/validation/taxIds';

export const load: PageServerLoad = async (event) => {
	const access = requirePageAccess(event);

	const [client] = await db
		.select()
		.from(clients)
		.where(and(eq(clients.id, event.params.id), eq(clients.ownerKey, access.ownerKey)))
		.limit(1);

	if (!client) {
		throw error(404, 'Client not found');
	}

	const clientDocs = await db
		.select()
		.from(documents)
		.where(and(eq(documents.clientId, client.id), eq(documents.ownerKey, access.ownerKey)))
		.orderBy(desc(documents.updatedAt));

	return {
		client,
		documents: clientDocs
	};
};

export const actions: Actions = {
	updateClient: async (event) => {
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

		await db
			.update(clients)
			.set({
				name,
				pan: pan || null,
				gstin: gstin || null,
				tan: tan || null,
				entityType,
				financialYear,
				notes: notes || null,
				updatedAt: new Date()
			})
			.where(and(eq(clients.id, event.params.id), eq(clients.ownerKey, access.ownerKey)));

		return { saved: true };
	}
};
