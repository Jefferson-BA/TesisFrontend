import { describe, expect, it } from 'vitest';
import { readBody } from '@/server/request-body';
describe('Request size limits', () => {
  it('limits a streamed body without Content-Length', async () => {
    const request = new Request('https://app.test', {
      method: 'POST',
      body: '12345',
    });
    await expect(readBody(request, 4)).rejects.toMatchObject({ status: 413 });
  });
  it('accepts a body up to the configured boundary', async () => {
    const request = new Request('https://app.test', {
      method: 'POST',
      body: '1234',
    });
    expect(new TextDecoder().decode(await readBody(request, 4))).toBe('1234');
  });
});
