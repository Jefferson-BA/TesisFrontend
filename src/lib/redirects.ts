import { getDefaultRouteByRole, type AppRole } from './auth-utils';

/** Only return to pages in this application that the current role may open. */
export function loginDestination(
  value: string | null | undefined,
  role: AppRole,
): string {
  const fallback = getDefaultRouteByRole(role);
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\r\n]/.test(value)
  )
    return fallback;
  try {
    const url = new URL(value, 'https://local.invalid');
    if (
      url.origin !== 'https://local.invalid' ||
      /%(?:2f|5c)/i.test(url.pathname)
    )
      return fallback;
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (/^\/superadmin(?:\/|$)/.test(path) && role !== 'superadmin')
      return fallback;
    if (/^\/admin(?:\/|$)/.test(path) && role === 'user') return fallback;
    if (!(
      /^(?:\/user(?:\/|$)|\/admin(?:\/|$)|\/superadmin(?:\/|$))/.test(path) ||
      path === '/checkout' ||
      path === '/menu' ||
      path === '/cart' ||
      path === '/'
    ))
      return fallback;
    return url.pathname + url.search;
  } catch {
    return fallback;
  }
}

export function loginURL(path: string): string {
  return '/login?next=' + encodeURIComponent(path);
}
