import { getDefaultRouteByRole } from '@/lib/auth-utils';
import {
  sessionUserSchema,
  hasCompleteConsent,
} from '@/modules/auth/types/auth.types';
import { backendFetch, clearSession, SESSION_COOKIE } from '@/server/backend';
import type { APIContext, MiddlewareNext } from 'astro';
import { z } from 'zod';
import { loginDestination, loginURL } from '@/lib/redirects';

async function routeRequest(
  { url, cookies, redirect }: APIContext,
  next: MiddlewareNext,
) {
  const path = url.pathname;
  const admin = /^\/admin(?:\/|$)/.test(path);
  const superadmin = /^\/superadmin(?:\/|$)/.test(path);
  const userPage = /^\/user(?:\/|$)/.test(path) || /^\/checkout\/?$/.test(path);
  const authPage = /^\/(login|register)\/?$/.test(path);
  if (!admin && !superadmin && !userPage && !authPage) return next();
  const token = cookies.get(SESSION_COOKIE)?.value;
  let role: 'user' | 'admin' | 'superadmin' | undefined;
  let consentComplete = false;
  if (token) {
    try {
      const response = await backendFetch('auth/profile', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) clearSession(cookies);
      else if (!response.ok) throw new Error('No se pudo verificar la sesión');
      else {
        const user = z
          .object({ user: sessionUserSchema })
          .parse(await response.json()).user;
        role = user.role;
        consentComplete = hasCompleteConsent(user);
      }
    } catch {
      return new Response(
        'No se pudo verificar tu sesión. Intenta nuevamente en unos momentos.',
        {
          status: 503,
          headers: {
            'Cache-Control': 'no-store',
            'Content-Type': 'text/plain; charset=utf-8',
          },
        },
      );
    }
  }
  if (authPage) {
    if (role && !consentComplete && /^\/register\/?$/.test(path))
      return redirect(
        loginURL(loginDestination(url.searchParams.get('next'), role)),
      );
    if (role && consentComplete)
      return redirect(loginDestination(url.searchParams.get('next'), role));
    const response = await next();
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  }
  if (!role || !consentComplete) return redirect(loginURL(path + url.search));
  if (superadmin && role !== 'superadmin')
    return redirect(getDefaultRouteByRole(role));
  if (admin && role === 'user') return redirect('/');
  if (['/admin', '/admin/', '/superadmin', '/superadmin/'].includes(path)) {
    return redirect(superadmin ? '/superadmin/dashboard' : '/admin/dashboard');
  }
  const response = await next();
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function onRequest(
  context: APIContext,
  next: MiddlewareNext,
): Promise<Response> {
  const response = await routeRequest(context, next);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return response;
}
