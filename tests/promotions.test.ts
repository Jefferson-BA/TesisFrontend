import { describe, expect, it } from 'vitest';
import {
  findPromoForProduct,
  getPromoLabel,
} from '@/modules/promotions/utils/promoUtils';
import type { Promotion } from '@/modules/promotions/interfaces/promotion.interface';
const general: Promotion = {
  id: 1,
  title: 'General',
  description: '',
  discountType: 'percentage',
  discountValue: 10,
  applyTo: 'all',
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  isActive: true,
};
const category: Promotion = {
  ...general,
  id: 2,
  applyTo: 'category',
  categoryId: 'category',
};
const product: Promotion = {
  ...general,
  id: 3,
  applyTo: 'product',
  productId: 'product',
};
describe('selección de promociones compatible con Nest', () => {
  it('prioriza producto sobre categoría y general sin modificar la lista del servidor', () => {
    const promos = [general, category, product];
    expect(findPromoForProduct(promos, 'product', 'category')).toBe(product);
    expect(promos).toEqual([general, category, product]);
  });
  it('prioriza categoría y desempata por el ID más antiguo', () => {
    expect(
      findPromoForProduct(
        [general, { ...category, id: 20 }, category],
        'other',
        'category',
      ),
    ).toBe(category);
  });
  it('ignora promociones inactivas o destinadas a otro producto', () => {
    expect(
      findPromoForProduct(
        [{ ...product, isActive: false }, category, general],
        'other',
      ),
    ).toBe(general);
  });
  it('no anuncia un 2x1 cuando el beneficio es un porcentaje por cantidad', () => {
    expect(
      getPromoLabel({
        ...general,
        discountType: 'buy_x_get_discount',
        minQuantity: 3,
        discountValue: 15,
      }),
    ).toBe('15% OFF desde 3 unidades');
  });
});
