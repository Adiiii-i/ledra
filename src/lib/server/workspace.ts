import crypto from 'node:crypto';
import type { RequestEvent } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chatMessages, clients, documents, documentVersions } from '$lib/server/db/schema';
import { requirePageAccess } from '$lib/server/guards';
import { recordAuditLog } from '$lib/server/quota';

export type DocumentType = 'notice_reply' | 'form_3cd' | 'gst_return' | 'tds_return' | 'mis_memo';

export async function loadToolWorkspaceData(event: RequestEvent) {
	const access = requirePageAccess(event);
	const preselectedClientId = event.url.searchParams.get('clientId') || '';
	const clientRows = await db
		.select()
		.from(clients)
		.where(eq(clients.ownerKey, access.ownerKey))
		.orderBy(desc(clients.updatedAt));

	return {
		clients: clientRows,
		preselectedClientId,
		isGuest: access.isGuest
	};
}

export async function getOwnedClient(ownerKey: string, clientId: string | null | undefined) {
	if (!clientId) return null;
	const [client] = await db
		.select()
		.from(clients)
		.where(and(eq(clients.id, clientId), eq(clients.ownerKey, ownerKey)))
		.limit(1);
	return client ?? null;
}

export function formatClientContext(
	client: Awaited<ReturnType<typeof getOwnedClient>>
): string {
	if (!client) return '';
	return [
		`Client Name: ${client.name}`,
		`Entity Type: ${client.entityType}`,
		`Financial Year: ${client.financialYear}`,
		client.pan ? `PAN: ${client.pan}` : null,
		client.gstin ? `GSTIN: ${client.gstin}` : null,
		client.tan ? `TAN: ${client.tan}` : null
	]
		.filter(Boolean)
		.join('\n');
}

export function plainTextToWordHtml(text: string): string {
	if (!text) return '<p><br></p>';
	const escapeHtml = (s: string) =>
		s
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

	return text
		.split('\n')
		.map((line) => {
			const trimmed = line.trim();
			if (!trimmed) return '<p><br></p>';
			if (/^(PART\s+[A-C]|CLAUSE\s+\d+|SECTION\s+\d+|SUMMARY|PRAYER|CONCLUSION|EXECUTIVE SUMMARY)/i.test(trimmed) || trimmed.startsWith('## ')) {
				return `<h2>${escapeHtml(trimmed.replace(/^##+\s*/, ''))}</h2>`;
			}
			if (trimmed.startsWith('# ')) {
				return `<h1>${escapeHtml(trimmed.slice(2))}</h1>`;
			}
			if (/^[-*•]\s+/.test(trimmed)) {
				return `<p>• ${escapeHtml(trimmed.replace(/^[-*•]\s+/, ''))}</p>`;
			}
			return `<p>${escapeHtml(line)}</p>`;
		})
		.join('');
}

export async function createDocumentWithVersion(params: {
	ownerKey: string;
	userId: string | null;
	clientId?: string | null;
	type: DocumentType;
	subType?: string | null;
	title: string;
	filename: string;
	model?: string;
	inputText?: string;
	summary?: string | null;
	content: string;
	htmlContent?: string | null;
	structuredData?: unknown;
	wordCount?: number;
	isPinned?: boolean;
	initialMessages?: Array<{
		role: 'user' | 'agent';
		content: string;
		attachmentName?: string;
		thoughtSteps?: string[];
		diffStats?: { filename: string; label: string; added: number; removed: number };
	}>;
}): Promise<string> {
	const documentId = crypto.randomUUID();
	const verifiedClient = await getOwnedClient(params.ownerKey, params.clientId);
	const computedWords =
		params.wordCount ?? (params.content ? params.content.trim().split(/\s+/).length : 0);

	await db.insert(documents).values({
		id: documentId,
		ownerKey: params.ownerKey,
		userId: params.userId,
		clientId: verifiedClient?.id ?? null,
		type: params.type,
		subType: params.subType ?? null,
		title: params.title,
		filename: params.filename,
		status: 'draft',
		isPinned: params.isPinned ?? false,
		model: params.model || 'GPT-4o Mini',
		inputText: params.inputText ?? null,
		summary: params.summary ?? null,
		content: params.content,
		htmlContent: params.htmlContent ?? plainTextToWordHtml(params.content),
		structuredData:
			params.structuredData !== undefined ? JSON.stringify(params.structuredData) : null,
		wordCount: computedWords
	});

	await db.insert(documentVersions).values({
		id: crypto.randomUUID(),
		documentId,
		versionNumber: 1,
		content: params.content,
		changeSummary: 'Initial AI draft generated'
	});

	if (params.initialMessages && params.initialMessages.length > 0) {
		await db.insert(chatMessages).values(
			params.initialMessages.map((msg) => ({
				id: crypto.randomUUID(),
				documentId,
				role: msg.role,
				content: msg.content,
				attachmentName: msg.attachmentName ?? null,
				thoughtSteps: msg.thoughtSteps ? JSON.stringify(msg.thoughtSteps) : null,
				diffStats: msg.diffStats ? JSON.stringify(msg.diffStats) : null
			}))
		);
	}

	await recordAuditLog({
		ownerKey: params.ownerKey,
		userId: params.userId,
		action: 'document.create',
		targetType: 'document',
		targetId: documentId,
		targetTitle: params.title,
		details: `${params.type} (${params.filename})`
	});

	return documentId;
}

export async function appendDocumentRevision(params: {
	documentId: string;
	ownerKey: string;
	content: string;
	htmlContent?: string | null;
	changeSummary: string;
	structuredData?: unknown;
	wordCount?: number;
	userMessage?: string;
	agentMessage?: string;
	thoughtSteps?: string[];
	diffStats?: { filename: string; label: string; added: number; removed: number };
}): Promise<{ versionNumber: number } | null> {
	const [doc] = await db
		.select()
		.from(documents)
		.where(and(eq(documents.id, params.documentId), eq(documents.ownerKey, params.ownerKey)))
		.limit(1);

	if (!doc) return null;

	const [latestVersion] = await db
		.select()
		.from(documentVersions)
		.where(eq(documentVersions.documentId, doc.id))
		.orderBy(desc(documentVersions.versionNumber))
		.limit(1);

	const nextVersion = (latestVersion?.versionNumber ?? 0) + 1;
	const computedWords =
		params.wordCount ?? (params.content ? params.content.trim().split(/\s+/).length : 0);

	await db
		.update(documents)
		.set({
			content: params.content,
			htmlContent: params.htmlContent ?? plainTextToWordHtml(params.content),
			summary: params.changeSummary || doc.summary,
			structuredData:
				params.structuredData !== undefined
					? JSON.stringify(params.structuredData)
					: doc.structuredData,
			wordCount: computedWords,
			updatedAt: new Date()
		})
		.where(eq(documents.id, doc.id));

	await db.insert(documentVersions).values({
		id: crypto.randomUUID(),
		documentId: doc.id,
		versionNumber: nextVersion,
		content: params.content,
		changeSummary: params.changeSummary
	});

	const newMessages: Array<{
		id: string;
		documentId: string;
		role: string;
		content: string;
		thoughtSteps: string | null;
		diffStats: string | null;
	}> = [];
	if (params.userMessage) {
		newMessages.push({
			id: crypto.randomUUID(),
			documentId: doc.id,
			role: 'user',
			content: params.userMessage,
			thoughtSteps: null,
			diffStats: null
		});
	}
	if (params.agentMessage) {
		newMessages.push({
			id: crypto.randomUUID(),
			documentId: doc.id,
			role: 'agent',
			content: params.agentMessage,
			thoughtSteps: params.thoughtSteps ? JSON.stringify(params.thoughtSteps) : null,
			diffStats: params.diffStats ? JSON.stringify(params.diffStats) : null
		});
	}
	if (newMessages.length > 0) {
		await db.insert(chatMessages).values(newMessages);
	}

	return { versionNumber: nextVersion };
}
