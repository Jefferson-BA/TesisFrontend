// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Reservation } from '@/modules/reservations/interfaces/reservation.interface';
import { ReservationDetailModal } from '@/modules/user/components/ReservationDetailModal';
import { getOrders } from '@/modules/orders/services/order.service';
import type { ReactNode } from 'react';

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
  motion: {
    div: ({
      children,
      className,
    }: {
      children?: ReactNode;
      className?: string;
    }) => <div className={className}>{children}</div>,
  },
}));

vi.mock('@/modules/orders/services/order.service', () => ({
  getOrders: vi.fn(),
}));
vi.mock('@/modules/catalog/services/product.service', () => ({
  getProducts: vi.fn().mockResolvedValue([]),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const reservation: Reservation = {
  id: 74,
  status: 'approved',
  eventDate: '2026-12-10',
  serviceStartTime: '15:00',
  guestsCount: 2,
  venueAddress: 'Av. Principal 123',
  city: 'Lima',
  items: [],
  createdAt: '2026-11-27',
  totalAmount: 20,
};
describe('Reservation detail isolation', () => {
  it('never shows products from a previously opened reservation', async () => {
    vi.mocked(getOrders)
      .mockResolvedValueOnce([
        {
          id: 81,
          reservationId: 74,
          status: 'pending',
          totalAmount: 20,
          items: [
            {
              productId: 'product-1',
              name: 'Producto exclusivo de reserva 74',
              quantity: 2,
              price: 10,
            },
          ],
        },
      ])
      .mockResolvedValueOnce([]);
    const close = vi.fn();
    const { rerender } = render(
      <ReservationDetailModal open onClose={close} reservation={reservation} />,
    );
    expect(
      await screen.findByText('Producto exclusivo de reserva 74'),
    ).toBeTruthy();
    rerender(
      <ReservationDetailModal
        open
        onClose={close}
        reservation={{ ...reservation, id: 75 }}
      />,
    );
    expect(screen.queryByText('Producto exclusivo de reserva 74')).toBeNull();
    await waitFor(() => expect(getOrders).toHaveBeenLastCalledWith(75));
    expect(
      await screen.findByText(
        'No se encontraron productos desglosados en el registro.',
      ),
    ).toBeTruthy();
  });
});
