import type { PageServerLoad } from './$types';
import { loadToolWorkspaceData } from '$lib/server/workspace';

export const load: PageServerLoad = (event) => loadToolWorkspaceData(event);
