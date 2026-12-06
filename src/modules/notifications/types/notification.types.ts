import { z } from 'zod';
const date = z.iso.datetime({ offset: true });
export const notificationSchema = z.object({
  id: z.uuid(),
  type: z.enum([
    'welcome',
    'profile_incomplete',
    'reservation_created',
    'reservation_status_changed',
  ]),
  title: z.string(),
  message: z.string(),
  createdAt: date,
  readAt: date.nullable(),
  resolvedAt: date.nullable(),
  reservationId: z.number().int().positive().nullable(),
  data: z.record(z.string(), z.unknown()),
});
export const notificationsPageSchema = z
  .object({
    items: z.array(notificationSchema),
    unreadCount: z.number().int().nonnegative(),
    hasMore: z.boolean(),
    nextCursor: z.string().min(1).nullable(),
  })
  .refine(
    (page) => !page.hasMore || page.nextCursor !== null,
    'Falta el cursor de la siguiente pagina',
  );
export const unreadCountSchema = z.object({
  unreadCount: z.number().int().nonnegative(),
});
export type Notification = z.infer<typeof notificationSchema>;
export type NotificationsPage = z.infer<typeof notificationsPageSchema>;
