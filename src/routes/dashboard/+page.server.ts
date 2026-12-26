import { desc, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { clients, documents } from '$lib/server/db/schema';
import { requirePageAccess } from '$lib/server/guards';
import { getUsageSummary } from '$lib/server/quota';

export const load: PageServerLoad = async (event) => {
	const access = requirePageAccess(event);

	const [docRows, clientRows, usage] = await Promise.all([
		db
			.select()
			.from(documents)
			.where(eq(documents.ownerKey, access.ownerKey))
			.orderBy(desc(documents.updatedAt)),
		db
			.select()
			.from(clients)
			.where(eq(clients.ownerKey, access.ownerKey))
			.orderBy(desc(clients.updatedAt)),
		getUsageSummary(access.ownerKey, access.isGuest)
	]);

	return {
		documents: docRows,
		clients: clientRows,
		isGuest: access.isGuest,
		usage
	};
};
