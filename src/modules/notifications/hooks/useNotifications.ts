import { useEffect } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useAuthStore } from '@/modules/auth/store/authStore';
import { notificationsService } from '../services/notifications.service';
import { notificationKeys } from '../queries/notification-keys';
import type { NotificationsPage } from '../types/notification.types';

export const NOTIFICATIONS_INTERVAL = 60_000;
export function useNotifications(userId: string | number, open: boolean) {
  const client = useQueryClient();
  const currentId = useAuthStore((state) => state.user?.id);
  const active =
    currentId !== undefined && String(currentId) === String(userId);
  const count = useQuery({
    queryKey: notificationKeys.count(userId),
    queryFn: ({ signal }) => notificationsService.count(signal),
    enabled: active,
    retry: false,
    refetchInterval: active ? NOTIFICATIONS_INTERVAL : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  const list = useInfiniteQuery({
    queryKey: notificationKeys.list(userId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      notificationsService.list(pageParam, signal),
    getNextPageParam: (page) =>
      page.hasMore ? (page.nextCursor ?? undefined) : undefined,
    enabled: active && open,
    retry: false,
    staleTime: 0,
    refetchInterval: active && open ? NOTIFICATIONS_INTERVAL : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  const { refetch: refreshCount } = count;
  const { refetch: refreshList } = list;
  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      void refreshCount({ cancelRefetch: false });
      if (open) void refreshList({ cancelRefetch: false });
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [active, open, refreshCount, refreshList]);
  useEffect(() => {
    if (active && open) void refreshCount({ cancelRefetch: false });
  }, [active, open, refreshCount]);
  useEffect(
    () => () => {
      client.removeQueries({ queryKey: notificationKeys.user(userId) });
    },
    [client, userId],
  );

  const isCurrent = () =>
    String(useAuthStore.getState().user?.id) === String(userId);
  const refresh = async () => {
    if (!isCurrent()) return;
    await client.invalidateQueries({ queryKey: notificationKeys.list(userId) });
    if (isCurrent())
      await client.invalidateQueries({
        queryKey: notificationKeys.count(userId),
      });
  };
  const read = useMutation({
    mutationFn: notificationsService.read,
    onSuccess: async ({ notification }) => {
      if (!isCurrent()) return;
      client.setQueryData<InfiniteData<NotificationsPage>>(
        notificationKeys.list(userId),
        (previous) =>
          previous && {
            ...previous,
            pages: previous.pages.map((page) => ({
              ...page,
              items: page.items.map((item) =>
                item.id === notification.id ? notification : item,
              ),
            })),
          },
      );
      await refresh();
    },
    retry: false,
  });
  const readAll = useMutation({
    mutationFn: notificationsService.readAll,
    onSuccess: refresh,
    retry: false,
  });
  const unique = new Map<string, NotificationsPage['items'][number]>();
  for (const page of list.data?.pages ?? [])
    for (const item of page.items)
      if (!item.resolvedAt && !unique.has(item.id)) unique.set(item.id, item);
  return {
    count,
    list,
    read,
    readAll,
    items: [...unique.values()],
    unreadCount: count.data?.unreadCount ?? list.data?.pages[0]?.unreadCount,
    refresh,
  };
}
