import React, { useState } from 'react';
import type { Product } from '../types.ts';

interface ProductVisualProps {
  product: Product;
  imageUrl?: string;
  className?: string;
}

/**
 * Resilient product media renderer. Displays verified studio photography when available,
 * and falls back to an intentional architectural studio plate for secondary/imported SKUs.
 */
export const ProductVisual: React.FC<ProductVisualProps> = ({
  product,
  imageUrl,
  className = 'w-full h-full object-cover',
}) => {
  const [errored, setErrored] = useState(false);
  const src = imageUrl || product.images?.[0]?.url;

  if (src && !errored) {
    return (
      <img
        src={src}
        alt={product.images?.[0]?.altText || product.name}
        referrerPolicy="no-referrer"
        onError={() => setErrored(true)}
        className={className}
      />
    );
  }

  const primaryVariant = product.variants?.[0];
  const swatch = primaryVariant?.colorHex || '#27272A';

  return (
    <div className="w-full h-full bg-[#EFECE5] flex flex-col justify-between p-6 select-none relative overflow-hidden">
      <div className="flex items-center justify-between text-[11px] font-mono text-[#6B6A65] tracking-wider">
        <span>{primaryVariant?.sku || 'DSTAR-STUDIO'}</span>
        <span>{primaryVariant?.size || 'EDITION'}</span>
      </div>

      <div className="my-auto flex flex-col items-center justify-center py-4">
        <svg viewBox="0 0 120 84" className="w-28 h-20 text-[#141413]" fill="none">
          <rect x="14" y="14" width="92" height="56" rx="4" stroke="currentColor" strokeWidth="1.5" />
          <line x1="14" y1="30" x2="106" y2="30" stroke="currentColor" strokeWidth="1" strokeOpacity="0.35" />
          <circle cx="32" cy="50" r="10" fill={swatch} />
          <path
            d="M78 40L80 47.5L87.5 49.5L80 51.5L78 59L76 51.5L68.5 49.5L76 47.5L78 40Z"
            fill="#B68D40"
          />
        </svg>
      </div>

      <div className="flex items-center justify-between border-t border-[#141413]/10 pt-3">
        <span className="text-xs font-medium text-[#141413] truncate max-w-[75%]">
          {product.name}
        </span>
        <span
          className="w-3 h-3 rounded-full border border-[#141413]/20 shrink-0"
          style={{ backgroundColor: swatch }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
};
