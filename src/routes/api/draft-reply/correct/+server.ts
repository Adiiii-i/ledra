import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireApiAccess } from '$lib/server/guards';
import { callOpenRouterJson, type AiMessage } from '$lib/server/ai';
import { appendDocumentRevision } from '$lib/server/workspace';

const CORRECTION_SYSTEM_PROMPT = `You are the Ledra Notice Reply Agent. You have already drafted a formal reply to a tax notice. The user is now requesting corrections or modifications to the draft.

YOUR ONLY JOB: Modify the existing draft based on the user's correction request.

RULES:
- Maintain the same formal legal structure and tone.
- Only modify the parts the user asks you to change. Keep everything else intact.
- If the user asks to add something, incorporate it naturally into the existing draft structure.
- If the user asks to remove something, remove it cleanly.
- If the user asks to change tone, facts, or emphasis, apply the changes throughout.
- Never invent facts. If the user provides specific facts/dates/amounts, use them. Otherwise keep placeholders.
- Preserve all existing citations unless the user explicitly asks to remove them.
- If the correction requires new legal sections, add them to citations.

RESPONSE FORMAT:
Respond ONLY with valid JSON, no markdown fences:
{
  "isValidNotice": true,
  "rejectionReason": null,
  "noticeSummary": "string — brief summary of what was changed",
  "draftText": "string — the full corrected draft",
  "citations": [ { "text": "string", "confidence": "high" | "medium" | "low" } ],
  "wordCount": number
}`;

type CorrectionResponse = {
	isValidNotice: boolean;
	rejectionReason: string | null;
	noticeSummary: string;
	draftText: string;
	citations: Array<{ text: string; confidence: 'high' | 'medium' | 'low' }>;
	wordCount?: number;
};

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	try {
		const body = await event.request.json();
		const { currentDraft, correctionRequest, chatHistory, model, documentId } = body ?? {};

		if (!currentDraft || typeof currentDraft !== 'string') {
			return json({ error: 'No existing draft to correct.' }, { status: 400 });
		}

		if (!correctionRequest || typeof correctionRequest !== 'string') {
			return json({ error: 'Please provide a correction request.' }, { status: 400 });
		}

		const messages: AiMessage[] = [{ role: 'system', content: CORRECTION_SYSTEM_PROMPT }];

		if (chatHistory && Array.isArray(chatHistory)) {
			for (const msg of chatHistory.slice(-6)) {
				messages.push({
					role: msg.role === 'agent' ? 'assistant' : 'user',
					content: String(msg.content ?? '')
				});
			}
		}

		messages.push({
			role: 'user',
			content: `CURRENT DRAFT:
--- START DRAFT ---
${currentDraft}
--- END DRAFT ---

CORRECTION REQUEST:
${correctionRequest}

Please apply the requested corrections to the draft and return the full corrected version.`
		});

		const aiResult = await callOpenRouterJson<CorrectionResponse>({
			model: typeof model === 'string' ? model : 'GPT-4o',
			temperature: 0.2,
			messages
		});

		if (!aiResult.ok) {
			return json({ error: aiResult.error }, { status: aiResult.status });
		}

		const parsed = aiResult.data;

		if (typeof documentId === 'string' && documentId) {
			await appendDocumentRevision({
				documentId,
				ownerKey: auth.ownerKey,
				content: parsed.draftText,
				changeSummary: parsed.noticeSummary || 'Applied corrections to the draft.',
				structuredData: { citations: parsed.citations || [] },
				wordCount: parsed.wordCount,
				userMessage: correctionRequest,
				agentMessage: parsed.noticeSummary || 'Applied corrections to the draft.'
			});
		}

		return json(parsed);
	} catch (err) {
		console.error('draft-reply/correct error:', err);
		return json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
	}
};
