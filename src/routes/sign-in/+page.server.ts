import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { getIdentityServices } from '../../lib/server/runtime';
import { isManagedEmail } from '../../lib/server/managed-children';
import { writeSessionCookies } from '../../lib/server/session-cookies';

export const actions = {
  default: async ({ request, cookies, setHeaders }) => {
    setHeaders({ 'cache-control': 'no-store' });
    let services;
    try { services = getIdentityServices(); } catch { return fail(503, { email: '', message: 'Sign-in is unavailable. Try again shortly.' }); }
    const { db, auth, origin } = services;
    if (request.headers.get('origin') !== origin) {
      return fail(403, { email: '', message: 'Open sign-in from your home hub.' });
    }
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim().slice(0, 254);
    const password = String(form.get('password') ?? '');
    if (!email || !password || isManagedEmail(email)) {
      return fail(401, { email, message: 'Unable to sign in. Check your details or try again later.' });
    }

    const forwardHeaders: Record<string, string> = {
      'content-type': 'application/json',
      origin
    };
    const userAgent = request.headers.get('user-agent');
    if (userAgent) forwardHeaders['user-agent'] = userAgent;

    let response: Response;
    try {
      response = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
        method: 'POST',
        headers: forwardHeaders,
        body: JSON.stringify({ email, password })
      }));
    } catch {
      return fail(503, { email, message: 'Sign-in is unavailable. Try again shortly.' });
    }

    if (response.status === 429) {
      return fail(429, { email, message: 'Too many sign-in attempts. Wait a moment and try again.' });
    }
    if (!response.ok) {
      return fail(401, { email, message: 'Unable to sign in. Check your details or try again later.' });
    }

    const payload = await response.clone().json().catch(() => null) as { token?: string; user?: { id?: string } } | null;
    const hasActive = payload?.user?.id
      ? Boolean(db.prepare('SELECT 1 FROM active_membership WHERE user_id = ? LIMIT 1').get(payload.user.id))
      : false;
    if (!hasActive) {
      if (payload?.token) db.prepare('DELETE FROM session WHERE token = ?').run(payload.token);
      return fail(401, { email, message: 'Unable to sign in. Check your details or try again later.' });
    }

    writeSessionCookies(cookies, response.headers.getSetCookie());
    redirect(303, '/dashboard');
  }
} satisfies Actions;
