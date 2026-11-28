import { useQuery } from '@tanstack/react-query';
import { getBasketQuote } from '../services/basket-quote.service';
export function useBasketQuote(
  cart: { id: string; quantity: number }[],
  enabled = true,
) {
  const items = cart
    .map(({ id, quantity }) => ({ productId: id, quantity }))
    .sort((a, b) => a.productId.localeCompare(b.productId));
  return useQuery({
    queryKey: ['basket-quote', items],
    queryFn: ({ signal }) => getBasketQuote(items, signal),
    enabled: enabled && items.length > 0,
    staleTime: 15_000,
  });
}
