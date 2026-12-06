import { beforeEach, describe, expect, it, vi } from 'vitest';
const post = vi.hoisted(() => vi.fn());
vi.mock('@/api/axios', () => ({ api: { post } }));
import { authService } from '@/modules/auth/services/auth.service';
import {
  sessionUserSchema,
  hasCompleteConsent,
} from '@/modules/auth/types/auth.types';
const user = {
  id: 1,
  email: 'client@example.com',
  role: 'user',
  acceptedTerms: true,
  acceptedPrivacy: true,
  termsAcceptedAt: '2026-12-06T12:00:00.000Z',
  privacyAcceptedAt: '2026-12-06T12:00:00.000Z',
};
beforeEach(() => post.mockReset());
describe('Consent contract', () => {
  it('sends both explicit acceptances and validates the updated public user', async () => {
    post.mockResolvedValue({
      data: {
        user: { ...user, password: 'not-public' },
        access_token: 'not-public',
      },
    });
    expect(await authService.acceptConsent()).toEqual({ user });
    expect(post).toHaveBeenCalledWith('/auth/consent', {
      acceptedTerms: true,
      acceptedPrivacy: true,
    });
  });
  it('rejects incomplete acknowledgement and propagates errors without accepting locally', async () => {
    post.mockResolvedValueOnce({
      data: { user: { ...user, acceptedPrivacy: false } },
    });
    await expect(authService.acceptConsent()).rejects.toThrow();
    post.mockRejectedValueOnce(new Error('offline'));
    await expect(authService.acceptConsent()).rejects.toThrow('offline');
  });
  it('does not infer acceptance from missing fields and validates boolean values and dates', () => {
    expect(
      hasCompleteConsent(
        sessionUserSchema.parse({ id: 1, email: user.email, role: 'user' }),
      ),
    ).toBe(false);
    expect(
      sessionUserSchema.safeParse({ ...user, acceptedTerms: 'true' }).success,
    ).toBe(false);
    expect(
      sessionUserSchema.safeParse({ ...user, termsAcceptedAt: 'invalid' })
        .success,
    ).toBe(false);
  });
});
