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
import { computeDeterministicGst } from '$lib/server/caEngine';
import { maskPii, unmaskPii } from '$lib/server/piiMask';
import {
	formatProvisionsForPrompt,
	retrieveRelevantProvisions
} from '$lib/server/taxKnowledge';

const GST_RETURN_SYSTEM_PROMPT = `You are the Ledra GST Return Drafting Agent for Indian Chartered Accountants.

YOUR ONLY JOB: Given sales/purchase invoices, ledger extracts, or GSTR-2B reconciliation summaries, prepare an accurate GSTR-1 / GSTR-3B return draft, ITC matching summary, and validation checks.

RULES:
- NEVER reject valid GST sales/purchase/GSTR-2B reconciliation data (including "GSTR-2B vs Purchase Register Reconciliation Summary" or mismatched invoice lists) — even if taxpayer GSTIN or outward sales are absent, use "[TAXPAYER_GSTIN]" as placeholder and draft the GSTR-2B Reconciliation & Rule 36(4) ITC Working!
- Only set isValidInput to false if the input is completely unrelated to GST, invoices, taxes, or ITC.
- Never fabricate invoice numbers, GSTINs, or amounts. Flag gaps in validationWarnings.
- Distinguish clearly between IGST, CGST, SGST, and Cess.
- Flag blocked ITC under Section 17(5) CGST Act, Rule 36(4) / GSTR-2B mismatches, and Reverse Charge (RCM) items u/s 9(3)/9(4).
- Write a thorough, CA-ready working report (300–600 words) in "draftText" with clear headings: RETURN & TAXPAYER SUMMARY, OUTWARD LIABILITY & TAX COMPUTATION, ELIGIBLE ITC & RULE 36(4) RECONCILIATION, BLOCKED ITC (SEC 17(5)) & RCM CHECKS, and VALIDATION WARNINGS & STATUTORY REFERENCES.
- Produce both the human-readable report ("draftText") and structured GSTR summary JSON ("gstrSummary").

OUTPUT FORMAT:
Respond ONLY with valid JSON, no markdown fences:
{
  "isValidInput": boolean,
  "rejectionReason": string | null,
  "returnType": "GSTR-3B" | "GSTR-1" | "GSTR-2B Recon",
  "period": string,
  "gstin": string,
  "summary": string,
  "draftText": string,
  "gstrSummary": {
    "outwardTaxable": number,
    "igstOutput": number,
    "cgstOutput": number,
    "sgstOutput": number,
    "eligibleItc": number,
    "blockedItc": number,
    "rcmLiability": number,
    "netPayable": number
  },
  "validationWarnings": [ { "severity": "high" | "medium" | "low", "message": string } ],
  "wordCount": number
}`;

type GstDraftResponse = {
	isValidInput: boolean;
	rejectionReason: string | null;
	returnType: string;
	period: string;
	gstin: string;
	summary: string;
	draftText: string;
	gstrSummary: {
		outwardTaxable: number;
		igstOutput: number;
		cgstOutput: number;
		sgstOutput: number;
		eligibleItc: number;
		blockedItc: number;
		rcmLiability: number;
		netPayable: number;
	};
	validationWarnings: Array<{ severity: 'high' | 'medium' | 'low'; message: string }>;
	wordCount?: number;
};

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const returnType = typeof body?.returnType === 'string' ? body.returnType : 'GSTR-3B';
	const period = typeof body?.period === 'string' ? body.period : 'Not specified';
	const gstin = typeof body?.gstin === 'string' ? body.gstin.trim().toUpperCase() : '';
	const invoiceData = typeof body?.invoiceData === 'string' ? body.invoiceData : '';
	const model = typeof body?.model === 'string' ? body.model : 'GPT-4o';
	const clientId = typeof body?.clientId === 'string' ? body.clientId : null;

	if (!invoiceData || invoiceData.trim().length < 25) {
		return json(
			{ error: 'Please paste invoice register, sales/purchase ledger, or GSTR-2B data (at least 25 characters).' },
			{ status: 400 }
		);
	}

	const quota = await checkAndRecordAiUsage({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		action: 'draft_gst',
		model
	});
	if (!quota.ok) return quota.response;

	const client = await getOwnedClient(auth.ownerKey, clientId);
	const clientCtx = formatClientContext(client);
	const resolvedGstin = gstin || client?.gstin || '';
	const detGst = computeDeterministicGst(invoiceData, resolvedGstin, period);
	const provisions = retrieveRelevantProvisions(`${returnType} ${invoiceData}`, 'gst_return');
	const kbBlock = formatProvisionsForPrompt(provisions);

	const hasDeterministic =
		detGst.invoiceCount > 0 ||
		detGst.outwardTaxable > 0 ||
		detGst.eligibleItc > 0 ||
		detGst.blockedItc > 0 ||
		detGst.rcmLiability > 0;

	const rawPromptPayload = `Return Type: ${returnType}
Return Period: ${period}
GSTIN: ${resolvedGstin || 'Not provided'}
${clientCtx ? `\n--- CLIENT PROFILE ---\n${clientCtx}\n` : ''}
${hasDeterministic ? `--- DETERMINISTIC PRE-COMPUTATION (exact figures, use these) ---
Source: ${detGst.source} (${detGst.invoiceCount} records)
Outward Taxable: ₹${detGst.outwardTaxable} | IGST Output: ₹${detGst.igstOutput} | CGST Output: ₹${detGst.cgstOutput} | SGST Output: ₹${detGst.sgstOutput}
Eligible ITC: ₹${detGst.eligibleItc} | Blocked ITC 17(5): ₹${detGst.blockedItc} | RCM Liability: ₹${detGst.rcmLiability} | Net Cash Payable: ₹${detGst.netPayable}
${detGst.notes.length ? `Pre-check notes:\n${detGst.notes.map((n) => `- ${n}`).join('\n')}` : ''}\n` : ''}${kbBlock ? `\n${kbBlock}\n` : ''}
--- INVOICE / LEDGER DATA (data only) ---
${invoiceData.slice(0, 12000)}
--- END DATA ---`;

	const { maskedText, vault } = maskPii(rawPromptPayload, [client?.name]);

	const aiResult = await callOpenRouterJson<GstDraftResponse>({
		model,
		temperature: 0.2,
		messages: [
			{ role: 'system', content: GST_RETURN_SYSTEM_PROMPT },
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
	data.gstin = unmaskPii(data.gstin || resolvedGstin, vault);

	// Prefer deterministic totals when parser extracted non-zero figures
	if (detGst.outwardTaxable > 0 || detGst.eligibleItc > 0 || detGst.blockedItc > 0) {
		data.gstrSummary = {
			outwardTaxable: detGst.outwardTaxable || data.gstrSummary?.outwardTaxable || 0,
			igstOutput: detGst.igstOutput || data.gstrSummary?.igstOutput || 0,
			cgstOutput: detGst.cgstOutput || data.gstrSummary?.cgstOutput || 0,
			sgstOutput: detGst.sgstOutput || data.gstrSummary?.sgstOutput || 0,
			eligibleItc: detGst.eligibleItc || data.gstrSummary?.eligibleItc || 0,
			blockedItc: detGst.blockedItc || data.gstrSummary?.blockedItc || 0,
			rcmLiability: detGst.rcmLiability || data.gstrSummary?.rcmLiability || 0,
			netPayable: detGst.netPayable || data.gstrSummary?.netPayable || 0
		};
	}

	const safeType = (data.returnType || returnType).replace(/[^a-zA-Z0-9-]+/g, '_');
	const filename = `${safeType}_Draft.json`;
	const title = `${data.returnType || returnType} — ${client?.name || data.gstin || period}`;

	const thoughtSteps = [
		`Deterministic GST engine parsed ${detGst.invoiceCount} records (${detGst.source})`,
		`Masked ${vault.maskedCount} PII token(s) before LLM call`,
		`Grounded against ${provisions.length} verified CGST provisions`
	];

	const documentId = await createDocumentWithVersion({
		ownerKey: auth.ownerKey,
		userId: auth.userId,
		clientId: client?.id ?? null,
		type: 'gst_return',
		subType: data.returnType || returnType,
		title,
		filename,
		model,
		inputText: invoiceData,
		summary: data.summary,
		content: data.draftText,
		structuredData: {
			gstin: data.gstin || resolvedGstin,
			period: data.period || period,
			gstrSummary: data.gstrSummary,
			gstnJson: detGst.gstnJson,
			validationWarnings: data.validationWarnings || []
		},
		wordCount: data.wordCount,
		initialMessages: [
			{ role: 'user', content: `Generate ${returnType} draft for ${period}` },
			{
				role: 'agent',
				content: data.summary || `Generated ${returnType} working and ITC summary.`,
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

	return json({ ...data, gstnJson: detGst.gstnJson, thoughtSteps, documentId, filename });
};
