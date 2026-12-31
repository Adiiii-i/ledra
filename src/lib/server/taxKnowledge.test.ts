import { describe, it, expect } from 'vitest';
import { retrieveRelevantProvisions, verifyCitationsAgainstKnowledge } from './taxKnowledge';

describe('taxKnowledge', () => {
	it('retrieves relevant provisions for GSTR-2B ASMT-10 notices', () => {
		const provisions = retrieveRelevantProvisions(
			'ASMT-10 scrutiny notice for GSTR-2B ITC mismatch and Section 17(5) blocked credit',
			'notice_reply'
		);
		const ids = provisions.map((p) => p.id);
		expect(ids).toContain('gst-16-2');
		expect(ids).toContain('gst-61-73');
	});

	it('marks unverified sections with lowered confidence instead of high', () => {
		const provisions = retrieveRelevantProvisions('Section 143(1) mismatch', 'notice_reply');
		const verified = verifyCitationsAgainstKnowledge(
			[
				{ text: 'Section 143(1)(a) Income-tax Act, 1961', confidence: 'high' },
				{ text: 'Section 999XYZ Imaginary Act', confidence: 'high' }
			],
			provisions
		);
		expect(verified[0].verified).toBe(true);
		expect(verified[0].confidence).toBe('high');
		expect(verified[1].verified).toBe(false);
		expect(verified[1].confidence).toBe('medium');
	});
});
