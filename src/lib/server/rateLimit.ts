const buckets = new Map<string, number[]>();

export type RateLimitResult = {
	allowed: boolean;
	retryAfterSeconds: number;
};

/**
 * Simple in-memory sliding-window rate limiter.
 * Note: for multi-instance serverless deployments, replace with Redis/Upstash.
 */
export function checkRateLimit(
	key: string,
	maxAttempts = 10,
	windowMs = 15 * 60 * 1000
): RateLimitResult {
	const now = Date.now();
	const cutoff = now - windowMs;
	const existing = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

	if (existing.length >= maxAttempts) {
		const oldest = existing[0] ?? now;
		const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
		buckets.set(key, existing);
		return { allowed: false, retryAfterSeconds };
	}

	existing.push(now);
	buckets.set(key, existing);

	// Light housekeeping when the map grows
	if (buckets.size > 2000) {
		for (const [k, list] of buckets.entries()) {
			const pruned = list.filter((ts) => ts > cutoff);
			if (pruned.length === 0) buckets.delete(k);
			else buckets.set(k, pruned);
		}
	}

	return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimit(key: string): void {
	buckets.delete(key);
}
