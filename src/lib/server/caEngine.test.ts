import { describe, it, expect } from 'vitest';
import {
	computeDeterministicAuditChecks,
	computeDeterministicGst,
	computeDeterministicTds,
	reconcilePurchaseRegisterWith2B
} from './caEngine';
import { maskPii, unmaskPii } from './piiMask';
import { retrieveRelevantProvisions, verifyCitationsAgainstKnowledge } from './taxKnowledge';
import { validateIndianTaxIds } from '../validation/taxIds';

describe('Deterministic GST Engine', () => {
	it('computes outward tax, eligible ITC, blocked 17(5) ITC, and RCM accurately', () => {
		const sample = `
Outward Intra-state B2B Sales: Taxable ₹36,00,000 | CGST 9% ₹3,24,000 | SGST 9% ₹3,24,000
Raw Material ITC: IGST ₹2,70,000
SUV Car for Director (Blocked u/s 17(5)): CGST ₹1,40,000 | SGST ₹1,40,000
Legal Advocate Fees (RCM u/s 9(3)): ₹1,50,000 | IGST 18%: ₹27,000
`;
		const res = computeDeterministicGst(sample, '27AABCA1234F1Z5', 'Nov 2026');
		expect(res.outwardTaxable).toBe(3600000);
		expect(res.cgstOutput).toBe(324000);
		expect(res.sgstOutput).toBe(324000);
		expect(res.eligibleItc).toBe(270000);
		expect(res.blockedItc).toBe(280000);
		expect(res.rcmLiability).toBe(27000);
		expect(res.netPayable).toBe(648000 - 270000 + 27000);
	});

	it('reconciles Books CSV against GSTR-2B JSON/CSV invoice-by-invoice', () => {
		const books = `GSTIN,InvoiceNo,Tax\n27AABCM1234F1Z5,INV-101,36000\n27AABCK9988A1Z2,KE-409,62000\n27AABCR5544M1Z9,INV-205,18000`;
		const gstr2b = `GSTIN,InvoiceNo,Tax\n27AABCM1234F1Z5,INV-101,36000\n27AABCR5544M1Z9,INV-205,15000\n27AABCZ7711K1Z1,INV-310,9000`;
		const recon = reconcilePurchaseRegisterWith2B(books, gstr2b);

		expect(recon.summary.matchedCount).toBe(1);
		expect(recon.summary.matchedItc).toBe(36000);
		expect(recon.summary.missingIn2bCount).toBe(1);
		expect(recon.summary.missingIn2bItc).toBe(62000);
		expect(recon.summary.onlyIn2bCount).toBe(1);
		expect(recon.summary.onlyIn2bItc).toBe(9000);
		expect(recon.summary.varianceCount).toBe(1);
		expect(recon.summary.varianceDiff).toBe(3000);
	});
});

describe('Deterministic TDS & Audit Engine', () => {
	it('computes section totals, challan shortfall, and Sec 206AA flags', () => {
		const tdsInput = `
1. Apex Logistics - Sec 194C - Gross ₹6,50,000 - TDS ₹13,000
2. Rao Associates - Sec 194J - Gross ₹4,00,000 - TDS ₹40,000
3. Consultant (PAN missing) - Sec 194J - Gross ₹1,00,000 - TDS ₹10,000
Challan #281: ₹13,000
`;
		const res = computeDeterministicTds(tdsInput, 'MUMA12345B', 'Form 26Q', 'Q3 FY 2025-26');
		expect(res.totalGrossAmount).toBe(1150000);
		expect(res.totalTdsDeducted).toBe(63000);
		expect(res.totalDeposited).toBe(13000);
		expect(res.shortfallOrInterest).toBe(50000);
		expect(res.flags.some((f) => f.includes('206AA'))).toBe(true);
		expect(res.fvuText).toContain('MUMA12345B');
	});

	it('detects Sec 32 depreciation and Sec 40(a)(ia) disallowance', () => {
		const auditInput = `WDV Plant (15%): Opening ₹1,80,00,000, Additions >180 days ₹40,00,000. TDS u/s 194C not deducted on ₹2,50,000.`;
		const checks = computeDeterministicAuditChecks(auditInput);
		expect(checks.some((c) => c.includes('33,00,000'))).toBe(true);
		expect(checks.some((c) => c.includes('75,000'))).toBe(true);
	});
});

describe('PII Masking, Tax IDs, and Verified Knowledge Base', () => {
	it('masks and restores PAN, GSTIN, TAN, email, and client name cleanly', () => {
		const input =
			'Client Acme Precision Pvt Ltd with PAN AABCA1234F, GSTIN 27AABCA1234F1Z5, TAN MUMA12345B, email ca@acme.in';
		const { maskedText, vault } = maskPii(input, ['Acme Precision Pvt Ltd']);
		expect(maskedText).not.toContain('AABCA1234F');
		expect(maskedText).not.toContain('27AABCA1234F1Z5');
		expect(maskedText).not.toContain('Acme Precision Pvt Ltd');
		expect(vault.maskedCount).toBeGreaterThanOrEqual(4);
		expect(unmaskPii(maskedText, vault)).toBe(input);
	});

	it('validates Indian PAN, GSTIN, and TAN formats', () => {
		expect(validateIndianTaxIds({ pan: 'AABCA1234F', gstin: '27AABCA1234F1Z5', tan: 'MUMA12345B' })).toBeNull();
		expect(validateIndianTaxIds({ pan: 'INVALID' })).not.toBeNull();
		expect(validateIndianTaxIds({ gstin: '12345' })).not.toBeNull();
	});

	it('verifies statutory citations against taxKnowledge KB', () => {
		const kb = retrieveRelevantProvisions('Section 143(1) PF disallowance u/s 36(1)(va)', 'notice_reply');
		expect(kb.length).toBeGreaterThan(0);
		const verified = verifyCitationsAgainstKnowledge(
			[
				{ text: 'Section 36(1)(va) Income-tax Act', confidence: 'medium' },
				{ text: 'Section 999 Imaginary Act', confidence: 'high' }
			],
			kb
		);
		expect(verified[0].verified).toBe(true);
		expect(verified[0].confidence).toBe('high');
		expect(verified[1].verified).toBe(false);
		expect(verified[1].confidence).toBe('medium');
	});
});
