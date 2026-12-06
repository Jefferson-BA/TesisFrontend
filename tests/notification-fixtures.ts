import type {
  Notification,
  NotificationsPage,
} from '@/modules/notifications/types/notification.types';
export const notice: Notification = {
  id: '11111111-1111-4111-8111-111111111111',
  type: 'reservation_status_changed',
  title: 'Reserva aprobada',
  message: 'Tu reserva fue aprobada. Ya puedes realizar el pago.',
  createdAt: '2026-12-06T15:00:00.123Z',
  readAt: null,
  resolvedAt: null,
  reservationId: 66,
  data: { previousStatus: 'pending_review', newStatus: 'approved' },
};
export function page(
  items: Notification[] = [notice],
  unreadCount = 1,
): NotificationsPage {
  return { items, unreadCount, hasMore: false, nextCursor: null };
}
export const profileUser = {
  id: 1,
  email: 'client@example.com',
  name: 'Client',
  role: 'user' as const,
  acceptedTerms: true,
  acceptedPrivacy: true,
  profileComplete: false,
  missingProfileFields: ['address'] as ['address'],
};
