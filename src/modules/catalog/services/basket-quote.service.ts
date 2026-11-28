import { api } from '@/api/axios';
import { basketQuoteSchema } from '../schemas/basket-quote.schema';
export async function getBasketQuote(
  items: { productId: string; quantity: number }[],
  signal?: AbortSignal,
) {
  const { data } = await api.post<unknown>(
    '/products/quote',
    { items },
    { signal },
  );
  return basketQuoteSchema.parse(data);
}
