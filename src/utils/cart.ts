import type { OrderItem, Product } from '../types/database';

export const LOOSE_WEIGHT_PRESETS = [
  { label: '100g', grams: 100 },
  { label: '250g', grams: 250 },
  { label: '500g', grams: 500 },
  { label: '1 Kg', grams: 1000 },
  { label: '2 Kg', grams: 2000 },
  { label: '5 Kg', grams: 5000 },
] as const;

export function makeCartKey(productId: string, weightGrams?: number | null): string {
  return weightGrams && weightGrams > 0 ? `${productId}::${weightGrams}` : productId;
}

export function parseCartKey(cartKey: string): {
  productId: string;
  weightGrams: number | null;
} {
  const [productId, gramsStr] = cartKey.split('::');
  const parsed = gramsStr ? Number(gramsStr) : NaN;
  return {
    productId,
    weightGrams: !Number.isNaN(parsed) && parsed > 0 ? parsed : null,
  };
}

export function formatGrams(grams: number): string {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return Number.isInteger(kg) ? `${kg} Kg` : `${kg.toFixed(2)} Kg`;
  }
  return `${grams} g`;
}

export function calculateLoosePrice(product: Product, grams: number): number {
  const baseRate = product.price_per_unit ?? product.price;
  const divisor = product.weight_rate_unit === '100g' ? 100 : 1000;
  return Math.max(1, Math.round((baseRate * grams) / divisor));
}

export function buildCartOrderItems(
  cart: Record<string, number>,
  products: Product[]
): { items: OrderItem[]; totalCount: number; totalAmount: number } {
  const items: OrderItem[] = [];
  let totalCount = 0;
  let totalAmount = 0;

  for (const [key, qty] of Object.entries(cart)) {
    if (qty <= 0) continue;
    const { productId, weightGrams } = parseCartKey(key);
    const product = products.find((p) => p.id === productId);
    if (!product) continue;

    let effectivePrice = product.price;
    let unitLabel = product.unit;

    if (product.is_loose && weightGrams) {
      effectivePrice = calculateLoosePrice(product, weightGrams);
      unitLabel = formatGrams(weightGrams);
    } else if (
      product.bulk_min_qty &&
      product.bulk_price &&
      qty >= product.bulk_min_qty
    ) {
      effectivePrice = product.bulk_price;
    }

    items.push({
      product_id: key,
      name: product.name,
      unit: unitLabel,
      price: effectivePrice,
      cost_price: product.cost_price,
      quantity: qty,
      image_url: product.image_url,
      barcode: product.barcode,
      weight_grams: weightGrams,
    });
    totalCount += qty;
    totalAmount += effectivePrice * qty;
  }

  return { items, totalCount, totalAmount };
}
