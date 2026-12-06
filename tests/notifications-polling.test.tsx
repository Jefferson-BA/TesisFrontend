import type { MockInstance } from 'vitest';
// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/axios';
import {
  useNotifications,
  NOTIFICATIONS_INTERVAL,
} from '@/modules/notifications/hooks/useNotifications';
import { useAuthStore } from '@/modules/auth/store/authStore';
import { page, profileUser } from './notification-fixtures';
let client: QueryClient;
let get: MockInstance<typeof api.get>;
beforeEach(() => {
  vi.useFakeTimers();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  useAuthStore.setState({ user: profileUser, loading: false });
  get = vi.spyOn(api, 'get').mockImplementation(async (path) => ({
    data: path === '/notifications/unread-count' ? { unreadCount: 1 } : page(),
  }));
});
afterEach(() => {
  cleanup();
  client.clear();
  useAuthStore.getState().clearSession();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
}
describe('Notification lifecycle', () => {
  it('polls once per minute, skips hidden tabs, and stops on logout and unmount', async () => {
    const visibility = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('visible');
    const { unmount } = renderHook(() => useNotifications(1, false), {
      wrapper,
    });
    await settle();
    expect(get).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(NOTIFICATIONS_INTERVAL);
    });
    expect(get).toHaveBeenCalledTimes(2);
    visibility.mockReturnValue('hidden');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(NOTIFICATIONS_INTERVAL);
    });
    expect(get).toHaveBeenCalledTimes(2);
    visibility.mockReturnValue('visible');
    act(() => useAuthStore.getState().clearSession());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(NOTIFICATIONS_INTERVAL * 2);
      window.dispatchEvent(new Event('focus'));
    });
    expect(get).toHaveBeenCalledTimes(2);
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(NOTIFICATIONS_INTERVAL * 2);
    });
    expect(get).toHaveBeenCalledTimes(2);
  });
  it('refreshes count on focus and refreshes the list only when the panel is open', async () => {
    const { rerender } = renderHook(({ open }) => useNotifications(1, open), {
      initialProps: { open: false },
      wrapper,
    });
    await settle();
    get.mockClear();
    act(() => window.dispatchEvent(new Event('focus')));
    await settle();
    expect(get.mock.calls.map(([path]) => path)).toEqual([
      '/notifications/unread-count',
    ]);
    rerender({ open: true });
    await settle();
    get.mockClear();
    act(() => window.dispatchEvent(new Event('focus')));
    await settle();
    expect(get.mock.calls.map(([path]) => path).sort()).toEqual([
      '/notifications',
      '/notifications/unread-count',
    ]);
    get.mockClear();
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    await settle();
    expect(get.mock.calls.map(([path]) => path).sort()).toEqual([
      '/notifications',
      '/notifications/unread-count',
    ]);
  });
});
