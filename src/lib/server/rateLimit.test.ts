import { describe, expect, it } from 'vitest';
import { checkRateLimit, resetRateLimit } from './rateLimit';

describe('checkRateLimit', () => {
	it('allows requests up to maxAttempts and blocks after limit', () => {
		const key = `test-rl-${Date.now()}`;
		expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
		expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
		expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);

		const blocked = checkRateLimit(key, 3, 60_000);
		expect(blocked.allowed).toBe(false);
		expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

		resetRateLimit(key);
		expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
	});
});
