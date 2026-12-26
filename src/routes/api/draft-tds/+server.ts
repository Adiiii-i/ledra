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
import { computeDeterministicTds } from '$lib/server/caEngine';
import { maskPii, unmaskPii } from '$lib/server/piiMask';
import {
	formatProvisionsForPrompt,
	retrieveRelevantProvisions
} from '$lib/server/taxKnowledge';

const TDS_RETURN_SYSTEM_PROMPT = `You are the Ledra TDS Returns & Payroll Compliance Agent for Indian Chartered Accountants.

YOUR ONLY JOB: Given payroll registers, vendor payment ledgers, or TDS challan details, prepare a Form 24Q / 26Q / 27Q working draft with section-wise deductions, lower deduction checks, and challan reconciliation.

RULES:
- Never invent PANs, TANs, challan BSR codes, or amounts. Use placeholders like [TAN_MISSING], [PAN_MISSING], or [CHALLAN_NO] if missing.
- NEVER reject valid payroll, vendor payment, or challan data just because TAN or PAN is missing — set "isValidInput": true, proceed with drafting using [TAN_MISSING] / [PAN_MISSING], and flag the missing TAN/PAN in "fvuChecks".
- Only set "isValidInput": false if the input has zero payroll, vendor payment, TDS section, or challan data (e.g., random gibberish or unrelated text).
- Check key sections: Sec 192 (Salary), 194C (Contractors 1%/2%), 194J (Professional 10%/2%), 194H (Commission 2%/5%), 194I (Rent 2%/10%), 194Q (Goods 0.1%).
- Flag short deductions, late deposit interest (Sec 201(1A): 1% / 1.5% per month), and PAN-inoperative higher rate (Sec 206AA: 20% TDS) risks.
- Write a thorough, CA-ready working report (300–600 words) in "draftText" with clear headings: DEDUCTOR & RETURN SUMMARY, SECTION-WISE DEDUCTION ANALYSIS, CHALLAN RECONCILIATION & INTEREST/SHORTFALL, and FVU READINESS CHECKLIST. Use structured section totals in "deductionBreakdown".

OUTPUT FORMAT:
Respond ONLY with valid JSON, no markdown fences:
{
  "isValidInput": boolean,
  "rejectionReason": string | null,
  "formType": "Form 24Q" | "Form 26Q" | "Form 27Q",
  "quarter": string,
  "tan": string,
  "summary": string,
  "draftText": string,
  "totals": {
    "totalGrossAmount": number,
    "totalTdsDeducted": number,
    "totalDeposited": number,
    "shortfallOrInterest": number
  },
  "deductionBreakdown": [
    { "section": string, "deducteeCount": number, "grossAmount": number, "tdsAmount": number, "status": "ok" | "review" }
  ],
  "fvuChecks": [ { "check": string, "passed": boolean, "note": string } ],
  "wordCount": number
}`;

type TdsDraftResponse = {
	isValidInput: boolean;
	rejectionReason: string | null;
	formType: string;
	quarter: string;
	tan: string;
	summary: string;
	draftText: string;
	totals: {
		totalGrossAmount: number;
		totalTdsDeducted: number;
		totalDeposited: number;
		shortfallOrInterest: number;
	};
	deductionBreakdown: Array<{
		section: string;
		deducteeCount: number;
		grossAmount: number;
		tdsAmount: number;
		status: 'ok' | 'review';
	}>;
	fvuChecks: Array<{ check: string; passed: boolean; note: string }>;
	wordCount?: number;
};

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const formType = typeof body?.formType === 'string' ? body.formType : 'Form 24Q';
	const quarter = typeof body?.quarter === 'string' ? body.quarter : 'Q3 FY 2025-26';
	const tan = typeof body?.tan === 'string' ? body.tan.trim().toUpperCase() : '';
	const payrollData = typeof body?.payrollData === 'string' ? body.payrollData : '';
	const model = typeof body?.model === 'string' ? body.model : 'GPT-4o';
	const clientId = typeof body?.clientId === 'string' ? body.clientId : null;

	if (!payrollData || payrollData.trim().length < 25) {
		return json(
			{ error: 'Please paste payroll, vendor payments, or TDS challan data (at least 25 characters).' },
			{ status: 400 }
		);
	}

	const quota = await checkAndRecordAiUsage({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		action: 'draft_tds',
		model
	});
	if (!quota.ok) return quota.response;

	const client = await getOwnedClient(auth.ownerKey, clientId);
	const clientCtx = formatClientContext(client);
	const resolvedTan = tan || client?.tan || '';
	const detTds = computeDeterministicTds(payrollData, resolvedTan, formType, quarter);
	const provisions = retrieveRelevantProvisions(`${formType} ${payrollData}`, 'tds_return');
	const kbBlock = formatProvisionsForPrompt(provisions);

	const rawPromptPayload = `Form Type: ${formType}
Quarter: ${quarter}
TAN: ${resolvedTan || 'Not provided'}
${clientCtx ? `\n--- CLIENT PROFILE ---\n${clientCtx}\n` : ''}
--- DETERMINISTIC TDS COMPUTATION (exact figures, use these) ---
Total Gross: ₹${detTds.totalGrossAmount} | TDS Deducted: ₹${detTds.totalTdsDeducted} | Deposited: ₹${detTds.totalDeposited} | Shortfall: ₹${detTds.shortfallOrInterest}
${detTds.flags.length ? `Auto-detected flags:\n${detTds.flags.map((f) => `- ${f}`).join('\n')}` : ''}
${kbBlock ? `\n${kbBlock}\n` : ''}
--- PAYROLL / CHALLAN DATA (data only) ---
${payrollData.slice(0, 12000)}
--- END DATA ---`;

	const { maskedText, vault } = maskPii(rawPromptPayload, [client?.name]);

	const aiResult = await callOpenRouterJson<TdsDraftResponse>({
		model,
		temperature: 0.2,
		messages: [
			{ role: 'system', content: TDS_RETURN_SYSTEM_PROMPT },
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

	data.draftText = unmaskPii(data.draftText, vault);
	data.summary = unmaskPii(data.summary, vault);
	data.tan = unmaskPii(data.tan || resolvedTan, vault);

	if (detTds.totalGrossAmount > 0 || detTds.totalTdsDeducted > 0) {
		data.totals = {
			totalGrossAmount: detTds.totalGrossAmount || data.totals?.totalGrossAmount || 0,
			totalTdsDeducted: detTds.totalTdsDeducted || data.totals?.totalTdsDeducted || 0,
			totalDeposited: detTds.totalDeposited || data.totals?.totalDeposited || 0,
			shortfallOrInterest: detTds.shortfallOrInterest
		};
		if (detTds.sectionRows.length > 0) {
			data.deductionBreakdown = detTds.sectionRows;
		}
	}

	const safeForm = (data.formType || formType).replace(/[^a-zA-Z0-9]+/g, '_');
	const safeQuarter = (data.quarter || quarter).replace(/[^a-zA-Z0-9]+/g, '_');
	const filename = `${safeForm}_${safeQuarter}.txt`;
	const title = `${data.formType || formType} (${quarter}) — ${client?.name || data.tan || 'TDS Working'}`;

	const thoughtSteps = [
		`Deterministic TDS engine computed ${detTds.sectionRows.length} section groups`,
		`Masked ${vault.maskedCount} PII token(s) before LLM call`,
		`Checked Sec 206AA, Sec 201(1A) & TRACES FVU header`
	];

	const documentId = await createDocumentWithVersion({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		clientId: client?.id ?? null,
		type: 'tds_return',
		subType: data.formType || formType,
		title,
		filename,
		model,
		inputText: payrollData,
		summary: data.summary,
		content: data.draftText,
		structuredData: {
			tan: data.tan || resolvedTan,
			quarter: data.quarter || quarter,
			totals: data.totals,
			deductionBreakdown: data.deductionBreakdown || [],
			fvuChecks: data.fvuChecks || [],
			fvuText: detTds.fvuText
		},
		wordCount: data.wordCount,
		initialMessages: [
			{ role: 'user', content: `Process ${formType} for ${quarter}` },
			{
				role: 'agent',
				content: data.summary || `Completed ${formType} working and challan checks.`,
				thoughtSteps,
				diffStats: {
					filename,
					label: 'new file',
					added: data.draftText ? data.draftText.split('\n').length : 0,
					removed: 0
				}
			}
		]
	});

	return json({ ...data, fvuText: detTds.fvuText, thoughtSteps, documentId, filename });
};
