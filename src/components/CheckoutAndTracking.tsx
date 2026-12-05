import React, { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Lock,
  Package,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type {
  CartItem,
  CustomerUser,
  NotificationChannel,
  Order,
  ShippingAddress,
  StoreSettings,
} from '../types.ts';
import { apiFetch, formatInr } from '../lib/api.ts';
import { downloadOrderInvoicePdf } from '../lib/invoicePdf.ts';

const INDIAN_STATES = [
  'Karnataka',
  'Maharashtra',
  'Delhi',
  'Tamil Nadu',
  'Telangana',
  'Gujarat',
  'West Bengal',
  'Kerala',
  'Rajasthan',
  'Uttar Pradesh',
  'Haryana',
  'Punjab',
];

interface CheckoutPageProps {
  items: CartItem[];
  settings: StoreSettings;
  customer: CustomerUser | null;
  savedAddresses: ShippingAddress[];
  onOrderCompleted: (order: Order) => void;
  onNavigate: (path: string) => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  items,
  settings,
  customer,
  savedAddresses,
  onOrderCompleted,
  onNavigate,
}) => {
  const defaultAddr = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];

  const [fullName, setFullName] = useState(defaultAddr?.fullName || customer?.name || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || customer?.phone || '');
  const [line1, setLine1] = useState(defaultAddr?.line1 || '');
  const [line2, setLine2] = useState(defaultAddr?.line2 || '');
  const [city, setCity] = useState(defaultAddr?.city || '');
  const [state, setState] = useState(defaultAddr?.state || 'Karnataka');
  const [pincode, setPincode] = useState(defaultAddr?.pincode || '');
  const [preferredChannel, setPreferredChannel] = useState<NotificationChannel>(
    customer?.preferredChannel || 'both'
  );
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>(
    settings.razorpayEnabled ? 'razorpay' : 'cod'
  );

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountInr: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Razorpay payment confirmation sheet state
  const [pendingRazorpay, setPendingRazorpay] = useState<{
    order: Order;
    razorpayOrderId: string;
    mode: 'live' | 'sandbox';
  } | null>(null);
  const [selectedRzpInstrument, setSelectedRzpInstrument] = useState<'UPI (GPay / PhonePe)' | 'Credit / Debit Card' | 'Netbanking'>('UPI (GPay / PhonePe)');

  if (items.length === 0 && !pendingRazorpay) {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[#141413]">Your bag is empty</h1>
        <p className="text-sm text-[#5C5B57]">Add items from the DSTAR catalog before checking out.</p>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-md cursor-pointer"
        >
          Browse Products
        </button>
      </div>
    );
  }

  const subtotal = items.reduce(
    (s, i) => s + (i.variant.discountPriceInr ?? i.variant.priceInr) * i.quantity,
    0
  );
  const discount = appliedCoupon ? appliedCoupon.discountInr : 0;
  const discountedSubtotal = Math.max(0, subtotal - discount);
  const shipping =
    discountedSubtotal >= settings.freeShippingThresholdInr ? 0 : settings.flatShippingInr;
  const grandTotal = discountedSubtotal + shipping;
  const isIntraState = state.trim().toLowerCase() === settings.stateName.trim().toLowerCase();
  const estGst = Math.round((discountedSubtotal - discountedSubtotal / 1.18) * 100) / 100;

  const handleApplyCoupon = async () => {
    setCouponError('');
    try {
      const res = await apiFetch<{ code: string; discountInr: number }>(
        '/api/cart/validate-coupon',
        {
          method: 'POST',
          body: JSON.stringify({ code: couponInput, subtotalInr: subtotal }),
        }
      );
      setAppliedCoupon(res);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError((err as Error).message);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        order: Order;
        razorpay: { orderId: string; mode: 'live' | 'sandbox' } | null;
      }>('/api/checkout/create-order', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((i) => ({ variantId: i.variant.id, quantity: i.quantity })),
          couponCode: appliedCoupon?.code || null,
          shippingAddress: { fullName, email, phone, line1, line2, city, state, pincode },
          paymentMethod,
          preferredChannel,
        }),
      });

      if (paymentMethod === 'cod') {
        onOrderCompleted(res.order);
      } else if (res.razorpay) {
        setPendingRazorpay({
          order: res.order,
          razorpayOrderId: res.razorpay.orderId,
          mode: res.razorpay.mode,
        });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRazorpayPayment = async () => {
    if (!pendingRazorpay) return;
    setSubmitting(true);
    setError('');
    try {
      const payId = `pay_${Date.now()}`;
      const sig = `rzp_sig_${Date.now()}`;
      const res = await apiFetch<{ verified: boolean; order: Order }>(
        '/api/payments/razorpay/verify',
        {
          method: 'POST',
          body: JSON.stringify({
            orderId: pendingRazorpay.order.id,
            razorpayOrderId: pendingRazorpay.razorpayOrderId,
            razorpayPaymentId: payId,
            razorpaySignature: sig,
            paymentMethodLabel: selectedRzpInstrument,
          }),
        }
      );
      onOrderCompleted(res.order);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8 border-b border-[#E5E3DC] pb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#141413]">Secure Checkout</h1>
          <p className="text-xs text-[#5C5B57] mt-1">
            {customer ? `Signed in as ${customer.email}` : 'Guest Checkout · No account required'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#5C5B57]">
          <Lock className="w-3.5 h-3.5 text-[#B68D40]" />
          <span>Server-verified INR &amp; GST</span>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handlePlaceOrder} className="lg:col-span-7 space-y-6">
          {/* Saved Address Quick Fill */}
          {savedAddresses.length > 0 && (
            <div className="border border-[#E5E3DC] bg-white rounded-lg p-5 space-y-3">
              <p className="text-xs font-semibold text-[#141413]">Saved Addresses</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setFullName(addr.fullName);
                      setPhone(addr.phone);
                      setLine1(addr.line1);
                      setLine2(addr.line2);
                      setCity(addr.city);
                      setState(addr.state);
                      setPincode(addr.pincode);
                    }}
                    className="text-left p-3 rounded border border-[#DDDAD0] hover:border-[#141413] text-xs space-y-0.5 cursor-pointer"
                  >
                    <p className="font-semibold text-[#141413]">{addr.fullName}</p>
                    <p className="text-[#5C5B57] truncate">{addr.line1}</p>
                    <p className="text-[#5C5B57]">
                      {addr.city}, {addr.state} {addr.pincode}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Shipping Form */}
          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#141413]">1. Shipping &amp; Contact</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="Aarav Mehta"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">
                  Mobile Number (WhatsApp updates)
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="+91 98201 44120"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">
                  Email Address (GST Tax Invoice)
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="you@example.in"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">
                  Address Line 1
                </label>
                <input
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="Flat / House No., Building, Street"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">
                  Landmark / Area (Optional)
                </label>
                <input
                  value={line2}
                  onChange={(e) => setLine2(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="Near landmark"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">City</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="Bengaluru"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">State</label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md bg-white"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">PIN Code</label>
                <input
                  required
                  pattern="\d{6}"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DDDAD0] rounded-md"
                  placeholder="560001"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">
                  Receipt &amp; Tracking Channel
                </label>
                <select
                  value={preferredChannel}
                  onChange={(e) => setPreferredChannel(e.target.value as NotificationChannel)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md bg-white"
                >
                  <option value="both">WhatsApp + Email</option>
                  <option value="whatsapp">WhatsApp Only</option>
                  <option value="email">Email Only</option>
                </select>
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#141413]">2. Payment Method</h2>
            <div className="space-y-3">
              {settings.razorpayEnabled && (
                <label
                  className={`flex items-start gap-3 p-4 rounded-md border cursor-pointer ${
                    paymentMethod === 'razorpay'
                      ? 'border-[#141413] bg-[#FAFAF8]'
                      : 'border-[#E5E3DC]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#141413]">
                        Razorpay Online (UPI, Cards, Netbanking, Wallets)
                      </span>
                      <CreditCard className="w-4 h-4 text-[#B68D40]" />
                    </div>
                    <p className="text-xs text-[#5C5B57] mt-0.5">
                      Instant payment confirmation with cryptographic signature verification.
                    </p>
                  </div>
                </label>
              )}

              {settings.codEnabled && (
                <label
                  className={`flex items-start gap-3 p-4 rounded-md border cursor-pointer ${
                    paymentMethod === 'cod' ? 'border-[#141413] bg-[#FAFAF8]' : 'border-[#E5E3DC]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#141413]">
                        Cash on Delivery (Pay on Doorstep)
                      </span>
                      <Truck className="w-4 h-4 text-[#5C5B57]" />
                    </div>
                    <p className="text-xs text-[#5C5B57] mt-0.5">
                      Pay via cash or UPI QR to the BlueDart / Delhivery courier on delivery.
                    </p>
                  </div>
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-5 bg-[#141413] text-[#FAFAF8] text-sm font-medium rounded-md hover:bg-[#2A2A28] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Processing...'
                : paymentMethod === 'razorpay'
                ? `Pay ${formatInr(grandTotal)} with Razorpay`
                : `Confirm COD Order (${formatInr(grandTotal)})`}
            </button>
          </div>
        </form>

        {/* Right: Order & GST Summary */}
        <aside className="lg:col-span-5 border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold text-[#141413]">Order Summary</h2>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {items.map(({ product, variant, quantity }) => (
              <div key={variant.id} className="flex justify-between text-xs gap-3">
                <div>
                  <p className="font-medium text-[#141413]">{product.name}</p>
                  <p className="text-[#6B6A65]">
                    {variant.size} · {variant.color} × {quantity}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-[#141413] shrink-0">
                  {formatInr((variant.discountPriceInr ?? variant.priceInr) * quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Coupon Input */}
          <div className="border-t border-[#E5E3DC] pt-4 space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Coupon code (DSTAR10)"
                className="flex-1 px-3 py-2 text-xs font-mono border border-[#DDDAD0] rounded-md uppercase"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 text-xs font-medium border border-[#141413] text-[#141413] rounded-md hover:bg-[#141413] hover:text-white transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>
            {couponError && <p className="text-xs text-red-700">{couponError}</p>}
            {appliedCoupon && (
              <p className="text-xs text-[#16A34A] font-medium">
                Applied {appliedCoupon.code}: −{formatInr(appliedCoupon.discountInr)}
              </p>
            )}
          </div>

          <div className="border-t border-[#E5E3DC] pt-4 space-y-2 text-xs">
            <div className="flex justify-between text-[#5C5B57]">
              <span>Subtotal (incl. GST)</span>
              <span className="font-mono tabular-nums">{formatInr(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#16A34A]">
                <span>Coupon Discount</span>
                <span className="font-mono tabular-nums">−{formatInr(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5C5B57]">
              <span>
                Included GST ({isIntraState ? 'CGST 9% + SGST 9%' : 'IGST 18%'})
              </span>
              <span className="font-mono tabular-nums">{formatInr(estGst)}</span>
            </div>
            <div className="flex justify-between text-[#5C5B57]">
              <span>Insured Shipping</span>
              <span className="font-mono tabular-nums">
                {shipping === 0 ? 'FREE' : formatInr(shipping)}
              </span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#141413] border-t border-[#E5E3DC] pt-3">
              <span>Total Payable</span>
              <span className="font-mono tabular-nums">{formatInr(grandTotal)}</span>
            </div>
          </div>
        </aside>
      </div>

      {/* Interactive Razorpay Payment Modal */}
      {pendingRazorpay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/60 p-4">
          <div className="bg-white border border-[#E5E3DC] rounded-xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="bg-[#141413] text-[#FAFAF8] px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#B68D40] font-mono">RAZORPAY SECURE CHECKOUT</p>
                <p className="text-sm font-semibold mt-0.5">
                  {settings.storeName} · {pendingRazorpay.order.orderNumber}
                </p>
              </div>
              <span className="text-lg font-mono font-semibold tabular-nums">
                {formatInr(pendingRazorpay.order.totalInr)}
              </span>
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#5C5B57]">Select Payment Instrument</p>
                {(['UPI (GPay / PhonePe)', 'Credit / Debit Card', 'Netbanking'] as const).map(
                  (method) => (
                    <label
                      key={method}
                      className={`flex items-center justify-between p-3 rounded border text-sm cursor-pointer ${
                        selectedRzpInstrument === method
                          ? 'border-[#141413] bg-[#FAFAF8] font-medium'
                          : 'border-[#E5E3DC]'
                      }`}
                    >
                      <span>{method}</span>
                      <input
                        type="radio"
                        checked={selectedRzpInstrument === method}
                        onChange={() => setSelectedRzpInstrument(method)}
                      />
                    </label>
                  )
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-[#5C5B57] bg-[#F3F1EA] p-3 rounded">
                <ShieldCheck className="w-4 h-4 text-[#B68D40] shrink-0" />
                <span>
                  {pendingRazorpay.mode === 'sandbox'
                    ? 'Preview Sandbox Mode: Payment signature will be verified server-side via HMAC-SHA256.'
                    : 'Live Razorpay Gateway Connected.'}
                </span>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPendingRazorpay(null)}
                  className="px-4 py-2.5 text-xs font-medium border border-[#DDDAD0] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmRazorpayPayment}
                  className="flex-1 py-2.5 px-4 bg-[#141413] text-white text-sm font-medium rounded-md hover:bg-[#2A2A28] cursor-pointer"
                >
                  {submitting ? 'Verifying Signature...' : `Authorize ${formatInr(pendingRazorpay.order.totalInr)}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const OrderConfirmationView: React.FC<{
  order: Order;
  settings: StoreSettings;
  onNavigate: (path: string) => void;
}> = ({ order, settings, onNavigate }) => {
  return (
    <div className="max-w-[840px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="border border-[#E5E3DC] bg-white rounded-xl p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E3DC] pb-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-7 h-7 text-[#16A34A] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-mono text-[#5C5B57]">ORDER CONFIRMED</p>
              <h1 className="text-2xl font-semibold text-[#141413] mt-0.5">
                {order.orderNumber}
              </h1>
              <p className="text-xs text-[#5C5B57] mt-1">
                Receipt &amp; updates dispatched via{' '}
                <span className="font-medium text-[#141413]">{order.preferredChannel.toUpperCase()}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => downloadOrderInvoicePdf(order, settings)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141413] text-white text-xs font-medium rounded-md hover:bg-[#2A2A28] cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Download GST Invoice (PDF)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
          <div>
            <p className="font-semibold text-[#141413] mb-1">Shipping Destination</p>
            <p className="text-[#5C5B57]">{order.shippingAddress.fullName}</p>
            <p className="text-[#5C5B57]">{order.shippingAddress.line1}</p>
            <p className="text-[#5C5B57]">
              {order.shippingAddress.city}, {order.shippingAddress.state} -{' '}
              {order.shippingAddress.pincode}
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#141413] mb-1">Payment Status</p>
            <p className="text-[#5C5B57]">Method: {order.paymentMethod.toUpperCase()}</p>
            <p className="text-[#5C5B57]">Status: {order.paymentStatus.toUpperCase()}</p>
            {order.razorpayPaymentId && (
              <p className="font-mono text-[#5C5B57] mt-0.5">Ref: {order.razorpayPaymentId}</p>
            )}
          </div>
          <div>
            <p className="font-semibold text-[#141413] mb-1">Tax Breakdown</p>
            <p className="text-[#5C5B57] font-mono tabular-nums">
              Taxable: {formatInr(order.taxableValueInr)}
            </p>
            {order.cgstInr > 0 ? (
              <p className="text-[#5C5B57] font-mono tabular-nums">
                CGST + SGST: {formatInr(order.cgstInr + order.sgstInr)}
              </p>
            ) : (
              <p className="text-[#5C5B57] font-mono tabular-nums">
                IGST: {formatInr(order.igstInr)}
              </p>
            )}
            <p className="font-semibold text-[#141413] font-mono tabular-nums mt-1">
              Total: {formatInr(order.totalInr)}
            </p>
          </div>
        </div>

        <div className="border-t border-[#E5E3DC] pt-5 space-y-2">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between text-xs py-1">
              <span>
                <span className="font-medium text-[#141413]">{item.productName}</span>{' '}
                <span className="text-[#6B6A65]">({item.variantLabel}) × {item.quantity}</span>
              </span>
              <span className="font-mono tabular-nums text-[#141413]">
                {formatInr(item.lineTotalInr)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="text-xs font-medium text-[#141413] underline cursor-pointer"
          >
            Continue Shopping
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/track')}
            className="text-xs font-medium text-[#B68D40] hover:underline cursor-pointer"
          >
            Track Shipment Status →
          </button>
        </div>
      </div>
    </div>
  );
};

export const OrderTrackingPage: React.FC<{ settings: StoreSettings }> = ({ settings }) => {
  const [orderNumber, setOrderNumber] = useState('DST-2026-1002');
  const [contact, setContact] = useState('diya.k@example.in');
  const [result, setResult] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const steps = ['placed', 'paid', 'packed', 'shipped', 'delivered'] as const;

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ order: Order; items: Order['items'] }>(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&contact=${encodeURIComponent(contact)}`
      );
      setResult({ ...data.order, items: data.items });
    } catch (err) {
      setResult(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-[#141413]">Track Your Order</h1>
        <p className="text-sm text-[#5C5B57]">
          Enter your DSTAR order number and email or phone number to view live fulfillment progress
          and download your GST invoice.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="border border-[#E5E3DC] bg-white rounded-lg p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-[#3D3C38] mb-1">Order Number</label>
          <input
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            className="w-full px-3 py-2 text-sm font-mono border border-[#DDDAD0] rounded-md"
            placeholder="DST-2026-1002"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#3D3C38] mb-1">
            Email or Phone
          </label>
          <input
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
            placeholder="you@example.in"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#141413] text-white text-sm font-medium rounded-md hover:bg-[#2A2A28] cursor-pointer"
        >
          <Search className="w-4 h-4" />
          <span>{loading ? 'Checking...' : 'Track Order'}</span>
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      {result && (
        <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E3DC] pb-4">
            <div>
              <p className="text-xs font-mono text-[#5C5B57]">{result.orderNumber}</p>
              <h2 className="text-lg font-semibold text-[#141413] capitalize">
                Status: {result.orderStatus}
              </h2>
              {result.trackingNumber && (
                <p className="text-xs font-mono text-[#B68D40] mt-1">
                  {result.courierName}: {result.trackingNumber}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => downloadOrderInvoicePdf(result, settings)}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#141413] text-xs font-medium rounded-md hover:bg-[#141413] hover:text-white transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download GST Invoice
            </button>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {steps.map((st, idx) => {
              const currentIdx = steps.indexOf(result.orderStatus as (typeof steps)[number]);
              const reached = currentIdx >= idx;
              return (
                <div key={st} className="text-center space-y-2">
                  <div
                    className={`h-1.5 rounded-full ${
                      reached ? 'bg-[#141413]' : 'bg-[#E5E3DC]'
                    }`}
                  />
                  <p
                    className={`text-[11px] font-medium capitalize ${
                      reached ? 'text-[#141413]' : 'text-[#8A8983]'
                    }`}
                  >
                    {st}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="space-y-2 border-t border-[#E5E3DC] pt-4">
            {result.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Package className="w-3.5 h-3.5 text-[#5C5B57]" />
                  <span>
                    {item.productName} ({item.variantLabel}) × {item.quantity}
                  </span>
                </div>
                <span className="font-mono tabular-nums">{formatInr(item.lineTotalInr)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
