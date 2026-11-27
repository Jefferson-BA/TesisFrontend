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
import { createOrder } from '@/modules/orders/services/order.service';
import type { Promotion } from '@/modules/promotions/interfaces/promotion.interface';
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
}));
vi.mock('@/modules/payments/components/CulqiPayment', () => ({
  CulqiPayment: () => null,
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), loading: vi.fn() },
}));
afterEach(() => {
  cleanup();
  useCartStore.setState({ cart: [] });
  vi.resetAllMocks();
});
it('espera las promociones antes de permitir crear una orden', async () => {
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
