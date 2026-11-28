import { z } from 'zod';
export const basketQuoteSchema = z.object({
  currency: z.literal('PEN'),
  items: z.array(
    z.object({
      productId: z.string().min(1),
      name: z.string(),
      quantity: z.number().int().positive(),
      unitPrice: z.number().nonnegative(),
      lineTotal: z.number().nonnegative(),
    }),
  ),
  subtotal: z.number().nonnegative(),
  tax: z.number().nonnegative(),
  delivery: z.number().nonnegative(),
  minimum: z.number().nonnegative(),
  total: z.number().nonnegative(),
  meetsMinimum: z.boolean(),
});
export type BasketQuote = z.infer<typeof basketQuoteSchema>;
