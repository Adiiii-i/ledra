import type { User, Session } from 'better-auth/minimal';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		interface Locals {
			user?: User;
			session?: Session;
			accessGranted: boolean;
			guestId?: string;
			ownerKey?: string;
			firmId?: string;
			firmName?: string;
			firmRole?: 'partner' | 'manager' | 'article';
			firmLetterhead?: {
				name: string;
				frn: string | null;
				address: string | null;
				partnerName: string | null;
				membershipNo: string | null;
				tagline: string | null;
			};
		}

		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
