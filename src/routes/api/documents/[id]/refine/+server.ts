import { json } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { diffLines } from 'diff';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { chatMessages, documents } from '$lib/server/db/schema';
import { requireApiAccess } from '$lib/server/guards';
import { callOpenRouterJson, type AiMessage } from '$lib/server/ai';
import { appendDocumentRevision } from '$lib/server/workspace';
import { checkAndRecordAiUsage, recordAuditLog } from '$lib/server/quota';
import { maskPii, unmaskPii } from '$lib/server/piiMask';

const REFINE_SYSTEM_PROMPT = `You are the Ledra Accounting & Compliance AI Agent for Indian Chartered Accountants.
You assist exclusively with Indian taxation, GST, Income Tax notices, Form 3CD tax audits, TDS, financial statements, CA MIS memos, and editing/formatting compliance documents.

STRICT SCOPE GUARDRAIL:
- If the user's message is general trivia, politics (e.g. "name of PM"), casual math ("2+2"), coding, or unrelated to accounting, Indian tax/company law, financial analysis, or editing/formatting this compliance document:
  Set "isInScope": false, "didModify": false, "updatedContent": "", and "changeSummary": "I am scoped strictly to Indian tax compliance, financial advisory, and CA document drafting. Please provide a compliance or document-editing instruction."
- Never answer off-topic questions and NEVER modify the document for off-topic queries.

MODE RULES:
- If MODE is "Ask": answer the user's CA/document question concisely in "changeSummary", set "didModify": false, and leave "updatedContent": "".
- If MODE is "Agent": apply ONLY the requested compliance/formatting edit cleanly while preserving unaffected content, set "isInScope": true, and "didModify": true.
- Never fabricate facts or figures; use placeholders like [AMOUNT] or [DATE] if data is missing.

OUTPUT FORMAT:
Respond ONLY with valid JSON, no markdown fences:
{
  "isInScope": boolean,
  "didModify": boolean,
  "changeSummary": "string — concise 1-2 sentence response or summary of changes",
  "updatedContent": "string — complete updated document text (empty string if didModify is false)",
  "wordCount": number
}`;

type RefineResponse = {
	isInScope: boolean;
	didModify: boolean;
	changeSummary: string;
	updatedContent: string;
	wordCount?: number;
};

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const instruction = typeof body?.instruction === 'string' ? body.instruction.trim() : '';
	const mode = body?.mode === 'Ask' ? 'Ask' : 'Agent';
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

	const rawDocPrompt = `MODE: ${mode}
DOCUMENT TYPE: ${doc.type} (${doc.subType || doc.filename})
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

	const rawUpdated = aiResult.data.updatedContent ? unmaskPii(aiResult.data.updatedContent, vault) : '';
	const isInScope = aiResult.data.isInScope !== false;
	const actuallyChanged =
		isInScope &&
		mode === 'Agent' &&
		aiResult.data.didModify !== false &&
		Boolean(rawUpdated.trim()) &&
		rawUpdated.trim() !== doc.content.trim();

	const updatedContent = actuallyChanged ? rawUpdated : doc.content;
	const changeSummary = unmaskPii(
		aiResult.data.changeSummary ||
			(actuallyChanged ? 'Applied requested changes.' : 'No document changes required.'),
		vault
	);

	if (!actuallyChanged) {
		const thoughtSteps = [
			`Checked scope for ${doc.filename} (${mode} mode)`,
			isInScope ? 'Answered without modifying document' : 'Blocked off-topic non-CA query'
		];
		await db.insert(chatMessages).values([
			{
				id: crypto.randomUUID(),
				documentId: doc.id,
				role: 'user',
				content: instruction,
				thoughtSteps: null,
				diffStats: null
			},
			{
				id: crypto.randomUUID(),
				documentId: doc.id,
				role: 'agent',
				content: changeSummary,
				thoughtSteps: JSON.stringify(thoughtSteps),
				diffStats: null
			}
		]);
		return json({
			isInScope,
			didModify: false,
			updatedContent: doc.content,
			changeSummary,
			thoughtSteps,
			diffStats: null
		});
	}

	let added = 0;
	let removed = 0;
	for (const part of diffLines(doc.content, updatedContent)) {
		const count = part.value.split('\n').filter((l, i, arr) => i < arr.length - 1 || l !== '').length;
		if (part.added) added += count;
		else if (part.removed) removed += count;
	}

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
		isInScope: true,
		didModify: true,
		updatedContent,
		changeSummary,
		thoughtSteps,
		diffStats,
		versionNumber: revision?.versionNumber ?? 1
	});
};
