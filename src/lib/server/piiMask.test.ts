import { describe, it, expect } from 'vitest';
import { maskPii, unmaskPii } from './piiMask';

describe('piiMask', () => {
	it('masks GSTIN before embedded PAN and restores both cleanly', () => {
		const input =
			'Client GSTIN 27ABCDE1234F1Z5 and proprietor PAN ABCDE1234F, TAN ABCD12345E.';
		const { maskedText, vault } = maskPii(input);

		expect(maskedText).toContain('[GSTIN_1]');
		expect(maskedText).toContain('[PAN_1]');
		expect(maskedText).toContain('[TAN_1]');
		expect(maskedText).not.toContain('27ABCDE1234F1Z5');
		expect(maskedText).not.toContain('ABCDE1234F');
		expect(unmaskPii(maskedText, vault)).toBe(input);
	});

	it('masks valid 10-digit Indian phones without corrupting longer reference numbers', () => {
		const input = 'Call +91 9876543210 regarding invoice ref 1239876543210.';
		const { maskedText, vault } = maskPii(input);

		expect(maskedText).toContain('[PHONE_1]');
		expect(maskedText).toContain('1239876543210');
		expect(unmaskPii(maskedText, vault)).toBe(input);
	});

	it('masks longest known client names first to avoid partial substring leakage', () => {
		const input = 'Invoice for Acme India Pvt Ltd (unit of Acme).';
		const { maskedText, vault } = maskPii(input, ['Acme', 'Acme India Pvt Ltd']);

		expect(maskedText).toBe('Invoice for [CLIENT_NAME_1] (unit of [CLIENT_NAME_2]).');
		expect(unmaskPii(maskedText, vault)).toBe(input);
	});
});
