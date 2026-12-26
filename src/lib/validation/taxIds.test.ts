import { describe, expect, it } from 'vitest';
import { validateIndianTaxIds } from './taxIds';

describe('validateIndianTaxIds', () => {
	it('accepts valid PAN, GSTIN, and TAN values', () => {
		expect(
			validateIndianTaxIds({
				pan: 'aabca1234f',
				gstin: '27aabca1234f1z5',
				tan: 'muma12345b'
			})
		).toBeNull();
	});

	it('allows empty/missing optional IDs', () => {
		expect(validateIndianTaxIds({ pan: '', gstin: null, tan: undefined })).toBeNull();
	});

	it('rejects malformed PAN', () => {
		expect(validateIndianTaxIds({ pan: 'INVALID123' })).toContain('Invalid PAN');
	});

	it('rejects malformed GSTIN', () => {
		expect(validateIndianTaxIds({ gstin: '27AABCA1234' })).toContain('Invalid GSTIN');
	});

	it('rejects malformed TAN', () => {
		expect(validateIndianTaxIds({ tan: '12345ABCDE' })).toContain('Invalid TAN');
	});
});
