import { json } from '@sveltejs/kit';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { chatMessages, documents, documentVersions } from '$lib/server/db/schema';
import { requireApiAccess } from '$lib/server/guards';
import { appendDocumentRevision, getOwnedClient } from '$lib/server/workspace';
import { recordAuditLog } from '$lib/server/quota';

export const GET: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const [doc] = await db
		.select()
		.from(documents)
		.where(and(eq(documents.id, event.params.id), eq(documents.ownerKey, auth.ownerKey)))
		.limit(1);

	if (!doc) {
		return json({ error: 'Document not found.' }, { status: 404 });
	}

	const versions = await db
		.select()
		.from(documentVersions)
		.where(eq(documentVersions.documentId, doc.id))
		.orderBy(desc(documentVersions.versionNumber));

	const messages = await db
		.select()
		.from(chatMessages)
		.where(eq(chatMessages.documentId, doc.id))
		.orderBy(asc(chatMessages.createdAt));

	return json({ document: doc, versions, messages });
};

export const PATCH: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const allowedStatuses = new Set(['draft', 'reviewed', 'filed']);

	const [existing] = await db
		.select()
		.from(documents)
		.where(and(eq(documents.id, event.params.id), eq(documents.ownerKey, auth.ownerKey)))
		.limit(1);

	if (!existing) {
		return json({ error: 'Document not found.' }, { status: 404 });
	}

	if (typeof body?.content === 'string' && body.content !== existing.content) {
		await appendDocumentRevision({
			documentId: existing.id,
			ownerKey: auth.ownerKey,
			content: body.content,
			htmlContent: typeof body?.htmlContent === 'string' ? body.htmlContent : undefined,
			changeSummary:
				typeof body?.changeSummary === 'string' && body.changeSummary.trim()
					? body.changeSummary.trim()
					: 'Manual edit saved'
		});
	}

	const updates: Partial<typeof documents.$inferInsert> = { updatedAt: new Date() };
	if (typeof body?.htmlContent === 'string') {
		updates.htmlContent = body.htmlContent;
	}
	if (typeof body?.isPinned === 'boolean') {
		updates.isPinned = body.isPinned;
	}
	if (typeof body?.title === 'string' && body.title.trim()) {
		updates.title = body.title.trim();
	}
	if (typeof body?.status === 'string' && allowedStatuses.has(body.status)) {
		if (body.status === 'filed' && event.locals.firmId && event.locals.firmRole === 'article') {
			return json(
				{
					error:
						'Partner Sign-off required: Articles cannot mark a document as Filed. Ask a Partner or Manager to approve.'
				},
				{ status: 403 }
			);
		}
		updates.status = body.status;
	}
	if (body?.clientId === null) {
		updates.clientId = null;
	} else if (typeof body?.clientId === 'string' && body.clientId) {
		const client = await getOwnedClient(auth.ownerKey, body.clientId);
		if (!client) {
			return json({ error: 'Selected client not found.' }, { status: 404 });
		}
		updates.clientId = client.id;
	}

	const [updated] = await db
		.update(documents)
		.set(updates)
		.where(and(eq(documents.id, existing.id), eq(documents.ownerKey, auth.ownerKey)))
		.returning();

	if (typeof body?.status === 'string' && body.status !== existing.status) {
		await recordAuditLog({
			ownerKey: auth.ownerKey,
			userId: auth.userId,
			actorName: event.locals.user?.name,
			action: 'document.status',
			targetType: 'document',
			targetId: existing.id,
			targetTitle: existing.title,
			details: `Status changed: ${existing.status} → ${body.status}`
		});
	}

	return json({ document: updated });
};

export const DELETE: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const deleted = await db
		.delete(documents)
		.where(and(eq(documents.id, event.params.id), eq(documents.ownerKey, auth.ownerKey)))
		.returning();

	if (deleted.length === 0) {
		return json({ error: 'Document not found.' }, { status: 404 });
	}

	await recordAuditLog({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		actorName: event.locals.user?.name,
		action: 'document.delete',
		targetType: 'document',
		targetId: deleted[0].id,
		targetTitle: deleted[0].title,
		details: `Deleted ${deleted[0].filename}`
	});

	return json({ success: true });
};
