import type {
  Order,
  OrderStatus,
} from '@/modules/orders/interfaces/order.interface';

export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: 'Pendiente de pago',
  paid: 'Pagado',
  failed: 'Pago fallido',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};
export const orderTransitions: Record<OrderStatus, OrderStatus[]> = {
  pending: ['cancelled'],
  failed: ['cancelled'],
  paid: ['shipped'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};
export const money = (value: number) => `S/ ${Number(value || 0).toFixed(2)}`;
const firstText = (...values: (string | undefined)[]) =>
  values
    .find(
      (value) =>
        value?.trim() && !['No disponible', 'Sin notas'].includes(value.trim()),
    )
    ?.trim() || '';
export function displayDate(value?: string) {
  if (!value) return 'Sin fecha registrada';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}
export function orderDetails(order: Order) {
  const reservation = order.reservation;
  return {
    reservationId: order.reservationId || reservation?.id,
    name:
      firstText(
        order.fullName,
        order.customerName,
        reservation?.user?.name,
        reservation?.customerName,
      ) || 'Sin nombre registrado',
    email: firstText(
      order.email,
      order.customerEmail,
      reservation?.user?.email,
    ),
    phone: firstText(
      order.phone,
      order.customerPhone,
      reservation?.phone,
      reservation?.user?.phone,
    ),
    address: firstText(
      order.shippingAddress,
      order.address,
      reservation?.venueAddress,
    ),
    city: firstText(order.city, reservation?.city),
    eventDate: firstText(order.eventDate, reservation?.eventDate),
    time: firstText(order.serviceStartTime, reservation?.serviceStartTime),
    guests: order.guestsCount ?? reservation?.guestsCount,
    notes: firstText(
      order.notes,
      reservation?.additionalNotes,
      reservation?.notes,
    ),
    total: Number(order.totalAmount ?? order.total ?? 0),
  };
}
export function filterAdminOrders(orders: Order[], selection: string) {
  if (!selection) return orders;
  const [kind, id] = selection.split(':');
  if (kind === 'order')
    return orders.filter((order) => String(order.id) === id);
  if (kind === 'reservation')
    return orders.filter(
      (order) => String(orderDetails(order).reservationId) === id,
    );
  return [];
}
