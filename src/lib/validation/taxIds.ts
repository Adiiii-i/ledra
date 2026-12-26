const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const TAN_REGEX = /^[A-Z]{4}[0-9]{5}[A-Z]$/;

export function validateIndianTaxIds(input: {
	pan?: string | null;
	gstin?: string | null;
	tan?: string | null;
}): string | null {
	const pan = input.pan?.trim().toUpperCase();
	const gstin = input.gstin?.trim().toUpperCase();
	const tan = input.tan?.trim().toUpperCase();

	if (pan && !PAN_REGEX.test(pan)) {
		return 'Invalid PAN format (expected 10 chars, e.g. AABCA1234F).';
	}
	if (gstin && !GSTIN_REGEX.test(gstin)) {
		return 'Invalid GSTIN format (expected 15 chars, e.g. 27AABCA1234F1Z5).';
	}
	if (tan && !TAN_REGEX.test(tan)) {
		return 'Invalid TAN format (expected 10 chars, e.g. MUMA12345B).';
	}
	return null;
}
