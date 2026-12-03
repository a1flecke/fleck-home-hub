import type { LayoutServerLoad } from './$types';
import { requestAccess } from '../lib/server/request-access';

export const load: LayoutServerLoad = async ({ request }) => {
  const access = await requestAccess(request);
  if (access.status !== 'member') {
    return { shell: null };
  }
  return {
    shell: {
      role: access.role,
      name: access.name,
      householdId: access.householdId
    }
  };
};
