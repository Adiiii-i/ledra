import { json } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { documents } from '$lib/server/db/schema';
import { requireApiAccess } from '$lib/server/guards';
import { createDocumentWithVersion, type DocumentType } from '$lib/server/workspace';

export const GET: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const typeFilter = event.url.searchParams.get('type');
	const clientFilter = event.url.searchParams.get('clientId');

	const conditions = [eq(documents.ownerKey, auth.ownerKey)];
	if (typeFilter && typeFilter !== 'all') {
		conditions.push(eq(documents.type, typeFilter));
	}
	if (clientFilter && clientFilter !== 'all') {
		conditions.push(eq(documents.clientId, clientFilter));
	}

	const rows = await db
		.select()
		.from(documents)
		.where(and(...conditions))
		.orderBy(desc(documents.updatedAt));

	return json({ documents: rows });
};

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const type = (typeof body?.type === 'string' ? body.type : 'notice_reply') as DocumentType;
	const title =
		typeof body?.title === 'string' && body.title.trim()
			? body.title.trim()
			: 'Untitled Compliance Document';
	const filename =
		typeof body?.filename === 'string' && body.filename.trim()
			? body.filename.trim()
			: 'Untitled.docx';
	const subType = typeof body?.subType === 'string' ? body.subType : null;
	const content =
		typeof body?.content === 'string'
			? body.content
			: `${title}\n\nStart typing or ask Conductor on the right to draft this document.`;
	const clientId = typeof body?.clientId === 'string' ? body.clientId : null;

	const documentId = await createDocumentWithVersion({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		clientId,
		type,
		subType,
		title,
		filename,
		model: 'GPT-4o Mini',
		summary: 'Created from workspace template',
		content
	});

	return json({ id: documentId }, { status: 201 });
};
