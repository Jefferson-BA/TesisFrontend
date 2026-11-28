// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import UserPurchases from '@/modules/user/components/UserPurchases';
import { getOrders } from '@/modules/orders/services/order.service';
vi.mock('@/modules/user/hooks/useUser', () => ({
  useUser: () => ({ user: { id: 1 } }),
}));
vi.mock('@/modules/orders/services/order.service', () => ({
  getOrders: vi.fn(),
}));
vi.mock('@/components/shared/QueryProvider', () => ({
  QueryProvider: ({ children }: { children: import('react').ReactNode }) =>
    children,
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
it('separa las compras directas de las reservas y ofrece recuperar las pendientes', async () => {
  vi.mocked(getOrders).mockResolvedValue([
    { id: 1, status: 'pending', totalAmount: 123, items: [] },
    { id: 2, reservationId: 74, status: 'paid', totalAmount: 200, items: [] },
  ]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <UserPurchases />
    </QueryClientProvider>,
  );
  const resume = await screen.findByRole('link', {
    name: 'Consultar o continuar pago',
  });
  expect(resume.getAttribute('href')).toBe('/checkout?orderId=1');
  expect(screen.queryByText('Orden #2')).toBeNull();
  client.clear();
});
