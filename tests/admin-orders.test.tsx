// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminOrdersTable from '@/modules/admin/pedidos/components/AdminOrdersTable';
import { filterAdminOrders } from '@/modules/admin/pedidos/order-display';
import type { Order } from '@/modules/orders/interfaces/order.interface';

const { getAdminOrders, updateOrderStatus } = vi.hoisted(() => ({
  getAdminOrders: vi.fn(),
  updateOrderStatus: vi.fn(),
}));
vi.mock('@/modules/orders/services/order.service', () => ({
  getAdminOrders,
  updateOrderStatus,
}));
const orders: Order[] = [
  {
    id: 89,
    status: 'paid',
    totalAmount: 123,
    fullName: 'Cliente del pedido 89',
    email: 'client89@example.com',
    phone: '999888777',
    address: 'Direccion larga completa del evento 89',
    city: 'Lima',
    reservationId: 66,
    eventDate: '2026-12-20',
    serviceStartTime: '15:30',
    guestsCount: 20,
    notes: 'Notas completas del pedido 89 para el equipo de cocina.',
    paymentMethod: 'card',
    items: Array.from({ length: 35 }, (_, index) => ({
      id: index + 1,
      productId: `p-${index}`,
      name: `Producto de impresion ${index + 1}`,
      quantity: 2,
      price: 1,
    })),
  },
  {
    id: 90,
    status: 'pending',
    totalAmount: 50,
    fullName: 'Otro cliente',
    reservationId: 77,
    guestsCount: 5,
    items: [
      { productId: 'other', name: 'Producto ajeno', quantity: 1, price: 50 },
    ],
  },
];
beforeEach(() => {
  window.history.replaceState({}, '', '/admin/pedidos');
  getAdminOrders.mockResolvedValue(orders);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('seleccion e impresion administrativa de pedidos', () => {
  it('uses a single selector for orders and reservations', async () => {
    render(<AdminOrdersTable />);
    await screen.findByRole('table');
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Seleccionar pedido o reserva'), {
      target: { value: 'order:89' },
    });
    const table = screen.getByRole('table');
    expect(within(table).getByText('Pedido #89')).toBeTruthy();
    expect(within(table).queryByText('Pedido #90')).toBeNull();
    expect(window.location.search).toBe('?orderId=89');
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'reservation:77' },
    });
    expect(
      within(screen.getByRole('table')).getByText('Pedido #90'),
    ).toBeTruthy();
    expect(window.location.search).toBe('?reservationId=77');
  });
  it('prints all selected-order rows and full contact data in a portal outside scrolling layout', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    render(<AdminOrdersTable />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ver e imprimir pedido #89' }),
    );
    const dialog = screen.getByRole('dialog');
    const documentRoot = dialog.closest('[data-order-print-root]');
    expect(documentRoot?.parentElement).toBe(document.body);
    for (const text of [
      'client89@example.com',
      '999888777',
      'Direccion larga completa del evento 89',
      '15:30',
      'Producto de impresion 35',
      'Notas completas del pedido 89 para el equipo de cocina.',
    ]) {
      expect(within(dialog).getByText(text, { exact: false })).toBeTruthy();
    }
    expect(within(dialog).queryByText('Producto ajeno')).toBeNull();
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(35);
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Imprimir documento' }),
    );
    expect(print).toHaveBeenCalledOnce();
  });
  it('supports a reservation deep link without loading a separate active-reservations filter', async () => {
    window.history.replaceState({}, '', '/admin/pedidos?reservationId=66');
    render(<AdminOrdersTable />);
    await screen.findByRole('table');
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe(
      'reservation:66',
    );
    expect(
      within(screen.getByRole('table')).queryByText('Pedido #90'),
    ).toBeNull();
  });
  it('never substitutes a different reservation when a selected ID has no orders', () => {
    expect(filterAdminOrders(orders, 'reservation:1000')).toEqual([]);
  });
});
