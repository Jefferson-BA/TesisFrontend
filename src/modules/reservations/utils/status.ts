// Solo el flujo de pago puede marcar una reserva como pagada.
const transitions: Record<string, readonly string[]> = {
  pending_review: ['approved', 'cancelled'],
  approved: ['cancelled'],
  fully_paid: ['completed'],
  completed: [],
  cancelled: [],
};
export function canChangeReservationStatus(
  current: string,
  next: string,
): boolean {
  return current === next || (transitions[current]?.includes(next) ?? false);
}
