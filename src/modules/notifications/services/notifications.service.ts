import { api } from '@/api/axios';
import { z } from 'zod';
import {
  notificationSchema,
  notificationsPageSchema,
  unreadCountSchema,
} from '../types/notification.types';

export const notificationsService = {
  list: async (cursor?: string, signal?: AbortSignal) =>
    notificationsPageSchema.parse(
      (
        await api.get('/notifications', {
          params: { limit: 20, ...(cursor ? { cursor } : {}) },
          signal,
        })
      ).data,
    ),
  count: async (signal?: AbortSignal) =>
    unreadCountSchema.parse(
      (await api.get('/notifications/unread-count', { signal })).data,
    ),
  read: async (id: string) =>
    z
      .object({ notification: notificationSchema })
      .parse((await api.patch(`/notifications/${id}/read`, {})).data),
  readAll: async () =>
    z
      .object({ updatedCount: z.number().int().nonnegative() })
      .parse((await api.patch('/notifications/read-all', {})).data),
};
