import { describe, expect, it } from 'vitest';
import { canChangeReservationStatus } from '@/modules/reservations/utils/status';
describe('transiciones de reservas', () => {
  it.each([
    ['pending_review', 'approved'],
    ['pending_review', 'cancelled'],
    ['approved', 'cancelled'],
    ['fully_paid', 'completed'],
  ])('permite %s a %s', (from, to) =>
    expect(canChangeReservationStatus(from, to)).toBe(true),
  );
  it.each([
    ['pending_review', 'fully_paid'],
    ['approved', 'fully_paid'],
    ['pending_review', 'completed'],
    ['approved', 'pending_review'],
    ['cancelled', 'approved'],
    ['completed', 'cancelled'],
    ['fully_paid', 'cancelled'],
  ])('impide %s a %s', (from, to) =>
    expect(canChangeReservationStatus(from, to)).toBe(false),
  );
});
