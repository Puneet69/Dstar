import type { Coupon, DatabaseSchema, OrderItem, ShippingAddressSnapshot } from './types.ts';

export interface CartInputItem {
  variantId: string;
  quantity: number;
}

export interface ComputedTotals {
  items: Array<{
    productId: string;
    variantId: string;
    productName: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPriceInr: number;
    gstRate: number;
    lineTotalInr: number;
  }>;
  subtotalInr: number;
  discountInr: number;
  couponCode: string | null;
  taxableValueInr: number;
  gstAmountInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  shippingInr: number;
  totalInr: number;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function validateCouponForSubtotal(
  coupon: Coupon | undefined,
  subtotalInr: number
): { valid: boolean; discountInr: number; reason?: string } {
  if (!coupon) {
    return { valid: false, discountInr: 0, reason: 'Coupon code not found.' };
  }
  if (!coupon.active) {
    return { valid: false, discountInr: 0, reason: 'This coupon is currently inactive.' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, discountInr: 0, reason: 'This coupon has expired.' };
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountInr: 0, reason: 'This coupon has reached its usage limit.' };
  }
  if (subtotalInr < coupon.minOrderInr) {
    return {
      valid: false,
      discountInr: 0,
      reason: `Minimum order value of INR ${coupon.minOrderInr.toLocaleString('en-IN')} required.`,
    };
  }

  let discount =
    coupon.type === 'percent' ? (subtotalInr * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscountInr !== null && coupon.maxDiscountInr > 0) {
    discount = Math.min(discount, coupon.maxDiscountInr);
  }
  discount = Math.min(round2(discount), subtotalInr);
  return { valid: true, discountInr: discount };
}

export function computeServerOrderTotals(
  db: DatabaseSchema,
  cartItems: CartInputItem[],
  couponCodeInput: string | null | undefined,
  shippingState: string
): ComputedTotals {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    throw new Error('Cart is empty.');
  }

  const computedItems: ComputedTotals['items'] = [];
  let subtotalInr = 0;

  for (const entry of cartItems) {
    const qty = Math.floor(Number(entry.quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
      throw new Error('Invalid item quantity.');
    }
    const variant = db.productVariants.find((v) => v.id === entry.variantId);
    if (!variant) {
      throw new Error('One or more selected variants no longer exist.');
    }
    const product = db.products.find((p) => p.id === variant.productId && p.status === 'published');
    if (!product) {
      throw new Error('One or more products are unavailable.');
    }
    if (variant.stock < qty) {
      throw new Error(`Insufficient stock for ${product.name} (${variant.color}, ${variant.size}).`);
    }

    const unitPriceInr =
      variant.discountPriceInr !== null && variant.discountPriceInr > 0
        ? variant.discountPriceInr
        : variant.priceInr;
    const lineTotalInr = round2(unitPriceInr * qty);
    subtotalInr = round2(subtotalInr + lineTotalInr);

    computedItems.push({
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      sku: variant.sku,
      variantLabel: `${variant.size} · ${variant.color}`,
      quantity: qty,
      unitPriceInr,
      gstRate: product.gstRate,
      lineTotalInr,
    });
  }

  let discountInr = 0;
  let appliedCode: string | null = null;
  if (couponCodeInput && couponCodeInput.trim()) {
    const cleanCode = couponCodeInput.trim().toUpperCase();
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === cleanCode);
    const check = validateCouponForSubtotal(coupon, subtotalInr);
    if (!check.valid) {
      throw new Error(check.reason || 'Invalid coupon.');
    }
    discountInr = check.discountInr;
    appliedCode = coupon!.code;
  }

  const discountedSubtotal = Math.max(0, round2(subtotalInr - discountInr));

  // Prices are inclusive of GST; extract exact GST breakdown proportionally per item
  let totalTaxable = 0;
  let totalGst = 0;
  const discountRatio = subtotalInr > 0 ? discountedSubtotal / subtotalInr : 1;

  for (const item of computedItems) {
    const adjustedLine = item.lineTotalInr * discountRatio;
    const base = adjustedLine / (1 + item.gstRate / 100);
    const tax = adjustedLine - base;
    totalTaxable += base;
    totalGst += tax;
  }

  const taxableValueInr = round2(totalTaxable);
  const gstAmountInr = round2(totalGst);

  const sellerState = (db.storeSettings.stateName || 'Karnataka').trim().toLowerCase();
  const buyerState = (shippingState || '').trim().toLowerCase();
  const isIntraState = buyerState === sellerState;

  const cgstInr = isIntraState ? round2(gstAmountInr / 2) : 0;
  const sgstInr = isIntraState ? round2(gstAmountInr - cgstInr) : 0;
  const igstInr = isIntraState ? 0 : gstAmountInr;

  const shippingInr =
    discountedSubtotal >= db.storeSettings.freeShippingThresholdInr
      ? 0
      : db.storeSettings.flatShippingInr;

  const totalInr = round2(discountedSubtotal + shippingInr);

  return {
    items: computedItems,
    subtotalInr,
    discountInr,
    couponCode: appliedCode,
    taxableValueInr,
    gstAmountInr,
    cgstInr,
    sgstInr,
    igstInr,
    shippingInr,
    totalInr,
  };
}

export function validateShippingAddress(addr: Partial<ShippingAddressSnapshot>): ShippingAddressSnapshot {
  const fullName = String(addr.fullName || '').trim();
  const phone = String(addr.phone || '').trim();
  const email = String(addr.email || '').trim().toLowerCase();
  const line1 = String(addr.line1 || '').trim();
  const line2 = String(addr.line2 || '').trim();
  const city = String(addr.city || '').trim();
  const state = String(addr.state || '').trim();
  const pincode = String(addr.pincode || '').trim();

  if (fullName.length < 2) throw new Error('Full name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Valid email address is required.');
  if (phone.replace(/[^\d]/g, '').length < 10) throw new Error('Valid 10-digit mobile number is required.');
  if (line1.length < 4) throw new Error('Street address is required.');
  if (city.length < 2) throw new Error('City is required.');
  if (state.length < 2) throw new Error('State is required.');
  if (!/^\d{6}$/.test(pincode)) throw new Error('Valid 6-digit Indian PIN code is required.');

  return { fullName, phone, email, line1, line2, city, state, pincode };
}

export function buildOrderItems(orderId: string, items: ComputedTotals['items'], idFactory: (p: string) => string): OrderItem[] {
  return items.map((item) => ({
    id: idFactory('oi'),
    orderId,
    productId: item.productId,
    variantId: item.variantId,
    productName: item.productName,
    sku: item.sku,
    variantLabel: item.variantLabel,
    quantity: item.quantity,
    unitPriceInr: item.unitPriceInr,
    gstRate: item.gstRate,
    lineTotalInr: item.lineTotalInr,
  }));
}
