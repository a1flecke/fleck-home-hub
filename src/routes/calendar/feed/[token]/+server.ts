import type { RequestHandler } from './$types';
import { getIdentityServices } from '../../../../lib/server/runtime';
import { exportCalendarIcsByToken } from '../../../../lib/server/calendar-feeds';

export const GET: RequestHandler = async ({ params }) => {
  let services;
  try { services = getIdentityServices(); } catch { return new Response('Service unavailable', { status: 503 }); }

  const ics = exportCalendarIcsByToken(services.db, params.token);
  if (!ics) {
    return new Response('Not found', {
      status: 404,
      headers: {
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex'
      }
    });
  }

  return new Response(ics, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="family-calendar.ics"',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex'
    }
  });
};
