import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import { env } from '$env/dynamic/private';

const connectionString =
	env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres';

const client = postgres(connectionString, {
	prepare: false,
	ssl: connectionString.includes('supabase.com') ? 'require' : undefined
});

export const db = drizzle(client, { schema });
