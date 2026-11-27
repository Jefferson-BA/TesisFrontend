// src/modules/admin/promociones/utils/promoUtils.ts

import type { Promotion } from '../interfaces/promotion.interface';

/**
 * Calcula el precio con descuento según la lógica del plan.
 * @param price  Precio original del producto
 * @param promo  Promoción a aplicar
 * @param qty    Cantidad (solo relevante para buy_x_get_discount)
 */
export function calcDiscountedPrice(
  price: number,
  promo: Promotion,
  qty: number = 1,
): number {
  const type = (promo.discountType || '').toLowerCase();
  switch (type) {
    case 'percentage':
      return (
        Math.round(
          price *
            (1 - Math.min(100, Math.max(0, promo.discountValue)) / 100) *
            100,
        ) / 100
      );

    case 'fixed_amount':
      return Math.round(Math.max(0, price - promo.discountValue) * 100) / 100;

    case 'buy_x_get_discount':
      if (qty >= (promo.minQuantity ?? 2)) {
        return (
          Math.round(
            price *
              (1 - Math.min(100, Math.max(0, promo.discountValue)) / 100) *
              100,
          ) / 100
        );
      }
      return price;

    default:
      return price;
  }
}

/**
 * Retorna la etiqueta legible del descuento para badges/ribbons.
 * Ej. "20% OFF", "S/ 15 OFF", "2x1 · 30% OFF"
 */
export function getPromoLabel(promo: Promotion): string {
  const type = (promo.discountType || '').toLowerCase();
  switch (type) {
    case 'percentage':
      return `${promo.discountValue}% OFF`;
    case 'fixed_amount':
      return `S/ ${promo.discountValue} OFF`;
    case 'buy_x_get_discount':
      return `${promo.discountValue}% OFF desde ${promo.minQuantity ?? 2} unidades`;
    default:
      return 'OFERTA';
  }
}

/**
 * Determina si una promo aplica a un producto dado.
 * Compara por producto, categoría, o si aplica a "all".
 */
export function promoAppliesToProduct(
  promo: Promotion,
  productId: string,
  categoryId?: string,
): boolean {
  if (promo.isActive === false) return false;
  const apply = (promo.applyTo || '').toLowerCase();
  if (apply === 'all') return true;

  const promoProdId = promo.product?.id ?? promo.productId;
  if (
    apply === 'product' &&
    promoProdId !== undefined &&
    promoProdId !== null
  ) {
    return String(promoProdId) === String(productId);
  }

  const promoCatId = promo.category?.id ?? promo.categoryId;
  if (
    apply === 'category' &&
    categoryId &&
    promoCatId !== undefined &&
    promoCatId !== null
  ) {
    return String(promoCatId) === String(categoryId);
  }

  return false;
}

/**
 * Selecciona como Nest: producto, categoría, general; desempata por ID.
 */
export function findPromoForProduct(
  promos: Promotion[],
  productId: string,
  categoryId?: string,
): Promotion | undefined {
  const priority: Record<string, number> = { product: 0, category: 1, all: 2 };
  return promos
    .filter((promo) => promoAppliesToProduct(promo, productId, categoryId))
    .sort(
      (a, b) =>
        (priority[a.applyTo] ?? 3) - (priority[b.applyTo] ?? 3) || a.id - b.id,
    )[0];
}

/**
 * Formato de fechas vigentes para UI de usuario.
 * Ej. "Del 1 al 31 de octubre"
 */
export function formatPromoDates(startDate: string, endDate: string): string {
  const locale = 'es-PE';
  const start = new Date(startDate + 'T00:00:00');
  const end = new Date(endDate + 'T00:00:00');

  const startMonth = start.toLocaleDateString(locale, { month: 'long' });
  const endMonth = end.toLocaleDateString(locale, { month: 'long' });

  if (startMonth === endMonth) {
    return `Del ${start.getDate()} al ${end.getDate()} de ${startMonth}`;
  }

  return `${start.getDate()} ${startMonth} – ${end.getDate()} ${endMonth}`;
}
