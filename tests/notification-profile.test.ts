// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/axios';
import { getQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/modules/auth/store/authStore';
import { sessionUserSchema } from '@/modules/auth/types/auth.types';
import { updateOwnProfile } from '@/modules/user/services/user.service';
import { notificationKeys } from '@/modules/notifications/queries/notification-keys';
import { page, profileUser } from './notification-fixtures';
afterEach(() => {
  vi.restoreAllMocks();
  getQueryClient().clear();
  useAuthStore.getState().clearSession();
});
describe('Profile completion and notifications', () => {
  it('preserves metadata without conflating consent and invalidates the reminder after a successful save', async () => {
    const user = {
      ...profileUser,
      phone: '999888777',
      address: 'Av. Lima 123',
      profileComplete: true,
      missingProfileFields: [],
      termsAcceptedAt: '2026-12-06T10:00:00.000Z',
      acceptedPrivacy: true,
      privacyAcceptedAt: '2026-12-06T10:00:00.000Z',
    };
    const client = getQueryClient();
    client.setQueryData(notificationKeys.list(1), {
      pages: [page()],
      pageParams: [undefined],
    });
    client.setQueryData(notificationKeys.count(1), { unreadCount: 1 });
    vi.spyOn(api, 'patch').mockResolvedValue({
      data: { ...user, role: { name: 'user' } },
    });
    const updated = await updateOwnProfile({
      name: 'Client',
      email: profileUser.email,
      phone: user.phone,
      address: user.address,
    });
    expect(updated).toEqual(user);
    expect(client.getQueryState(notificationKeys.list(1))?.isInvalidated).toBe(
      true,
    );
    expect(client.getQueryState(notificationKeys.count(1))?.isInvalidated).toBe(
      true,
    );
    useAuthStore.getState().setUser(updated);
    expect(useAuthStore.getState().user).toMatchObject({
      profileComplete: true,
      missingProfileFields: [],
      acceptedTerms: true,
      acceptedPrivacy: true,
    });
  });
  it('does not resolve a reminder locally when saving the profile fails', async () => {
    const client = getQueryClient();
    client.setQueryData(notificationKeys.count(1), { unreadCount: 1 });
    useAuthStore.setState({ user: profileUser });
    vi.spyOn(api, 'patch').mockRejectedValue(new Error('offline'));
    await expect(
      updateOwnProfile({
        name: 'Client',
        email: profileUser.email,
        address: 'Av. Lima 123',
      }),
    ).rejects.toThrow();
    expect(client.getQueryState(notificationKeys.count(1))?.isInvalidated).toBe(
      false,
    );
    expect(useAuthStore.getState().user?.profileComplete).toBe(false);
  });
  it('validates profile fields separately from legal acceptance', () => {
    expect(
      sessionUserSchema.parse({
        ...profileUser,
        acceptedTerms: false,
        acceptedPrivacy: false,
        profileComplete: true,
        missingProfileFields: [],
      }),
    ).toMatchObject({
      acceptedTerms: false,
      acceptedPrivacy: false,
      profileComplete: true,
    });
    expect(
      sessionUserSchema.safeParse({ ...profileUser, profileComplete: 'true' })
        .success,
    ).toBe(false);
    expect(
      sessionUserSchema.safeParse({
        ...profileUser,
        missingProfileFields: ['password'],
      }).success,
    ).toBe(false);
  });
});
