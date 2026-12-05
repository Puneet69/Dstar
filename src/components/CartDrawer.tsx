import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, StoreSettings } from '../types.ts';
import { formatInr } from '../lib/api.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: StoreSettings;
  onUpdateQty: (variantId: string, delta: number) => void;
  onRemoveItem: (variantId: string) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  settings,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) => {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => {
    const unit = item.variant.discountPriceInr ?? item.variant.priceInr;
    return sum + unit * item.quantity;
  }, 0);

  const freeThreshold = settings.freeShippingThresholdInr || 2500;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / freeThreshold) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#141413]/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="relative w-full max-w-md bg-[#FAFAF8] h-full flex flex-col border-l border-[#E5E3DC] shadow-2xl"
        aria-label="Shopping Bag"
      >
        <div className="px-6 py-4 border-b border-[#E5E3DC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-[#141413]" />
            <h2 className="text-base font-semibold text-[#141413]">
              Your Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#5C5B57] hover:text-[#141413] rounded-md cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Meter */}
        <div className="px-6 py-3 bg-[#F3F1EA] border-b border-[#E5E3DC]">
          <p className="text-xs text-[#3D3C38] mb-1.5">
            {remainingForFree === 0
              ? 'Your order qualifies for complimentary insured shipping across India.'
              : `Add ${formatInr(remainingForFree)} more for complimentary pan-India shipping.`}
          </p>
          <div className="w-full h-1.5 bg-[#E0DDD4] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#B68D40] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm font-medium text-[#141413]">Your bag is empty.</p>
              <p className="text-xs text-[#6B6A65] max-w-xs mx-auto">
                Explore precision everyday objects crafted by DSTAR Studio.
              </p>
            </div>
          ) : (
            items.map(({ product, variant, quantity }) => {
              const price = variant.discountPriceInr ?? variant.priceInr;
              return (
                <div
                  key={variant.id}
                  className="flex gap-4 pb-5 border-b border-[#E5E3DC] last:border-b-0"
                >
                  <div className="w-20 h-20 rounded-md overflow-hidden bg-[#EFECE5] shrink-0">
                    <ProductVisual product={product} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#141413] truncate">
                        {product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(variant.id)}
                        className="text-[#8A8983] hover:text-[#B91C1C] p-1 cursor-pointer"
                        aria-label={`Remove ${product.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-[#6B6A65] mt-0.5">
                      {variant.size} · {variant.color}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#DDDAD0] rounded-md bg-white">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(variant.id, -1)}
                          className="p-1.5 text-[#5C5B57] hover:text-[#141413] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-mono tabular-nums text-[#141413]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(variant.id, 1)}
                          disabled={quantity >= variant.stock}
                          className="p-1.5 text-[#5C5B57] hover:text-[#141413] disabled:opacity-40 cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-mono font-medium tabular-nums text-[#141413]">
                        {formatInr(price * quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E5E3DC] bg-white space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5C5B57]">Subtotal (incl. GST)</span>
              <span className="font-mono font-semibold tabular-nums text-[#141413]">
                {formatInr(subtotal)}
              </span>
            </div>
            <p className="text-xs text-[#6B6A65]">
              Apply coupon codes like <span className="font-mono text-[#141413]">DSTAR10</span> or{' '}
              <span className="font-mono text-[#141413]">WELCOME200</span> at checkout.
            </p>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3 px-4 bg-[#141413] text-[#FAFAF8] text-sm font-medium rounded-md hover:bg-[#2A2A28] transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
