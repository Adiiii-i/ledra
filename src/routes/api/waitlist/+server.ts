import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { waitlistEmails } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const { email, noticeType } = await request.json();

		if (!email || typeof email !== 'string' || !email.includes('@')) {
			return json({ error: 'Valid email is required' }, { status: 400 });
		}

		await db.insert(waitlistEmails).values({ 
			email, 
			noticeType: noticeType || 'Unknown' 
		});

		return json({ success: true });
	} catch (error: any) {
		// Unique constraint violation (SQLite / Postgres)
		if (
			error?.code === '23505' ||
			error?.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
			String(error?.message || '').includes('UNIQUE constraint failed')
		) {
			return json({ success: true, message: 'Already on the waitlist' });
		}
		
		console.error('Waitlist error:', error);
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};
