import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireApiAccess } from '$lib/server/guards';
import { reconcilePurchaseRegisterWith2B } from '$lib/server/caEngine';

export const POST: RequestHandler = async (event) => {
	const auth = requireApiAccess(event);
	if (!auth.ok) return auth.response;

	const body = await event.request.json().catch(() => ({}));
	const booksData = typeof body?.booksData === 'string' ? body.booksData : '';
	const gstr2bData = typeof body?.gstr2bData === 'string' ? body.gstr2bData : '';

	if (!booksData.trim() || !gstr2bData.trim()) {
		return json(
			{ error: 'Both Purchase Register data and GSTR-2B data are required for reconciliation.' },
			{ status: 400 }
		);
	}

	const result = reconcilePurchaseRegisterWith2B(booksData, gstr2bData);
	return json(result);
};
