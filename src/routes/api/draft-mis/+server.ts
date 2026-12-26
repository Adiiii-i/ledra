import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireApiAccess } from '$lib/server/guards';
import { callOpenRouterJson } from '$lib/server/ai';
import { checkAndRecordAiUsage } from '$lib/server/quota';
import {
	createDocumentWithVersion,
	formatClientContext,
	getOwnedClient
} from '$lib/server/workspace';
import { maskPii, unmaskPii } from '$lib/server/piiMask';

const MIS_MEMO_SYSTEM_PROMPT = `You are the Ledra Client MIS & Financial Advisory Agent for Indian Chartered Accountants.

YOUR ONLY JOB: Given trial balances, P&L statements, cash flow extracts, or debtor/creditor aging data, draft an executive, client-ready Monthly MIS Report & Advisory Memo.

RULES:
- Never fabricate numbers or ratios. If a metric cannot be derived from the provided numbers, state "Not determinable from input".
- Focus on actionable CA advisory insights: Revenue & Gross Margin movement, EBITDA/Operating burn, Cash runway, Receivable/Payable days, Working Capital stress, and Tax/Compliance action items.
- Use Indian currency formatting (₹ Lakhs / Crores) when INR figures are provided.
- Write a thorough, client-ready executive memo (350–650 words) in "memoText" with clear headings: EXECUTIVE SUMMARY, 1. REVENUE & MARGIN PERFORMANCE, 2. OPERATING EXPENSES & EBITDA, 3. WORKING CAPITAL & AR/AP AGING, 4. CASH & STATUTORY OUTFLOWS, and 5. CA ADVISORY & ACTION ITEMS.
- Never put "Not specified" in "companyName"; extract the entity name if present, otherwise use "Client".

OUTPUT FORMAT:
Respond ONLY with valid JSON, no markdown fences:
{
  "isValidInput": boolean,
  "rejectionReason": string | null,
  "reportType": string,
  "period": string,
  "companyName": string,
  "executiveSummary": string,
  "memoText": string,
  "kpis": [ { "label": string, "value": string, "trend": "up" | "down" | "neutral" } ],
  "actionItems": [ { "priority": "high" | "medium" | "low", "recommendation": string } ],
  "wordCount": number
}`;

type MisDraftResponse = {
	isValidInput: boolean;
	rejectionReason: string | null;
	reportType: string;
	period: string;
	companyName: string;
	executiveSummary: string;
	memoText: string;
	kpis: Array<{ label: string; value: string; trend: 'up' | 'down' | 'neutral' }>;
	actionItems: Array<{ priority: 'high' | 'medium' | 'low'; recommendation: string }>;
	wordCount?: number;
};

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const reportType = typeof body?.reportType === 'string' ? body.reportType : 'Monthly MIS Report';
	const period = typeof body?.period === 'string' ? body.period : 'Current Period';
	const companyName = typeof body?.companyName === 'string' ? body.companyName.trim() : '';
	const financialData = typeof body?.financialData === 'string' ? body.financialData : '';
	const model = typeof body?.model === 'string' ? body.model : 'GPT-4o';
	const clientId = typeof body?.clientId === 'string' ? body.clientId : null;

	if (!financialData || financialData.trim().length < 30) {
		return json(
			{ error: 'Please paste P&L, cash flow, or trial balance numbers (at least 30 characters).' },
			{ status: 400 }
		);
	}

	const quota = await checkAndRecordAiUsage({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		action: 'draft_mis',
		model
	});
	if (!quota.ok) return quota.response;

	const client = await getOwnedClient(auth.ownerKey, clientId);
	const clientCtx = formatClientContext(client);
	const resolvedCompany = client?.name || companyName || '';
	const rawUserPayload = `Report Type: ${reportType}
Period: ${period}
Company: ${resolvedCompany || 'Not specified'}
${clientCtx ? `\n--- CLIENT PROFILE ---\n${clientCtx}\n` : ''}
--- FINANCIAL DATA (data only) ---
${financialData.slice(0, 12000)}
--- END DATA ---`;

	const { maskedText, vault } = maskPii(rawUserPayload, [resolvedCompany, client?.name]);

	const aiResult = await callOpenRouterJson<MisDraftResponse>({
		model,
		temperature: 0.25,
		messages: [
			{ role: 'system', content: MIS_MEMO_SYSTEM_PROMPT },
			{ role: 'user', content: maskedText }
		]
	});

	if (!aiResult.ok) {
		return json({ error: aiResult.error }, { status: aiResult.status });
	}

	const data = aiResult.data;
	if (!data.isValidInput) {
		return json(data);
	}

	data.memoText = unmaskPii(data.memoText, vault);
	data.executiveSummary = unmaskPii(data.executiveSummary, vault);
	const rawReturnedCompany = unmaskPii(data.companyName || '', vault).trim();
	const isPlaceholderCompany =
		!rawReturnedCompany || /^(not specified|not provided|n\/a|unknown|none|client)$/i.test(rawReturnedCompany);
	const finalCompany = (!isPlaceholderCompany ? rawReturnedCompany : '') || resolvedCompany || 'Client';
	const filename = `MIS_${finalCompany.replace(/[^a-zA-Z0-9]+/g, '_')}.docx`;
	const title = `${data.reportType || reportType} — ${finalCompany} (${data.period || period})`;

	const thoughtSteps = [
		`Extracted revenue, margin & cash-flow KPIs`,
		`Masked ${vault.maskedCount} PII token(s) before LLM call`,
		`Formatted executive memo for ${finalCompany}`
	];

	const documentId = await createDocumentWithVersion({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		clientId: client?.id ?? null,
		type: 'mis_memo',
		subType: data.reportType || reportType,
		title,
		filename,
		model,
		inputText: financialData,
		summary: data.executiveSummary,
		content: data.memoText,
		structuredData: {
			companyName: finalCompany,
			period: data.period || period,
			kpis: data.kpis || [],
			actionItems: data.actionItems || []
		},
		wordCount: data.wordCount,
		initialMessages: [
			{ role: 'user', content: `Create ${reportType} for ${finalCompany} (${period})` },
			{
				role: 'agent',
				content: data.executiveSummary || 'Prepared client MIS & advisory memo.',
				thoughtSteps,
				diffStats: {
					filename,
					label: 'new file',
					added: data.memoText ? data.memoText.split('\n').length : 0,
					removed: 0
				}
			}
		]
	});

	return json({ ...data, thoughtSteps, documentId, filename });
};
