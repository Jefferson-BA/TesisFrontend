// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import CheckoutPage from '@/modules/user/checkout/components/CheckoutPage';
import { useCartStore } from '@/modules/cart/store/cartStore';
import { getActivePromotions } from '@/modules/promotions/services/promotion.service';
import { createOrder, getOrder } from '@/modules/orders/services/order.service';
import { getBasketQuote } from '@/modules/catalog/services/basket-quote.service';
import type { Promotion } from '@/modules/promotions/interfaces/promotion.interface';
vi.mock('@/modules/catalog/services/basket-quote.service', () => ({
  getBasketQuote: vi.fn(),
}));
vi.mock('framer-motion', () => ({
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
vi.mock('@/modules/user/hooks/useUser', () => ({
  useUser: () => ({ user: { id: 1, email: 'test@example.com', phone: '' } }),
}));
vi.mock('@/modules/promotions/services/promotion.service', () => ({
  getActivePromotions: vi.fn(),
}));
vi.mock('@/modules/orders/services/order.service', () => ({
  createOrder: vi.fn(),
  getOrder: vi.fn(),
}));
vi.mock('@/modules/payments/components/CulqiPayment', () => ({
  CulqiPayment: () => null,
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), loading: vi.fn() },
}));
afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
  useCartStore.setState({ cart: [] });
  vi.resetAllMocks();
});
it('espera las promociones antes de permitir crear una orden', async () => {
  vi.mocked(getBasketQuote).mockResolvedValue({
    currency: 'PEN',
    items: [],
    subtotal: 100,
    tax: 18,
    delivery: 5,
    minimum: 10,
    total: 123,
    meetsMinimum: true,
  });
  let resolvePromotions!: (value: Promotion[]) => void;
  vi.mocked(getActivePromotions).mockReturnValue(
    new Promise((resolve) => {
      resolvePromotions = resolve;
    }),
  );
  useCartStore.setState({
    cart: [{ id: 'product', name: 'Buffet', price: 100, quantity: 1 }],
  });
  render(<CheckoutPage />);
  const pay = screen.getByRole('button', {
    name: 'Confirmar total y continuar',
  }) as HTMLButtonElement;
  fireEvent.change(screen.getByLabelText('Dirección de entrega'), {
    target: { value: 'Dirección de prueba 123' },
  });
  fireEvent.change(screen.getByLabelText('Ciudad'), {
    target: { value: 'Lima' },
  });
  expect(pay.disabled).toBe(true);
  fireEvent.click(pay);
  expect(createOrder).not.toHaveBeenCalled();
  resolvePromotions([]);
  await waitFor(() => expect(pay.disabled).toBe(false));
  vi.mocked(createOrder).mockResolvedValue({
    id: 9,
    status: 'pending',
    totalAmount: 123,
    items: [],
  });
  fireEvent.click(pay);
  await waitFor(() => expect(createOrder).toHaveBeenCalledTimes(1));
});

it('recupera una orden pendiente sin crear otra ni depender del carrito actual', async () => {
  window.history.replaceState({}, '', '/checkout?orderId=9');
  vi.mocked(getActivePromotions).mockResolvedValue([]);
  vi.mocked(getBasketQuote).mockResolvedValue({
    currency: 'PEN',
    items: [],
    subtotal: 1,
    tax: 0,
    delivery: 0,
    minimum: 0,
    total: 1,
    meetsMinimum: true,
  });
  vi.mocked(getOrder).mockResolvedValue({
    id: 9,
    status: 'pending',
    totalAmount: 123,
    items: [
      { productId: 'product', name: 'Menú reservado', quantity: 2, price: 50 },
    ],
  });
  render(<CheckoutPage />);
  const resume = await screen.findByRole('button', {
    name: 'Continuar el pago de esta orden',
  });
  expect(getOrder).toHaveBeenCalledWith('9');
  expect(screen.getByText(/Menú reservado/)).toBeTruthy();
  fireEvent.click(resume);
  expect(createOrder).not.toHaveBeenCalled();
});
it('no permite reabrir una orden ya pagada', async () => {
  window.history.replaceState({}, '', '/checkout?orderId=9');
  vi.mocked(getActivePromotions).mockResolvedValue([]);
  vi.mocked(getOrder).mockResolvedValue({
    id: 9,
    status: 'paid',
    totalAmount: 123,
    items: [],
  });
  render(<CheckoutPage />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'Continuar el pago de esta orden' }),
  ).toBeNull();
  expect(createOrder).not.toHaveBeenCalled();
});
