import type { LayoutServerLoad } from './$types';
import { localDate } from '../lib/chores/recurrence';
import { notificationBadgeCount } from '../lib/server/notifications';
import { requestAccess } from '../lib/server/request-access';

export const load: LayoutServerLoad = async ({ request }) => {
  const access = await requestAccess(request);
  if (access.status !== 'member') {
    return { shell: null };
  }
  const settings = access.db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?')
    .get(access.householdId) as { timezone: string } | undefined;
  const today = localDate(new Date(), settings?.timezone ?? 'America/Chicago');
  let attentionCount: number;
  try {
    attentionCount = notificationBadgeCount(access.db, access.userId, access.householdId, today);
  } catch { attentionCount = 0; }
  return {
    shell: {
      role: access.role,
      name: access.name,
      householdId: access.householdId,
      attentionCount
    }
  };
};
