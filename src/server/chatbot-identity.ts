import { createHmac, randomUUID } from 'node:crypto';
import type { AstroCookies } from 'astro';

export function signChatbotVisitor(
  cookies: AstroCookies,
  url: URL,
  headers: Headers,
) {
  const secret =
    process.env.CHATBOT_PROXY_SECRET || import.meta.env.CHATBOT_PROXY_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('Falta configurar CHATBOT_PROXY_SECRET');
  const previous = cookies.get('chatbot-visitor')?.value;
  const visitor =
    previous && /^[a-f0-9-]{36}$/i.test(previous) ? previous : randomUUID();
  if (visitor !== previous)
    cookies.set('chatbot-visitor', visitor, {
      httpOnly: true,
      secure: url.protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      maxAge: 2592000,
    });
  const timestamp = String(Date.now());
  headers.set('X-Chatbot-Visitor', visitor);
  headers.set('X-Chatbot-Timestamp', timestamp);
  headers.set(
    'X-Chatbot-Signature',
    createHmac('sha256', secret)
      .update(`${visitor}:${timestamp}`)
      .digest('hex'),
  );
}
