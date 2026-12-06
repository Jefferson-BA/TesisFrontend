import type { Notification } from '../types/notification.types';

// Destinations come from known app routes, never from message content or arbitrary JSON.
export function notificationHref(notification: Notification): string {
  if (
    notification.reservationId !== null &&
    (notification.type === 'reservation_created' ||
      notification.type === 'reservation_status_changed')
  )
    return `/user/profile?reservationId=${notification.reservationId}#mis-reservas`;
  return '/user/profile';
}
