import crypto from 'node:crypto';
import { json } from '@sveltejs/kit';
import { and, count, eq, gte } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import { auditLogs, usageEvents } from '$lib/server/db/schema';

export function getDailyLimit(isGuest: boolean): number {
	const configured = Number(env.LEDRA_DAILY_AI_LIMIT || '');
	if (Number.isFinite(configured) && configured > 0) return configured;
	return isGuest ? 25 : 100;
}

function getStartOfUtcDay(): Date {
	const now = new Date();
	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function getStartOfUtcMonth(): Date {
	const now = new Date();
	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function getUsageSummary(ownerKey: string, isGuest: boolean) {
	const dayStart = getStartOfUtcDay();
	const monthStart = getStartOfUtcMonth();

	const [[todayRow], [monthRow]] = await Promise.all([
		db
			.select({ total: count() })
			.from(usageEvents)
			.where(and(eq(usageEvents.ownerKey, ownerKey), gte(usageEvents.createdAt, dayStart))),
		db
			.select({ total: count() })
			.from(usageEvents)
			.where(and(eq(usageEvents.ownerKey, ownerKey), gte(usageEvents.createdAt, monthStart)))
	]);

	return {
		usedToday: todayRow?.total ?? 0,
		usedThisMonth: monthRow?.total ?? 0,
		dailyLimit: getDailyLimit(isGuest)
	};
}

export async function checkAndRecordAiUsage(params: {
	ownerKey: string;
	userId: string | null;
	action: string;
	model?: string;
}): Promise<{ ok: true } | { ok: false; response: Response }> {
	const isGuest = !params.userId;
	const limit = getDailyLimit(isGuest);
	const dayStart = getStartOfUtcDay();

	const [row] = await db
		.select({ total: count() })
		.from(usageEvents)
		.where(and(eq(usageEvents.ownerKey, params.ownerKey), gte(usageEvents.createdAt, dayStart)));

	const used = row?.total ?? 0;
	if (used >= limit) {
		return {
			ok: false,
			response: json(
				{
					error: `Daily AI draft limit reached (${used}/${limit}). ${isGuest ? 'Sign in to increase your limit to 100/day.' : 'Please try again tomorrow.'}`,
					quotaExceeded: true,
					used,
					limit
				},
				{ status: 429 }
			)
		};
	}

	await db.insert(usageEvents).values({
		id: crypto.randomUUID(),
		ownerKey: params.ownerKey,
		userId: params.userId,
		action: params.action,
		model: params.model || 'GPT-4o Mini'
	});

	return { ok: true };
}

export async function recordAuditLog(params: {
	ownerKey: string;
	userId: string | null;
	actorName?: string | null;
	action: string;
	targetType: 'document' | 'client';
	targetId?: string | null;
	targetTitle?: string | null;
	details?: string | null;
}): Promise<void> {
	await db.insert(auditLogs).values({
		id: crypto.randomUUID(),
		ownerKey: params.ownerKey,
		userId: params.userId,
		actorName: params.actorName || (params.userId ? 'Account User' : 'Guest (Access Code)'),
		action: params.action,
		targetType: params.targetType,
		targetId: params.targetId ?? null,
		targetTitle: params.targetTitle ?? null,
		details: params.details ?? null
	});
}
