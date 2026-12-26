import { env } from '$env/dynamic/private';

export const MODEL_MAP: Record<string, string> = {
	'GPT-4o': 'openai/gpt-4o',
	'GPT-4o Mini': 'openai/gpt-4o-mini',
	'Claude 3.5': 'anthropic/claude-3.5-sonnet'
};

export const DEFAULT_MODEL = 'openai/gpt-4o-mini';
const API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export type AiMessage = {
	role: 'system' | 'user' | 'assistant';
	content: string;
};

export type OpenRouterResult<T> =
	| { ok: true; data: T; rawText: string }
	| { ok: false; status: number; error: string; rawText?: string };

export function parseJsonLoose<T>(rawText: string): T | null {
	try {
		return JSON.parse(rawText) as T;
	} catch {
		const stripped = rawText
			.replace(/^```(?:json)?\s*\n?/i, '')
			.replace(/\n?```\s*$/i, '')
			.trim();
		try {
			return JSON.parse(stripped) as T;
		} catch {
			const match = stripped.match(/\{[\s\S]*\}/);
			if (match) {
				try {
					return JSON.parse(match[0]) as T;
				} catch {
					return null;
				}
			}
			return null;
		}
	}
}

export async function callOpenRouterJson<T>(params: {
	messages: AiMessage[];
	model?: string;
	temperature?: number;
	maxTokens?: number;
}): Promise<OpenRouterResult<T>> {
	const apiKey = env.OPENROUTER_API_KEY;
	if (!apiKey) {
		return {
			ok: false,
			status: 500,
			error: 'Server is missing OPENROUTER_API_KEY. Add it to your .env file.'
		};
	}

	const selectedModel = (params.model && MODEL_MAP[params.model]) || DEFAULT_MODEL;

	let response: Response;
	try {
		response = await fetch(API_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${apiKey}`,
				'HTTP-Referer': env.ORIGIN || 'https://ledra.app',
				'X-Title': 'Ledra'
			},
			body: JSON.stringify({
				model: selectedModel,
				messages: params.messages,
				temperature: params.temperature ?? 0.2,
				top_p: 0.7,
				max_tokens: params.maxTokens ?? 2000,
				stream: false
			})
		});
	} catch (err) {
		console.error('OpenRouter network error:', err);
		return {
			ok: false,
			status: 502,
			error: 'Could not reach OpenRouter API. Check internet connection or server network access.'
		};
	}

	if (!response.ok) {
		const errText = await response.text();
		console.error('OpenRouter API error:', errText);
		let detail = 'AI drafting request failed. Please try again in a moment.';
		try {
			const parsedErr = JSON.parse(errText);
			if (parsedErr?.error?.message) {
				detail = `OpenRouter error: ${parsedErr.error.message}`;
			}
		} catch {
			// keep generic detail
		}
		return {
			ok: false,
			status: response.status === 402 ? 402 : 502,
			error: detail
		};
	}

	const payload = await response.json();
	const rawText: string | undefined = payload?.choices?.[0]?.message?.content;

	if (!rawText) {
		return {
			ok: false,
			status: 502,
			error: 'The model returned an empty response. Please try again.'
		};
	}

	const parsed = parseJsonLoose<T>(rawText);
	if (!parsed) {
		return {
			ok: false,
			status: 502,
			error: 'Could not parse the structured AI output. Please try again.',
			rawText
		};
	}

	return { ok: true, data: parsed, rawText };
}
