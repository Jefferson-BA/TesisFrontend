import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/axios';
import { getBasketQuote } from '@/modules/catalog/services/basket-quote.service';
afterEach(() => vi.restoreAllMocks());
describe('contrato de cotización', () => {
  it('envía solo productos y cantidades y conserva el desglose calculado por Nest', async () => {
    const data = {
      currency: 'PEN',
      items: [
        {
          productId: 'p1',
          name: 'Menú',
          quantity: 2,
          unitPrice: 50,
          lineTotal: 100,
        },
      ],
      subtotal: 100,
      tax: 18,
      delivery: 5,
      minimum: 10,
      total: 123,
      meetsMinimum: true,
    };
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data });
    expect(await getBasketQuote([{ productId: 'p1', quantity: 2 }])).toEqual(
      data,
    );
    expect(post).toHaveBeenCalledWith(
      '/products/quote',
      { items: [{ productId: 'p1', quantity: 2 }] },
      { signal: undefined },
    );
  });
  it('rechaza un desglose incompleto para no mostrar un total falso', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ data: { total: 123 } });
    await expect(
      getBasketQuote([{ productId: 'p1', quantity: 2 }]),
    ).rejects.toThrow();
  });
});
