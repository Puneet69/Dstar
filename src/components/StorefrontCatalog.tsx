import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Heart, Search, ShieldCheck, Truck } from 'lucide-react';
import type { Category, Product, ProductVariant, StoreSettings } from '../types.ts';
import { formatInr } from '../lib/api.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface HomePageProps {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  onNavigate: (path: string) => void;
  onAddToCart: (product: Product, variant: ProductVariant, qty: number) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  products,
  categories,
  settings,
  onNavigate,
  onAddToCart,
}) => {
  const featured = useMemo(() => {
    const picks = products.filter((p) => p.featured);
    return (picks.length >= 3 ? picks : products).slice(0, 6);
  }, [products]);

  const catName = (id: string) => categories.find((c) => c.id === id)?.name || 'Studio';

  return (
    <div className="space-y-20 pb-16">
      {/* Section 1: Editorial Split Hero */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#F3F1EA] border border-[#E5E3DC] rounded-xl overflow-hidden">
          <div className="lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-mono tracking-widest uppercase text-[#B68D40]">
                Direct Studio Release · Bengaluru
              </p>
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#141413] leading-[1.08] text-balance">
                Precision objects for daily ritual.
              </h1>
              <p className="text-[15px] text-[#5C5B57] leading-relaxed max-w-md">
                Timepieces, vegetable-tanned carry, stoneware, and tailored essentials crafted in
                small batches and shipped directly from our studio.
              </p>
            </div>

            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/shop')}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#141413] text-[#FAFAF8] text-sm font-medium rounded-md hover:bg-[#2A2A28] transition-colors cursor-pointer"
                >
                  <span>Explore Collection</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/track')}
                  className="px-5 py-3 border border-[#D4D1C7] text-[#141413] text-sm font-medium rounded-md hover:bg-white transition-colors cursor-pointer"
                >
                  Track Order
                </button>
              </div>
              <p className="text-xs text-[#6B6A65] font-mono">
                Complimentary shipping over {formatInr(settings.freeShippingThresholdInr)} · GST
                Tax Invoice included
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[300px] lg:min-h-[480px] relative bg-[#E5E2D9]">
            <img
              src="/src/assets/images/hero_dstar_collection_1796465780807.jpg"
              alt="DSTAR precision timepiece, brass desk lamp, and ceramic vessel on travertine"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Featured Collection (3-col Desktop Grid) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex items-end justify-between border-b border-[#E5E3DC] pb-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#141413]">
              Featured Collection
            </h2>
            <p className="text-sm text-[#5C5B57] mt-1">
              In stock and ready for same-day Bengaluru dispatch.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="text-sm font-medium text-[#141413] hover:text-[#B68D40] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all products →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {featured.map((product) => {
            const v = product.variants[0];
            if (!v) return null;
            const selling = v.discountPriceInr ?? v.priceInr;
            return (
              <article
                key={product.id}
                className="group flex flex-col border border-[#E5E3DC] bg-white rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
              >
                <a
                  href={`/product/${product.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/product/${product.slug}`);
                  }}
                  className="aspect-[4/3] bg-[#F3F1EA] overflow-hidden block"
                >
                  <ProductVisual
                    product={product}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </a>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#6B6A65]">
                      <span>{catName(product.categoryId)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{v.sku}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#141413]">
                      <a
                        href={`/product/${product.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/product/${product.slug}`);
                        }}
                        className="hover:underline"
                      >
                        {product.name}
                      </a>
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#F0EEE8]">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[15px] font-mono font-semibold tabular-nums text-[#141413]">
                        {formatInr(selling)}
                      </span>
                      {v.discountPriceInr && (
                        <span className="text-xs font-mono tabular-nums text-[#8A8983] line-through">
                          {formatInr(v.priceInr)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={v.stock < 1}
                      onClick={() => onAddToCart(product, v, 1)}
                      className="px-3.5 py-1.5 text-xs font-medium bg-[#141413] text-[#FAFAF8] rounded hover:bg-[#2A2A28] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {v.stock < 1 ? 'Sold Out' : 'Add to Bag'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 3: Studio Direct Value Strip */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-y border-[#E5E3DC] py-10">
          <div className="space-y-2">
            <Truck className="w-5 h-5 text-[#B68D40]" />
            <h3 className="text-sm font-semibold text-[#141413]">Express Pan-India Delivery</h3>
            <p className="text-xs text-[#5C5B57] leading-relaxed">
              Insured air dispatch via BlueDart and Delhivery. Complimentary shipping on orders
              over {formatInr(settings.freeShippingThresholdInr)}.
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#B68D40]" />
            <h3 className="text-sm font-semibold text-[#141413]">
              Razorpay &amp; Cash on Delivery
            </h3>
            <p className="text-xs text-[#5C5B57] leading-relaxed">
              Pay securely via UPI, Visa/Mastercard, Netbanking, or Cash on Delivery with instant
              GST Tax Invoice generation.
            </p>
          </div>
          <div className="space-y-2">
            <Check className="w-5 h-5 text-[#B68D40]" />
            <h3 className="text-sm font-semibold text-[#141413]">
              WhatsApp &amp; Email Dispatch Alerts
            </h3>
            <p className="text-xs text-[#5C5B57] leading-relaxed">
              Receive automated PDF receipts and live courier tracking updates on your chosen
              channel.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

interface CatalogPageProps {
  products: Product[];
  categories: Category[];
  onNavigate: (path: string) => void;
  onAddToCart: (product: Product, variant: ProductVariant, qty: number) => void;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  products,
  categories,
  onNavigate,
  onAddToCart,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.variants.some((v) => v.sku.toLowerCase().includes(q))
      );
    });

    const getPrice = (p: Product) => {
      const v = p.variants[0];
      return v ? v.discountPriceInr ?? v.priceInr : 0;
    };

    if (sortBy === 'price-asc') return [...list].sort((a, b) => getPrice(a) - getPrice(b));
    if (sortBy === 'price-desc') return [...list].sort((a, b) => getPrice(b) - getPrice(a));
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, categoryFilter, search, sortBy]);

  const catName = (id: string) => categories.find((c) => c.id === id)?.name || 'Studio';

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E3DC] pb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#141413]">All Objects</h1>
          <p className="text-sm text-[#5C5B57] mt-1">
            {filtered.length} curated items · Prices inclusive of GST
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B6A65] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products or SKU..."
              className="pl-9 pr-3 py-2 text-sm border border-[#DDDAD0] rounded-md bg-white w-56 focus:outline-none focus:border-[#141413]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 text-sm border border-[#DDDAD0] rounded-md bg-white focus:outline-none focus:border-[#141413]"
            aria-label="Sort products"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            categoryFilter === 'all'
              ? 'bg-[#141413] text-[#FAFAF8]'
              : 'bg-[#F3F1EA] text-[#5C5B57] hover:text-[#141413]'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === cat.id
                ? 'bg-[#141413] text-[#FAFAF8]'
                : 'bg-[#F3F1EA] text-[#5C5B57] hover:text-[#141413]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#DDDAD0] rounded-lg space-y-3">
          <p className="text-sm font-medium text-[#141413]">No products match your filters.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategoryFilter('all');
            }}
            className="px-4 py-2 text-xs font-medium bg-[#141413] text-white rounded-md cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((product) => {
            const v = product.variants[0];
            if (!v) return null;
            const selling = v.discountPriceInr ?? v.priceInr;
            return (
              <article
                key={product.id}
                className="group flex flex-col border border-[#E5E3DC] bg-white rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
              >
                <a
                  href={`/product/${product.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/product/${product.slug}`);
                  }}
                  className="aspect-[4/3] bg-[#F3F1EA] overflow-hidden block"
                >
                  <ProductVisual
                    product={product}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </a>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#6B6A65]">
                      <span>{catName(product.categoryId)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.variants.length} variant{product.variants.length > 1 ? 's' : ''}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#141413]">
                      <a
                        href={`/product/${product.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/product/${product.slug}`);
                        }}
                        className="hover:underline"
                      >
                        {product.name}
                      </a>
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#F0EEE8]">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[15px] font-mono font-semibold tabular-nums text-[#141413]">
                        {formatInr(selling)}
                      </span>
                      {v.discountPriceInr && (
                        <span className="text-xs font-mono tabular-nums text-[#8A8983] line-through">
                          {formatInr(v.priceInr)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={v.stock < 1}
                      onClick={() => onAddToCart(product, v, 1)}
                      className="px-3.5 py-1.5 text-xs font-medium bg-[#141413] text-[#FAFAF8] rounded hover:bg-[#2A2A28] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {v.stock < 1 ? 'Sold Out' : 'Add to Bag'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface ProductDetailPageProps {
  product: Product | undefined;
  categories: Category[];
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, variant: ProductVariant, qty: number) => void;
  onNavigate: (path: string) => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  categories,
  wishlistIds,
  onToggleWishlist,
  onAddToCart,
  onNavigate,
}) => {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [qty, setQty] = useState(1);

  if (!product) {
    return (
      <div className="max-w-[900px] mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[#141413]">Product not found</h1>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-md cursor-pointer"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const selling = activeVariant ? activeVariant.discountPriceInr ?? activeVariant.priceInr : 0;
  const catName = categories.find((c) => c.id === product.categoryId)?.name || 'Studio';
  const isWishlisted = wishlistIds.includes(product.id);
  const activeImgUrl = product.images[activeImageIdx]?.url;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6 flex items-center gap-2 text-xs text-[#6B6A65]">
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="hover:text-[#141413] cursor-pointer"
        >
          Shop
        </button>
        <span>/</span>
        <span>{catName}</span>
        <span>/</span>
        <span className="text-[#141413] font-medium">{product.name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Sticky Gallery */}
        <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
          <div className="aspect-[4/3] bg-[#F3F1EA] border border-[#E5E3DC] rounded-lg overflow-hidden">
            <ProductVisual product={product} imageUrl={activeImgUrl} />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-24 aspect-[4/3] rounded border overflow-hidden cursor-pointer ${
                    idx === activeImageIdx ? 'border-[#141413] ring-1 ring-[#141413]' : 'border-[#E5E3DC]'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.altText}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 border border-[#E5E3DC] bg-white rounded-lg p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
          <div className="space-y-2 border-b border-[#E5E3DC] pb-5">
            <div className="flex items-center justify-between text-xs text-[#6B6A65]">
              <span>
                {catName} · SKU <span className="font-mono">{activeVariant?.sku}</span>
              </span>
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                className={`inline-flex items-center gap-1 text-xs cursor-pointer ${
                  isWishlisted ? 'text-[#B68D40] font-medium' : 'text-[#6B6A65] hover:text-[#141413]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#B68D40]' : ''}`} />
                <span>{isWishlisted ? 'Saved' : 'Save'}</span>
              </button>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 pt-1">
              <span className="text-2xl font-mono font-semibold tabular-nums text-[#141413]">
                {formatInr(selling)}
              </span>
              {activeVariant?.discountPriceInr && (
                <span className="text-sm font-mono tabular-nums text-[#8A8983] line-through">
                  {formatInr(activeVariant.priceInr)}
                </span>
              )}
              <span className="text-xs text-[#6B6A65]">Incl. {product.gstRate}% GST</span>
            </div>
          </div>

          <p className="text-sm text-[#3D3C38] leading-relaxed">{product.description}</p>

          {/* Variant Selectors */}
          {product.variants.length > 0 && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#141413]">
                Select Variant ({activeVariant?.size} · {activeVariant?.color})
              </label>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const selected = v.id === activeVariant?.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs rounded-md border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#141413] bg-[#141413] text-white'
                          : 'border-[#DDDAD0] bg-[#FAFAF8] text-[#141413] hover:border-[#141413]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/40"
                        style={{ backgroundColor: v.colorHex }}
                      />
                      <span>
                        {v.size} / {v.color}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#5C5B57] font-mono">
                {activeVariant && activeVariant.stock > 0
                  ? `${activeVariant.stock} units ready for dispatch`
                  : 'Currently out of stock'}
              </p>
            </div>
          )}

          {/* Quantity & Buy CTA */}
          <div className="flex items-center gap-3 pt-2">
            <div className="flex items-center border border-[#DDDAD0] rounded-md">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3 py-2.5 text-sm text-[#141413] cursor-pointer"
              >
                −
              </button>
              <span className="px-3 text-sm font-mono tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() =>
                  setQty((q) => Math.min(activeVariant?.stock || 1, q + 1))
                }
                className="px-3 py-2.5 text-sm text-[#141413] cursor-pointer"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock < 1}
              onClick={() => activeVariant && onAddToCart(product, activeVariant, qty)}
              className="flex-1 py-3 px-5 bg-[#141413] text-[#FAFAF8] text-sm font-medium rounded-md hover:bg-[#2A2A28] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {activeVariant && activeVariant.stock > 0 ? 'Add to Bag' : 'Out of Stock'}
            </button>
          </div>

          {product.specs.length > 0 && (
            <div className="border-t border-[#E5E3DC] pt-5 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C5B57]">
                Specifications
              </h2>
              <ul className="space-y-1.5 text-xs text-[#3D3C38]">
                {product.specs.map((spec, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="text-[#B68D40]">—</span>
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
