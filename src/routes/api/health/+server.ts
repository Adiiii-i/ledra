import { json } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';

export const GET: RequestHandler = async () => {
	let dbConnected = false;
	try {
		await db.execute(sql`SELECT 1`);
		dbConnected = true;
	} catch {
		dbConnected = false;
	}

	return json(
		{
			status: dbConnected ? 'healthy' : 'degraded',
			database: dbConnected ? 'connected' : 'unreachable',
			aiConfigured: Boolean(env.OPENROUTER_API_KEY),
			googleOAuthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
			timestamp: new Date().toISOString()
		},
		{ status: dbConnected ? 200 : 503 }
	);
};
