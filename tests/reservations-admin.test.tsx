// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReservationsAdmin from '@/modules/admin/reservas/components/ReservationsAdmin';
import {
  getReservations,
  updateReservation,
} from '@/modules/reservations/services/reservation.service';
vi.mock('@/modules/reservations/services/reservation.service', () => ({
  getReservations: vi.fn(),
  updateReservation: vi.fn(),
  archiveReservation: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const reservation = {
  id: 1,
  status: 'approved',
  eventDate: '2026-12-20',
  serviceStartTime: '12:00',
  guestsCount: 10,
  venueAddress: 'Dirección de prueba',
  city: 'Lima',
  items: [],
  createdAt: '2026-11-27',
};
const response = {
  data: [reservation],
  meta: {
    totalItems: 1,
    itemCount: 1,
    itemsPerPage: 10,
    totalPages: 1,
    currentPage: 1,
  },
};
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
describe('reservas administrativas', () => {
  it('abre un resumen real y no muestra un guardado simulado', async () => {
    vi.mocked(getReservations).mockResolvedValue(response);
    render(<ReservationsAdmin />);
    fireEvent.click(await screen.findByTitle('Ver resumen de la reserva'));
    expect(screen.getByText('Detalles de la Reserva')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
    expect(screen.queryByText(/Conecta tu formulario/)).toBeNull();
  });
  it('impide marcar el pago manualmente y conserva el estado si falla el servidor', async () => {
    vi.mocked(getReservations).mockResolvedValue(response);
    vi.mocked(updateReservation).mockRejectedValue(new Error('Sin conexión'));
    render(<ReservationsAdmin />);
    const select = (await screen.findByRole('combobox', {
      name: 'Estado de reserva 1',
    })) as HTMLSelectElement;
    expect(
      select.querySelector<HTMLOptionElement>('option[value="fully_paid"]')
        ?.disabled,
    ).toBe(true);
    expect(
      select.querySelector<HTMLOptionElement>('option[value="completed"]')
        ?.disabled,
    ).toBe(true);
    fireEvent.change(select, { target: { value: 'cancelled' } });
    await waitFor(() =>
      expect(updateReservation).toHaveBeenCalledWith(1, {
        status: 'cancelled',
      }),
    );
    await waitFor(() => expect(select.disabled).toBe(false));
    expect(select.value).toBe('approved');
  });
  it('diferencia un error de carga de un listado vacío y permite reintentar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(getReservations)
      .mockRejectedValueOnce(new Error('Sin conexión'))
      .mockResolvedValue(response);
    render(<ReservationsAdmin />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(/No hay reservas registradas/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('combobox')).toBeTruthy();
    vi.restoreAllMocks();
  });
});
