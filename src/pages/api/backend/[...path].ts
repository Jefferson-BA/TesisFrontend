import { proxyPolicy } from '@/server/proxy-policy';
import { readBody, BodyError } from '@/server/request-body';
import {
  backendFetch,
  clearSession,
  isSameOrigin,
  json,
  SESSION_COOKIE,
} from '@/server/backend';
import type { APIRoute } from 'astro';
import { signChatbotVisitor } from '@/server/chatbot-identity';

export const prerender = false;
export const ALL: APIRoute = async ({ request, params, cookies, url }) => {
  const path = params.path ?? '';
  const policy = proxyPolicy(path, request.method);
  if (!policy) return json({ message: 'Ruta no disponible' }, 404);
  if (!['GET', 'HEAD'].includes(request.method) && !isSameOrigin(request))
    return json({ message: 'Origen no permitido' }, 403);
  const headers = new Headers({ Accept: 'application/json' });
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (!policy.anonymous && !token)
    return json({ message: 'Inicia sesion para continuar' }, 401);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);
  try {
    if (path === 'chatbot/ask') signChatbotVisitor(cookies, url, headers);
    const response = await backendFetch(
      path,
      {
        method: request.method,
        headers,
        body: ['GET', 'HEAD'].includes(request.method)
          ? undefined
          : await readBody(request),
      },
      url.search,
    );
    if (response.status === 401) clearSession(cookies);
    return new Response(response.body, {
      status: response.status,
      headers: {
        'Content-Type':
          response.headers.get('content-type') ?? 'application/json',
        'Cache-Control': 'no-store',
        ...(response.headers.has('Retry-After')
          ? { 'Retry-After': response.headers.get('Retry-After')! }
          : {}),
      },
    });
  } catch (error) {
    if (error instanceof BodyError)
      return json({ message: error.message }, error.status);
    return json(
      { message: 'El servidor no está disponible. Intenta de nuevo.' },
      502,
    );
  }
};
