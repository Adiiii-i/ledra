export type PiiVault = {
	replacements: Array<{ token: string; original: string }>;
	maskedCount: number;
};

const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g;
const GSTIN_RE = /\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g;
const TAN_RE = /\b[A-Z]{4}[0-9]{5}[A-Z]\b/g;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// Prevent matching trailing 10 digits of longer account/invoice reference numbers
const PHONE_RE = /(?<![0-9A-Za-z])(?:\+91[\s-]?)?[6-9][0-9]{9}(?![0-9])/g;

/**
 * Masks sensitive client identifiers (Client Name, GSTIN, PAN, TAN, Email, Phone)
 * before sending payloads to external LLM providers, and provides an unmask helper.
 */
export function maskPii(
	text: string,
	knownNames: Array<string | null | undefined> = []
): { maskedText: string; vault: PiiVault } {
	const map = new Map<string, string>();
	const counters: Record<string, number> = {};

	const register = (prefix: string, original: string): string => {
		const existing = map.get(original);
		if (existing) return existing;
		counters[prefix] = (counters[prefix] || 0) + 1;
		const token = `[${prefix}_${counters[prefix]}]`;
		map.set(original, token);
		return token;
	};

	let masked = text;

	// Mask longer/specific identifiers first (GSTIN contains PAN inside it)
	masked = masked.replace(GSTIN_RE, (m) => register('GSTIN', m));
	masked = masked.replace(PAN_RE, (m) => register('PAN', m));
	masked = masked.replace(TAN_RE, (m) => register('TAN', m));
	masked = masked.replace(EMAIL_RE, (m) => register('EMAIL', m));
	masked = masked.replace(PHONE_RE, (m) => register('PHONE', m));

	const sortedNames = Array.from(
		new Set(
			knownNames
				.map((n) => n?.trim() ?? '')
				.filter((n) => n.length >= 3)
		)
	).sort((a, b) => b.length - a.length);

	for (const name of sortedNames) {
		const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const re = new RegExp(escaped, 'gi');
		if (re.test(masked)) {
			const token = register('CLIENT_NAME', name);
			masked = masked.replace(re, token);
		}
	}

	const replacements = Array.from(map.entries()).map(([original, token]) => ({
		token,
		original
	}));

	return {
		maskedText: masked,
		vault: {
			replacements,
			maskedCount: replacements.length
		}
	};
}

export function unmaskPii(text: string, vault: PiiVault): string {
	if (!text || vault.replacements.length === 0) return text;
	let out = text;
	for (const { token, original } of vault.replacements) {
		out = out.split(token).join(original);
	}
	return out;
}
