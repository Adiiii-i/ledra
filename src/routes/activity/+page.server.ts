import { desc, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { auditLogs } from '$lib/server/db/schema';
import { requirePageAccess } from '$lib/server/guards';
import { getUsageSummary } from '$lib/server/quota';

export const load: PageServerLoad = async (event) => {
	const access = requirePageAccess(event);

	const [logs, usage] = await Promise.all([
		db
			.select()
			.from(auditLogs)
			.where(eq(auditLogs.ownerKey, access.ownerKey))
			.orderBy(desc(auditLogs.createdAt))
			.limit(100),
		getUsageSummary(access.ownerKey, access.isGuest)
	]);

	return {
		logs,
		usage,
		isGuest: access.isGuest
	};
};
