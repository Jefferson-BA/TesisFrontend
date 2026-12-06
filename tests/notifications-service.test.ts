import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/axios';
import { notificationsService } from '@/modules/notifications/services/notifications.service';
import { notificationHref } from '@/modules/notifications/utils/notification-links';
import { notificationError } from '@/modules/notifications/utils/notification-error';
import { notice, page } from './notification-fixtures';
beforeEach(() => vi.restoreAllMocks());
describe('Notifications contract', () => {
  it('validates the page and forwards the cursor without a user selector', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: page() });
    expect(await notificationsService.list('opaque/cursor+')).toEqual(page());
    expect(get).toHaveBeenCalledWith('/notifications', {
      params: { limit: 20, cursor: 'opaque/cursor+' },
      signal: undefined,
    });
  });
  it('rejects malformed responses instead of inventing counts', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { ...page(), unreadCount: -1 },
    });
    await expect(notificationsService.list()).rejects.toThrow();
  });
  it.each([400, 401, 404, 503])('preserves HTTP %s errors', async (status) => {
    const error = Object.assign(new Error('failed'), {
      isAxiosError: true,
      response: { status },
    });
    vi.spyOn(api, 'get').mockRejectedValue(error);
    await expect(notificationsService.count()).rejects.toBe(error);
    expect(notificationError(error)).toEqual(expect.any(String));
  });
  it('uses only known routes, ignores injected destinations, and supports orphaned notifications', () => {
    expect(
      notificationHref({
        ...notice,
        type: 'profile_incomplete',
        reservationId: null,
        data: { url: 'https://attacker.example' },
      }),
    ).toBe('/user/profile');
    expect(notificationHref({ ...notice, reservationId: null })).toBe(
      '/user/profile',
    );
  });
});
