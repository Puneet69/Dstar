import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { getDb } from '../db.ts';
import { computeServerOrderTotals, validateCouponForSubtotal } from '../checkoutEngine.ts';
import { verifyRazorpaySignature } from '../security.ts';

test('Cart & coupon server-side calculation enforces minimum spend and max discount', () => {
  const db = getDb();
  const coupon = db.coupons.find((c) => c.code === 'DSTAR10');
  assert.ok(coupon, 'Seeded DSTAR10 coupon should exist');

  const belowMin = validateCouponForSubtotal(coupon, 1000);
  assert.equal(belowMin.valid, false);

  const validCheck = validateCouponForSubtotal(coupon, 10000);
  assert.equal(validCheck.valid, true);
  assert.equal(validCheck.discountInr, 1000);

  const cappedCheck = validateCouponForSubtotal(coupon, 30000);
  assert.equal(cappedCheck.valid, true);
  assert.equal(cappedCheck.discountInr, 2000);
});

test('Order total calculation splits CGST/SGST for intra-state (Karnataka) and IGST for inter-state', () => {
  const db = getDb();
  const intra = computeServerOrderTotals(
    db,
    [{ variantId: 'var_01a', quantity: 1 }],
    null,
    'Karnataka'
  );
  assert.equal(intra.totalInr, 12490);
  assert.ok(intra.cgstInr > 0 && intra.sgstInr > 0);
  assert.equal(intra.igstInr, 0);

  const inter = computeServerOrderTotals(
    db,
    [{ variantId: 'var_01a', quantity: 1 }],
    'DSTAR10',
    'Maharashtra'
  );
  assert.equal(inter.discountInr, 1249);
  assert.equal(inter.totalInr, 11241);
  assert.equal(inter.cgstInr, 0);
  assert.equal(inter.sgstInr, 0);
  assert.ok(inter.igstInr > 0);
});

test('Razorpay HMAC-SHA256 payment signature verification rejects tampered signatures', () => {
  const secret = 'rzp_test_secret_key';
  const orderId = 'order_test_123';
  const paymentId = 'pay_test_456';
  const validSig = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(verifyRazorpaySignature(orderId, paymentId, validSig, secret), true);
  assert.equal(verifyRazorpaySignature(orderId, paymentId, validSig.replace(/^./, 'x'), secret), false);
});
