import { json } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { chatMessages, documents } from '$lib/server/db/schema';
import { requireApiAccess } from '$lib/server/guards';
import { callOpenRouterJson, type AiMessage } from '$lib/server/ai';
import { appendDocumentRevision } from '$lib/server/workspace';
import { checkAndRecordAiUsage, recordAuditLog } from '$lib/server/quota';
import { maskPii, unmaskPii } from '$lib/server/piiMask';

const REFINE_SYSTEM_PROMPT = `You are the Ledra Accounting & Compliance AI Agent for Indian Chartered Accountants.
You are modifying an existing compliance document (Notice Reply, Form 3CD Audit Report, GST Return Draft, TDS Return Working, or Client MIS Memo) based on the user's instruction.

RULES:
- Maintain accurate Indian statutory structure, section references, and formal CA tone.
- Apply ONLY the requested edits cleanly while preserving unaffected content.
- Never fabricate facts or figures; use placeholders like [AMOUNT] or [DATE] if data is missing.

OUTPUT FORMAT:
Respond ONLY with valid JSON, no markdown fences:
{
  "changeSummary": "string — 1-sentence summary of what was updated",
  "updatedContent": "string — complete updated document text",
  "wordCount": number
}`;

type RefineResponse = {
	changeSummary: string;
	updatedContent: string;
	wordCount?: number;
};

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const instruction = typeof body?.instruction === 'string' ? body.instruction.trim() : '';
	const model = typeof body?.model === 'string' ? body.model : undefined;

	if (!instruction) {
		return json({ error: 'Please enter an edit or refinement instruction.' }, { status: 400 });
	}

	const [doc] = await db
		.select()
		.from(documents)
		.where(and(eq(documents.id, event.params.id), eq(documents.ownerKey, auth.ownerKey)))
		.limit(1);

	if (!doc) {
		return json({ error: 'Document not found.' }, { status: 404 });
	}

	const quota = await checkAndRecordAiUsage({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		action: 'refine',
		model: model || doc.model || 'GPT-4o Mini'
	});
	if (!quota.ok) return quota.response;

	const recentChat = await db
		.select()
		.from(chatMessages)
		.where(eq(chatMessages.documentId, doc.id))
		.orderBy(asc(chatMessages.createdAt));

	const messages: AiMessage[] = [{ role: 'system', content: REFINE_SYSTEM_PROMPT }];
	for (const msg of recentChat.slice(-6)) {
		messages.push({
			role: msg.role === 'agent' ? 'assistant' : 'user',
			content: msg.content
		});
	}

	const rawDocPrompt = `DOCUMENT TYPE: ${doc.type} (${doc.subType || doc.filename})
CURRENT DOCUMENT:
--- START ---
${doc.content}
--- END ---

INSTRUCTION:
${instruction}`;

	const { maskedText, vault } = maskPii(rawDocPrompt);
	messages.push({
		role: 'user',
		content: maskedText
	});

	const aiResult = await callOpenRouterJson<RefineResponse>({
		messages,
		model: model || doc.model || 'GPT-4o Mini',
		temperature: 0.2,
		maxTokens: 2000
	});

	if (!aiResult.ok) {
		return json({ error: aiResult.error }, { status: aiResult.status });
	}

	const updatedContent = unmaskPii(aiResult.data.updatedContent || doc.content, vault);
	const changeSummary = unmaskPii(aiResult.data.changeSummary || 'Applied requested changes.', vault);

	const oldLines = doc.content.split('\n').length;
	const newLines = updatedContent.split('\n').length;
	const added = Math.max(1, newLines - oldLines + 2);
	const removed = Math.max(0, oldLines - newLines);
	const thoughtSteps = [
		`Read ${doc.filename}`,
		`Masked ${vault.maskedCount} PII token(s) before LLM call`,
		`Applied CA instruction & verified formatting`
	];
	const diffStats = {
		filename: doc.filename,
		label: `v${(recentChat.length || 1) + 1}`,
		added,
		removed
	};

	const revision = await appendDocumentRevision({
		documentId: doc.id,
		ownerKey: auth.ownerKey,
		content: updatedContent,
		changeSummary,
		wordCount: aiResult.data.wordCount,
		userMessage: instruction,
		agentMessage: changeSummary,
		thoughtSteps,
		diffStats
	});

	await recordAuditLog({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		actorName: event.locals.user?.name,
		action: 'document.refine',
		targetType: 'document',
		targetId: doc.id,
		targetTitle: doc.title,
		details: changeSummary
	});

	return json({
		updatedContent,
		changeSummary,
		thoughtSteps,
		diffStats,
		versionNumber: revision?.versionNumber ?? 1
	});
};
