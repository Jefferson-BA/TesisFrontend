import type { MockInstance } from 'vitest';
// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  act,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/axios';
import { NotificationBell } from '@/modules/notifications/components/NotificationBell';
import { useAuthStore } from '@/modules/auth/store/authStore';
import { notice, page, profileUser } from './notification-fixtures';
import type { NotificationsPage } from '@/modules/notifications/types/notification.types';

vi.mock('@/components/shared/QueryProvider', () => ({
  QueryProvider: ({ children }: { children: import('react').ReactNode }) =>
    children,
}));
let client: QueryClient;
let first: NotificationsPage;
let second: NotificationsPage;
let count: number;
let get: MockInstance<typeof api.get>;
let patch: MockInstance<typeof api.patch>;
beforeEach(() => {
  first = page();
  second = page([]);
  count = 1;
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  useAuthStore.setState({ user: profileUser, loading: false, error: null });
  get = vi.spyOn(api, 'get').mockImplementation(async (path, config) => ({
    data:
      path === '/notifications/unread-count'
        ? { unreadCount: count }
        : config?.params &&
            typeof config.params === 'object' &&
            'cursor' in config.params &&
            config.params.cursor
          ? second
          : first,
  }));
  patch = vi.spyOn(api, 'patch').mockImplementation(async (path) => {
    if (path === '/notifications/read-all') {
      first = page(
        first.items.map((item) => ({
          ...item,
          readAt: '2026-12-06T16:00:00.000Z',
        })),
        1,
      );
      // Another event can arrive during read-all; the counter must come from the server.
      count = 1;
      return { data: { updatedCount: 2 } };
    }
    const notification = { ...notice, readAt: '2026-12-06T16:00:00.000Z' };
    first = page([notification], 0);
    count = 0;
    return { data: { notification } };
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  useAuthStore.getState().clearSession();
  vi.restoreAllMocks();
});
function view() {
  render(
    <QueryClientProvider client={client}>
      <NotificationBell />
    </QueryClientProvider>,
  );
}
async function open() {
  view();
  const trigger = await screen.findByRole('button', {
    name: /Notificaciones, 1 sin leer/,
  });
  fireEvent.click(trigger);
  return screen.findByRole('dialog', { name: 'Notificaciones' });
}
describe('Notification bell', () => {
  it('fetches the counter before opening and renders text, date and a real reservation link', async () => {
    view();
    const trigger = await screen.findByRole('button', {
      name: 'Notificaciones, 1 sin leer',
    });
    expect(get.mock.calls.some(([path]) => path === '/notifications')).toBe(
      false,
    );
    fireEvent.click(trigger);
    expect(await screen.findByText('Reserva aprobada')).toBeTruthy();
    expect(screen.getByText(notice.message)).toBeTruthy();
    expect(document.querySelector('time')?.getAttribute('datetime')).toBe(
      notice.createdAt,
    );
    expect(
      screen
        .getByRole('link', { name: 'Ver reserva #66' })
        .getAttribute('href'),
    ).toBe('/user/profile?reservationId=66#mis-reservas');
  });
  it('uses opaque cursors and removes duplicate IDs between pages', async () => {
    const welcome = {
      ...notice,
      id: '22222222-2222-4222-8222-222222222222',
      type: 'welcome' as const,
      title: 'Bienvenida',
      reservationId: null,
      data: {},
    };
    first = { ...page(), hasMore: true, nextCursor: 'opaque+/cursor=' };
    second = page([notice, welcome]);
    const dialog = await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Cargar más' }));
    expect(await screen.findByText('Bienvenida')).toBeTruthy();
    expect(within(dialog).getAllByText('Reserva aprobada')).toHaveLength(1);
    expect(get).toHaveBeenCalledWith(
      '/notifications',
      expect.objectContaining({
        params: { limit: 20, cursor: 'opaque+/cursor=' },
        signal: expect.any(AbortSignal),
      }),
    );
    expect(screen.queryByRole('button', { name: 'Cargar más' })).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Ver mi perfil' }).getAttribute('href'),
    ).toBe('/user/profile');
  });
  it('marks one as read and refreshes the authoritative count', async () => {
    await open();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Marcar como leída: Reserva aprobada',
      }),
    );
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith(
        `/notifications/${notice.id}/read`,
        {},
      ),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: 'Notificaciones, 0 sin leer',
          hidden: true,
        }),
      ).toBeTruthy(),
    );
    expect(
      screen.queryByRole('button', {
        name: 'Marcar como leída: Reserva aprobada',
      }),
    ).toBeNull();
  });
  it('reads all without assuming zero when a new event has arrived', async () => {
    await open();
    await screen.findByText('Reserva aprobada');
    fireEvent.click(
      screen.getByRole('button', { name: 'Marcar todas como leídas' }),
    );
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/notifications/read-all', {}),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('button', {
          name: 'Marcar como leída: Reserva aprobada',
        }),
      ).toBeNull(),
    );
    expect(
      screen.getByRole('button', {
        name: 'Notificaciones, 1 sin leer',
        hidden: true,
      }),
    ).toBeTruthy();
  });
  it('shows the empty state and renders messages as text without HTML', async () => {
    first = page([]);
    await open();
    expect(
      await screen.findByText('Todavía no tienes notificaciones.'),
    ).toBeTruthy();
    first = page([{ ...notice, message: '<img src=x onerror=alert(1)>' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(
      await screen.findByText('<img src=x onerror=alert(1)>'),
    ).toBeTruthy();
    expect(screen.getByRole('dialog').querySelector('img')).toBeNull();
  });
  it.each([400, 404, 503])(
    'keeps a retryable list error for HTTP %s',
    async (status) => {
      get.mockImplementation(async (path) => {
        if (path === '/notifications/unread-count')
          return { data: { unreadCount: 1 } };
        throw Object.assign(new Error('request failed'), {
          isAxiosError: true,
          response: { status },
        });
      });
      await open();
      expect(await screen.findByRole('alert')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
      expect(
        screen.queryByText('Todavía no tienes notificaciones.'),
      ).toBeNull();
    },
  );
  it('retains the unread item when a read fails and allows retry', async () => {
    patch.mockRejectedValueOnce(
      Object.assign(new Error('offline'), {
        isAxiosError: true,
        response: { status: 503 },
      }),
    );
    await open();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Marcar como leída: Reserva aprobada',
      }),
    );
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Marcar como leída: Reserva aprobada',
      }),
    ).toBeTruthy();
  });
  it('closes with Escape, restores focus and cleans the panel on logout', async () => {
    const dialog = await open();
    await screen.findByText('Reserva aprobada');
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true),
    );
    fireEvent.keyDown(document.activeElement ?? dialog, {
      key: 'Escape',
      code: 'Escape',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const trigger = screen.getByRole('button', {
      name: 'Notificaciones, 1 sin leer',
    });
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    fireEvent.click(trigger);
    await screen.findByRole('dialog');
    act(() => useAuthStore.getState().clearSession());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /Notificaciones/ })).toBeNull();
    expect(
      client.getQueryCache().findAll({ queryKey: ['notifications'] }),
    ).toHaveLength(0);
  });
  it('shows loading while the first page is pending', async () => {
    get.mockImplementation(async (path) =>
      path === '/notifications/unread-count'
        ? { data: { unreadCount: 1 } }
        : new Promise(() => {}),
    );
    await open();
    expect(screen.getByText('Cargando notificaciones...')).toBeTruthy();
  });
  it('does not restore private cache when an in-flight read completes after logout', async () => {
    let finish!: (value: unknown) => void;
    patch.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await open();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Marcar como leída: Reserva aprobada',
      }),
    );
    act(() => useAuthStore.getState().clearSession());
    await act(async () => {
      finish({
        data: {
          notification: { ...notice, readAt: '2026-12-06T16:00:00.000Z' },
        },
      });
    });
    expect(
      client.getQueryCache().findAll({ queryKey: ['notifications'] }),
    ).toHaveLength(0);
    expect(screen.queryByText('Reserva aprobada')).toBeNull();
  });
  it('aborts a pending list and discards its result on logout', async () => {
    let finish!: (value: unknown) => void;
    let signal: AbortSignal | undefined;
    get.mockImplementation(async (path, config) => {
      if (path === '/notifications/unread-count')
        return { data: { unreadCount: 1 } };
      signal = config?.signal as AbortSignal | undefined;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    await open();
    expect(screen.getByText('Cargando notificaciones...')).toBeTruthy();
    act(() => useAuthStore.getState().clearSession());
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      finish({ data: page() });
    });
    expect(
      client.getQueryCache().findAll({ queryKey: ['notifications'] }),
    ).toHaveLength(0);
  });
  it('closes the old panel and isolates the cache when the account changes', async () => {
    await open();
    await screen.findByText('Reserva aprobada');
    act(() =>
      useAuthStore
        .getState()
        .setUser({ ...profileUser, id: 2, email: 'other@example.com' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Reserva aprobada')).toBeNull();
    expect(
      client.getQueryCache().findAll({ queryKey: ['notifications', '1'] }),
    ).toHaveLength(0);
  });
  it('removes a resolved profile reminder after saving through the existing profile service', async () => {
    const { getQueryClient } = await import('@/lib/query-client');
    const { updateOwnProfile } =
      await import('@/modules/user/services/user.service');
    client.clear();
    client = getQueryClient();
    first = page([
      {
        ...notice,
        type: 'profile_incomplete',
        title: 'Completa tu perfil',
        reservationId: null,
        data: { missingProfileFields: ['address'] },
      },
    ]);
    await open();
    await screen.findByText('Completa tu perfil');
    patch.mockImplementationOnce(async () => {
      first = page([], 0);
      count = 0;
      return {
        data: {
          ...profileUser,
          address: 'Av. Lima 123',
          profileComplete: true,
          missingProfileFields: [],
        },
      };
    });
    await act(async () => {
      const updated = await updateOwnProfile({
        name: 'Client',
        email: profileUser.email,
        address: 'Av. Lima 123',
      });
      useAuthStore.getState().setUser({ ...profileUser, ...updated });
    });
    await waitFor(() =>
      expect(screen.queryByText('Completa tu perfil')).toBeNull(),
    );
    expect(screen.getByText('Todavía no tienes notificaciones.')).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Notificaciones, 0 sin leer',
        hidden: true,
      }),
    ).toBeTruthy();
    expect(useAuthStore.getState().user).toMatchObject({
      profileComplete: true,
      missingProfileFields: [],
    });
  });
});
