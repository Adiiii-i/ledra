export type TaxProvision = {
	id: string;
	act: 'Income Tax Act, 1961' | 'CGST Act, 2017' | 'Case Law';
	title: string;
	keywords: string[];
	summary: string;
	citation: string;
};

export const VERIFIED_TAX_PROVISIONS: TaxProvision[] = [
	{
		id: 'it-143-1',
		act: 'Income Tax Act, 1961',
		title: 'Section 143(1) — Summary Intimation & Prima Facie Adjustments',
		keywords: ['143(1)', '143', 'intimation', 'prima facie', '26as', 'tds mismatch', '154'],
		summary:
			'Adjustments u/s 143(1)(a) are limited to arithmetical errors, incorrect claims apparent from return, or mismatch with Form 26AS/AIS/Form 16 after prior opportunity.',
		citation: 'Section 143(1)(a) & Section 154, Income-tax Act, 1961'
	},
	{
		id: 'it-36-1-va',
		act: 'Income Tax Act, 1961',
		title: 'Section 36(1)(va) — Employee PF/ESI Contribution Due Date',
		keywords: ['36(1)(va)', 'pf', 'esi', 'epf', 'employee contribution', 'due date', 'checkmate'],
		summary:
			'Employee PF/ESI must be deposited on or before the statutory due date under the respective Act (15th of following month). Distinguish NEFT debit date / portal processing delay with bank proof.',
		citation: 'Section 36(1)(va) ITA; Checkmate Services Pvt. Ltd. v. CIT (2022) 448 ITR 518 (SC)'
	},
	{
		id: 'it-148-147',
		act: 'Income Tax Act, 1961',
		title: 'Section 147 / 148 / 148A — Reassessment & Reason to Believe',
		keywords: ['148', '148a', '147', 'reassessment', 'reopening', 'escaped assessment', '149'],
		summary:
			'Reopening requires tangible material showing income escaping assessment, compliance with Sec 148A show-cause procedure, sanction u/s 151, and limitation u/s 149 (3/5 years). Change of opinion is barred.',
		citation: 'Sections 147, 148, 148A, 149 & 151 ITA; GKN Driveshafts (India) Ltd. v. ITO (2003) 259 ITR 19 (SC)'
	},
	{
		id: 'it-139-9',
		act: 'Income Tax Act, 1961',
		title: 'Section 139(9) — Defective Return Rectification',
		keywords: ['139(9)', 'defective', 'balance sheet', 'schedule', 'audit report'],
		summary:
			'Defects under Sec 139(9) must be cured within 15 days (or extended period) by filing a corrected/updated return with missing financial schedules or 26AS reconciliation.',
		citation: 'Section 139(9) & Section 139(1), Income-tax Act, 1961'
	},
	{
		id: 'it-220-6',
		act: 'Income Tax Act, 1961',
		title: 'Section 220(6) — Stay of Demand Pending Rectification / Appeal',
		keywords: ['220(6)', 'stay', 'demand', '234b', '234c', 'recovery'],
		summary:
			'Assessee may request the AO to treat assessee as not in default u/s 220(6) while Sec 154 rectification or CIT(A) appeal is pending.',
		citation: 'Section 220(6), Income-tax Act, 1961 & CBDT Office Memorandum F.No. 404/72/93-ITCC'
	},
	{
		id: 'it-43b-h',
		act: 'Income Tax Act, 1961',
		title: 'Section 43B & 43B(h) — Statutory Dues & MSME Payments',
		keywords: ['43b', '43b(h)', 'msme', 'micro', 'small', '45 days', 'bonus', 'leave', '3cd'],
		summary:
			'Clause 26 of Form 3CD covers Sec 43B disallowances; Sec 43B(h) allows deduction for sums payable to Micro & Small enterprises only if paid within 15/45 days under MSMED Act.',
		citation: 'Section 43B & Section 43B(h), Income-tax Act, 1961; Form 3CD Clause 22 & 26'
	},
	{
		id: 'it-40a-ia',
		act: 'Income Tax Act, 1961',
		title: 'Section 40(a)(ia) — 30% Disallowance for TDS Non-Deduction / Non-Deposit',
		keywords: ['40(a)(ia)', '40(a)', 'tds', '194c', '194j', '30%', '3cd'],
		summary:
			'30% of resident expenditure is disallowed if TDS is not deducted or not deposited before ITR due date u/s 139(1).',
		citation: 'Section 40(a)(ia) & Section 201(1), Income-tax Act, 1961; Form 3CD Clause 21(b)'
	},
	{
		id: 'it-40a-3',
		act: 'Income Tax Act, 1961',
		title: 'Section 40A(3) & 40A(2)(b) — Cash Limits & Related Party Payments',
		keywords: ['40a(3)', '40a(2)', 'cash', '10,000', '10000', 'related party', '3cd'],
		summary:
			'Cash expenditure exceeding ₹10,000 per person per day is 100% disallowed u/s 40A(3) (subject to Rule 6DD). Related party payments must be disclosed u/s 40A(2)(b) (Clause 23).',
		citation: 'Sections 40A(2)(b) & 40A(3), Income-tax Act, 1961 & Rule 6DD'
	},
	{
		id: 'gst-16-2',
		act: 'CGST Act, 2017',
		title: 'Section 16(2) & Rule 36(4) — ITC Eligibility & GSTR-2B Matching',
		keywords: ['16(2)', '2b', 'gstr-2b', 'itc', 'mismatch', 'asmt-10', 'asmt', 'beathel', 'suncraft'],
		summary:
			'ITC requires tax invoice, receipt of goods/services, supplier GSTR-1 reflection in GSTR-2B, and tax payment. For genuine buyers, department should proceed against defaulting supplier before reversing buyer ITC.',
		citation: 'Section 16(2)(aa)/(c) CGST Act; Suncraft Energy Pvt. Ltd. v. ACST (2023) Calcutta HC & D.Y. Beathel Enterprises (Madras HC)'
	},
	{
		id: 'gst-17-5',
		act: 'CGST Act, 2017',
		title: 'Section 17(5) — Blocked Input Tax Credit',
		keywords: ['17(5)', 'blocked', 'motor', 'car', 'vehicle', 'insurance', 'food', 'itc reversal'],
		summary:
			'ITC is blocked u/s 17(5) on motor vehicles (<=13 seats unless for specified taxable supply), food/beverages, health insurance (unless obligatory by law), and personal consumption.',
		citation: 'Section 17(5) of CGST Act, 2017'
	},
	{
		id: 'gst-9-3',
		act: 'CGST Act, 2017',
		title: 'Section 9(3) — Reverse Charge Mechanism (RCM)',
		keywords: ['9(3)', 'rcm', 'reverse charge', 'gta', 'advocate', 'legal'],
		summary:
			'Recipient is liable to pay GST in cash under RCM on notified services (GTA, legal services by advocate, sponsorship, etc.), and may claim ITC post payment.',
		citation: 'Section 9(3) CGST Act, 2017 & Notification No. 13/2017-Central Tax (Rate)'
	},
	{
		id: 'gst-61-73',
		act: 'CGST Act, 2017',
		title: 'Section 61 (ASMT-10) & Section 73/74/122 — Scrutiny & Penalty Mitigation',
		keywords: ['asmt-10', '61', 'show-cause', 'scn', '73', '74', '122', 'penalty'],
		summary:
			'ASMT-10 is scrutiny of returns u/s 61; satisfactory explanation drops proceedings. Penalty u/s 73/122 requires establishing suppression/wilful misstatement (not bona fide clerical reconciliation difference).',
		citation: 'Sections 61, 73, 74 & 122 CGST Act, 2017; Rule 99 CGST Rules'
	},
	{
		id: 'tds-sections',
		act: 'Income Tax Act, 1961',
		title: 'TDS Sections 192, 194C, 194I, 194J, 201(1A) & 206AA',
		keywords: ['24q', '26q', '27q', '192', '194c', '194i', '194j', '206aa', '201(1a)', 'tds', 'challan'],
		summary:
			'194C: 1% Ind/HUF, 2% others (threshold ₹30k/₹1L). 194J: 2% tech/call-centre, 10% professional (₹30k). 194I: 2% plant, 10% land/building (₹2.4L). 206AA: 20% if PAN missing/inoperative. 201(1A): 1%/1.5% pm interest.',
		citation: 'Sections 192, 194C, 194I, 194J, 201(1A) & 206AA, Income-tax Act, 1961'
	}
];

export function retrieveRelevantProvisions(queryText: string, workflow: string): TaxProvision[] {
	const q = queryText.toLowerCase();
	const scored = VERIFIED_TAX_PROVISIONS.map((prov) => {
		let score = 0;
		for (const kw of prov.keywords) {
			if (q.includes(kw)) score += 3;
		}
		if (workflow === 'gst_return' && prov.act === 'CGST Act, 2017') score += 1;
		if (workflow === 'tds_return' && prov.id === 'tds-sections') score += 3;
		if (workflow === 'form_3cd' && (prov.id.startsWith('it-4') || prov.id === 'it-36-1-va')) {
			score += 2;
		}
		return { prov, score };
	})
		.filter((item) => item.score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, 5)
		.map((item) => item.prov);

	return scored;
}

export function formatProvisionsForPrompt(provisions: TaxProvision[]): string {
	if (provisions.length === 0) return '';
	return [
		'--- VERIFIED STATUTORY KNOWLEDGE BASE (cite ONLY verified sections/cases below when applicable) ---',
		...provisions.map(
			(p) => `• [${p.citation}]: ${p.summary}`
		),
		'--- END VERIFIED KNOWLEDGE BASE ---'
	].join('\n');
}

export function verifyCitationsAgainstKnowledge(
	citations: Array<{ text: string; confidence: 'high' | 'medium' | 'low' }>,
	provisions: TaxProvision[]
): Array<{ text: string; confidence: 'high' | 'medium' | 'low'; verified?: boolean }> {
	const kbText = provisions.map((p) => `${p.citation} ${p.title}`.toLowerCase()).join(' ');
	const allKbText = VERIFIED_TAX_PROVISIONS.map((p) => `${p.citation} ${p.title}`.toLowerCase()).join(' ');

	return citations.map((c) => {
		const lower = c.text.toLowerCase();
		const sectionTokens = lower.match(/(?:section|sec\.?|rule)\s*\d+[a-z0-9()]*/gi) || [];
		const matched =
			sectionTokens.some((tok) => kbText.includes(tok.replace(/^sec\.?\s*/i, 'section '))) ||
			sectionTokens.some((tok) => allKbText.includes(tok.replace(/^sec\.?\s*/i, 'section '))) ||
			VERIFIED_TAX_PROVISIONS.some((p) =>
				p.keywords.some((kw) => kw.length > 3 && lower.includes(kw))
			);

		return {
			text: c.text,
			confidence: matched ? 'high' : c.confidence === 'high' ? 'medium' : c.confidence,
			verified: matched
		};
	});
}
