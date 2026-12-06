import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL } from '@/pages/api/backend/[...path]';
import { SESSION_COOKIE } from '@/server/backend';
import { context } from './helpers';
beforeEach(() => vi.stubEnv('API_URL', 'https://backend.test'));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe('proxy al backend', () => {
  it('preserves Retry-After from authentication and business limits', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { message: 'limited' },
            { status: 429, headers: { 'Retry-After': '23' } },
          ),
        ),
    );
    const input = context('/api/backend/auth/signup', {
      method: 'POST',
      origin: 'https://frontend.test',
      body: {},
    });
    input.context.params.path = 'auth/signup';
    const response = await ALL(input.context);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('23');
  });
  it('reenvía las estadísticas del dashboard con la sesión del servidor', async () => {
    const stats = { cards: { totalOrders: 5 } };
    const fetch = vi.fn().mockResolvedValue(Response.json(stats));
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/admin/dashboard/stats', {
      cookies: { [SESSION_COOKIE]: 'admin-token' },
    });
    input.context.params.path = 'admin/dashboard/stats';
    const response = await ALL(input.context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stats);
    const [url, options] = fetch.mock.calls[0];
    expect(String(url)).toBe('https://backend.test/admin/dashboard/stats');
    expect(options.headers.get('Authorization')).toBe('Bearer admin-token');
  });
  it('usa el token HttpOnly y conserva los filtros sin reenviar credenciales del cliente', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/orders?reservationId=7', {
      cookies: { [SESSION_COOKIE]: 'server-token' },
      headers: { Authorization: 'Bearer forged' },
    });
    input.context.params.path = 'orders';
    const response = await ALL(input.context);
    expect(response.status).toBe(200);
    const [url, options] = fetch.mock.calls[0];
    expect(String(url)).toBe('https://backend.test/orders?reservationId=7');
    expect(options.headers.get('Authorization')).toBe('Bearer server-token');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it.each([
    'auth/login',
    'auth/profile',
    '../orders',
    'orders/../users',
    'orders/%2Fusers',
    'unknown',
    'admin/users',
    'admin/dashboard/unknown',
  ])('bloquea rutas no permitidas: %s', async (path) => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/placeholder');
    input.context.params.path = path;
    expect((await ALL(input.context)).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('no habilita escrituras en la excepción del dashboard', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/admin/dashboard/stats', {
      method: 'POST',
      origin: 'https://frontend.test',
      body: {},
    });
    input.context.params.path = 'admin/dashboard/stats';
    expect((await ALL(input.context)).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('bloquea cambios sin un origen válido', async () => {
    const input = context('/api/backend/orders', {
      method: 'POST',
      origin: 'https://attacker.test',
      body: {},
    });
    input.context.params.path = 'orders';
    expect((await ALL(input.context)).status).toBe(403);
  });
  it('rejects private routes before contacting Nest without a session', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/orders');
    input.context.params.path = 'orders';
    expect((await ALL(input.context)).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('keeps public catalogue available without cookies', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/products');
    input.context.params.path = 'products';
    expect((await ALL(input.context)).status).toBe(200);
  });
  it.each([
    ['GET', 'orders/unknown'],
    ['POST', 'settings/public'],
    ['DELETE', 'orders/7'],
    ['GET', 'superadmin/unknown'],
  ])('blocks undefined operation %s %s', async (method, path) => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/placeholder', {
      method,
      origin: 'https://frontend.test',
      cookies: { [SESSION_COOKIE]: 'token' },
    });
    input.context.params.path = path;
    expect((await ALL(input.context)).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('rejects oversized bodies before forwarding to Nest', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/orders', {
      method: 'POST',
      origin: 'https://frontend.test',
      cookies: { [SESSION_COOKIE]: 'token' },
      body: { data: 'x'.repeat(270000) },
    });
    input.context.params.path = 'orders';
    expect((await ALL(input.context)).status).toBe(413);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('elimina la sesión en un 401 sin ocultar el código del backend', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ message: 'expired' }, { status: 401 }),
        ),
    );
    const input = context('/api/backend/orders', {
      cookies: { [SESSION_COOKIE]: 'token' },
    });
    input.context.params.path = 'orders';
    expect((await ALL(input.context)).status).toBe(401);
    expect(input.cookies.delete).toHaveBeenCalledWith(SESSION_COOKIE, {
      path: '/',
    });
  });
  it('forwards explicit consent using only the HttpOnly session token', async () => {
    const user = {
      id: 1,
      acceptedTerms: true,
      acceptedPrivacy: true,
      termsAcceptedAt: '2026-12-06T12:00:00.000Z',
      privacyAcceptedAt: '2026-12-06T12:00:00.000Z',
    };
    const fetch = vi.fn().mockResolvedValue(Response.json({ user }));
    vi.stubGlobal('fetch', fetch);
    const payload = { acceptedTerms: true, acceptedPrivacy: true };
    const input = context('/api/backend/auth/consent', {
      method: 'POST',
      origin: 'https://frontend.test',
      cookies: { [SESSION_COOKIE]: 'private-token' },
      headers: { Authorization: 'Bearer forged' },
      body: payload,
    });
    input.context.params.path = 'auth/consent';
    const response = await ALL(input.context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user });
    const [url, options] = fetch.mock.calls[0];
    expect(String(url)).toBe('https://backend.test/auth/consent');
    expect(options.headers.get('Authorization')).toBe('Bearer private-token');
    expect(JSON.parse(new TextDecoder().decode(options.body))).toEqual(payload);
  });
  it('blocks consent writes without session cookies', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/auth/consent', {
      method: 'POST',
      origin: 'https://frontend.test',
      body: { acceptedTerms: true, acceptedPrivacy: true },
    });
    input.context.params.path = 'auth/consent';
    expect((await ALL(input.context)).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each(['notifications', 'notifications/unread-count'])(
    'keeps %s private and forwards the session cookie as a backend bearer token',
    async (path) => {
      const fetch = vi
        .fn()
        .mockResolvedValue(Response.json({ unreadCount: 2 }));
      vi.stubGlobal('fetch', fetch);
      const anonymous = context('/api/backend/' + path);
      anonymous.context.params.path = path;
      expect((await ALL(anonymous.context)).status).toBe(401);
      expect(fetch).not.toHaveBeenCalled();
      const signed = context('/api/backend/' + path, {
        cookies: { [SESSION_COOKIE]: 'http-only-token' },
      });
      signed.context.params.path = path;
      expect((await ALL(signed.context)).status).toBe(200);
      expect(fetch.mock.calls[0][1].headers.get('Authorization')).toBe(
        'Bearer http-only-token',
      );
    },
  );
  it.each([400, 401, 404, 503])(
    'preserves notification read error %s',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValue(
            Response.json({ message: 'Request rejected' }, { status }),
          ),
      );
      const input = context('/api/backend/notifications/read-all', {
        method: 'PATCH',
        origin: 'https://frontend.test',
        cookies: { [SESSION_COOKIE]: 'token' },
        body: {},
      });
      input.context.params.path = 'notifications/read-all';
      expect((await ALL(input.context)).status).toBe(status);
    },
  );
  it('allows public chatbot status without creating a visitor or leaking administrative configuration', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(Response.json({ available: false }));
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/chatbot/status');
    input.context.params.path = 'chatbot/status';
    const response = await ALL(input.context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ available: false });
    expect(input.cookies.set).not.toHaveBeenCalled();
    expect(fetch.mock.calls[0][1].headers.has('X-Chatbot-Signature')).toBe(
      false,
    );
  });
  it('preserves the HMAC contract of public ask and signs only on the server', async () => {
    const secret = 'isolated-test-proxy-secret-at-least-32-characters';
    vi.stubEnv('CHATBOT_PROXY_SECRET', secret);
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json({ reply: 'Respuesta' }, { status: 201 }),
      );
    vi.stubGlobal('fetch', fetch);
    const input = context('/api/backend/chatbot/ask', {
      method: 'POST',
      origin: 'https://frontend.test',
      headers: { 'X-Chatbot-Signature': 'forged' },
      body: { message: 'Consulta' },
    });
    input.context.params.path = 'chatbot/ask';
    const response = await ALL(input.context);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ reply: 'Respuesta' });
    const headers = fetch.mock.calls[0][1].headers as Headers;
    expect(headers.get('X-Chatbot-Signature')).toBe(
      createHmac('sha256', secret)
        .update(
          `${headers.get('X-Chatbot-Visitor')}:${headers.get('X-Chatbot-Timestamp')}`,
        )
        .digest('hex'),
    );
    expect(input.cookies.set).toHaveBeenCalledWith(
      'chatbot-visitor',
      expect.any(String),
      expect.objectContaining({ httpOnly: true, secure: true }),
    );
    expect(
      JSON.parse(new TextDecoder().decode(fetch.mock.calls[0][1].body)),
    ).toEqual({ message: 'Consulta' });
  });
  it('keeps chatbot configuration private and passes role rejection from the backend', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json({ message: 'Forbidden' }, { status: 403 }),
      );
    vi.stubGlobal('fetch', fetch);
    const anonymous = context('/api/backend/superadmin/config/chatbot');
    anonymous.context.params.path = 'superadmin/config/chatbot';
    expect((await ALL(anonymous.context)).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
    const signed = context('/api/backend/superadmin/config/chatbot', {
      cookies: { [SESSION_COOKIE]: 'server-token' },
      headers: { Authorization: 'Bearer forged' },
    });
    signed.context.params.path = 'superadmin/config/chatbot';
    expect((await ALL(signed.context)).status).toBe(403);
    expect(fetch.mock.calls[0][1].headers.get('Authorization')).toBe(
      'Bearer server-token',
    );
  });
});
