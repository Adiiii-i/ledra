import { error } from '@sveltejs/kit';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { chatMessages, clients, documents, documentVersions } from '$lib/server/db/schema';
import { requirePageAccess } from '$lib/server/guards';

export const load: PageServerLoad = async (event) => {
	const access = requirePageAccess(event);

	const [doc] = await db
		.select()
		.from(documents)
		.where(and(eq(documents.id, event.params.id), eq(documents.ownerKey, access.ownerKey)))
		.limit(1);

	if (!doc) {
		throw error(404, 'Document not found');
	}

	const [versions, messages, clientRows] = await Promise.all([
		db
			.select()
			.from(documentVersions)
			.where(eq(documentVersions.documentId, doc.id))
			.orderBy(desc(documentVersions.versionNumber)),
		db
			.select()
			.from(chatMessages)
			.where(eq(chatMessages.documentId, doc.id))
			.orderBy(asc(chatMessages.createdAt)),
		db
			.select()
			.from(clients)
			.where(eq(clients.ownerKey, access.ownerKey))
			.orderBy(desc(clients.updatedAt))
	]);

	return {
		document: doc,
		versions,
		messages,
		clients: clientRows
	};
};
