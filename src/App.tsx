import React, { useCallback, useEffect, useState } from 'react';
import type {
  CartItem,
  Category,
  CustomerUser,
  Order,
  Product,
  ProductVariant,
  ShippingAddress,
  StoreSettings,
} from './types.ts';
import { apiFetch } from './lib/api.ts';
import { Header } from './components/Header.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { DstarLogo } from './components/DstarLogo.tsx';
import { BrandGuidePage, StaticInfoPage } from './components/BrandAndStaticPages.tsx';
import { CatalogPage, HomePage, ProductDetailPage } from './components/StorefrontCatalog.tsx';
import {
  CheckoutPage,
  OrderConfirmationView,
  OrderTrackingPage,
} from './components/CheckoutAndTracking.tsx';
import { CustomerAccountPage } from './components/CustomerAccountPage.tsx';
import { AdminConsole } from './components/AdminConsole.tsx';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'DSTAR',
  tagline: 'Precision Everyday Objects',
  legalName: 'DSTAR Studio Private Limited',
  gstin: '29AABCD4821F1Z5',
  registeredAddress: '42 Lavelle Road, Bengaluru 560001',
  stateName: 'Karnataka',
  supportEmail: 'care@dstarstudio.in',
  supportPhone: '+91 80 4129 8800',
  freeShippingThresholdInr: 2500,
  flatShippingInr: 149,
  razorpayEnabled: true,
  codEnabled: true,
};

// Ephemeral in-memory visitor ID for first-party traffic analytics
const VISITOR_ID = `vis_${Math.random().toString(36).slice(2, 10)}`;

export default function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [loadingStore, setLoadingStore] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  // Customer account state
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [addresses, setAddresses] = useState<ShippingAddress[]>([]);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadStoreBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch<{
        storeSettings: StoreSettings;
        categories: Category[];
        products: Product[];
      }>('/api/store/bootstrap');
      setSettings(data.storeSettings);
      setCategories(data.categories);
      setProducts(data.products);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStore(false);
    }
  }, []);

  const loadCustomerAccount = useCallback(async () => {
    try {
      const data = await apiFetch<{
        user: CustomerUser;
        addresses: ShippingAddress[];
        orders: Order[];
        wishlistProductIds: string[];
      }>('/api/account/me');
      setCustomer(data.user);
      setAddresses(data.addresses);
      setCustomerOrders(data.orders);
      setWishlistIds(data.wishlistProductIds);
    } catch {
      setCustomer(null);
      setAddresses([]);
      setCustomerOrders([]);
      setWishlistIds([]);
    }
  }, []);

  useEffect(() => {
    loadStoreBootstrap();
    loadCustomerAccount();
  }, [loadStoreBootstrap, loadCustomerAccount]);

  // First-party lightweight traffic analytics beacon (skips /admin)
  useEffect(() => {
    if (path.startsWith('/admin')) return;
    apiFetch('/api/analytics/track', {
      method: 'POST',
      body: JSON.stringify({
        path,
        title: document.title,
        referrer: document.referrer,
        visitorId: VISITOR_ID,
      }),
    }).catch(() => {});
  }, [path]);

  const handleAddToCart = (product: Product, variant: ProductVariant, qty: number) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.variant.id === variant.id);
      if (existing) {
        return prev.map((i) =>
          i.variant.id === variant.id
            ? { ...i, quantity: Math.min(variant.stock, i.quantity + qty) }
            : i
        );
      }
      return [...prev, { product, variant, quantity: Math.min(variant.stock, qty) }];
    });
    setCartOpen(true);
    showToast(`Added ${product.name} to your bag.`);
  };

  const handleUpdateQty = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.variant.id === variantId
            ? { ...item, quantity: Math.min(item.variant.stock, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (variantId: string) => {
    setCart((prev) => prev.filter((item) => item.variant.id !== variantId));
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!customer) {
      showToast('Sign in on the Account page to save items to your wishlist.');
      navigate('/account');
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean; wishlistProductIds: string[] }>(
        '/api/account/wishlist/toggle',
        {
          method: 'POST',
          body: JSON.stringify({ productId }),
        }
      );
      setWishlistIds(res.wishlistProductIds);
      showToast(res.saved ? 'Saved to wishlist.' : 'Removed from wishlist.');
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleOrderCompleted = (order: Order) => {
    setLastOrder(order);
    setCart([]);
    loadStoreBootstrap();
    if (customer) loadCustomerAccount();
    navigate(`/order/${order.orderNumber}`);
  };

  const handleCustomerLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setCustomer(null);
    setAddresses([]);
    setCustomerOrders([]);
    setWishlistIds([]);
  };

  // Dedicated Admin Panel view at /admin
  if (path.startsWith('/admin')) {
    return (
      <AdminConsole
        onBackToStore={() => navigate('/')}
        onCatalogMutated={loadStoreBootstrap}
      />
    );
  }

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const renderStorefrontRoute = () => {
    if (loadingStore) {
      return (
        <div className="max-w-[1280px] mx-auto px-6 py-24 text-center text-xs font-mono text-[#5C5B57]">
          Loading DSTAR Studio...
        </div>
      );
    }

    if (path === '/' || path === '') {
      return (
        <HomePage
          products={products}
          categories={categories}
          settings={settings}
          onNavigate={navigate}
          onAddToCart={handleAddToCart}
        />
      );
    }
    if (path === '/shop') {
      return (
        <CatalogPage
          products={products}
          categories={categories}
          onNavigate={navigate}
          onAddToCart={handleAddToCart}
        />
      );
    }
    if (path.startsWith('/product/')) {
      const slug = path.replace('/product/', '').split('/')[0];
      const product = products.find((p) => p.slug === slug);
      return (
        <ProductDetailPage
          product={product}
          categories={categories}
          wishlistIds={wishlistIds}
          onToggleWishlist={handleToggleWishlist}
          onAddToCart={handleAddToCart}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/checkout') {
      return (
        <CheckoutPage
          items={cart}
          settings={settings}
          customer={customer}
          savedAddresses={addresses}
          onOrderCompleted={handleOrderCompleted}
          onNavigate={navigate}
        />
      );
    }
    if (path.startsWith('/order/') && lastOrder) {
      return (
        <OrderConfirmationView
          order={lastOrder}
          settings={settings}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/track' || path.startsWith('/order/')) {
      return <OrderTrackingPage settings={settings} />;
    }
    if (path === '/account') {
      return (
        <CustomerAccountPage
          customer={customer}
          addresses={addresses}
          orders={customerOrders}
          wishlistIds={wishlistIds}
          products={products}
          settings={settings}
          onAuthSuccess={loadCustomerAccount}
          onLogout={handleCustomerLogout}
          onNavigate={navigate}
          onToggleWishlist={handleToggleWishlist}
        />
      );
    }
    if (path === '/brand') {
      return <BrandGuidePage />;
    }
    if (
      path === '/about' ||
      path === '/contact' ||
      path === '/shipping' ||
      path === '/refund' ||
      path === '/privacy' ||
      path === '/terms'
    ) {
      return (
        <StaticInfoPage
          slug={path.slice(1) as 'about' | 'contact' | 'shipping' | 'refund' | 'privacy' | 'terms'}
          settings={settings}
        />
      );
    }

    return (
      <HomePage
        products={products}
        categories={categories}
        settings={settings}
        onNavigate={navigate}
        onAddToCart={handleAddToCart}
      />
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-[#141413]">
      <Header
        currentPath={path}
        onNavigate={navigate}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">{renderStorefrontRoute()}</main>

      <footer className="border-t border-[#E5E3DC] bg-[#F3F1EA] mt-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <DstarLogo variant="full-color" height={22} />
            <p className="text-[#5C5B57] leading-relaxed max-w-xs">
              {settings.legalName} · GSTIN {settings.gstin}
            </p>
            <p className="text-[#6B6A65]">{settings.registeredAddress}</p>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[#141413]">Shop &amp; Orders</p>
            <ul className="space-y-1.5 text-[#5C5B57]">
              <li>
                <a href="/shop" onClick={(e) => { e.preventDefault(); navigate('/shop'); }} className="hover:text-[#141413]">
                  All Products
                </a>
              </li>
              <li>
                <a href="/track" onClick={(e) => { e.preventDefault(); navigate('/track'); }} className="hover:text-[#141413]">
                  Track Order &amp; GST Invoice
                </a>
              </li>
              <li>
                <a href="/account" onClick={(e) => { e.preventDefault(); navigate('/account'); }} className="hover:text-[#141413]">
                  Customer Account
                </a>
              </li>
              <li>
                <a href="/brand" onClick={(e) => { e.preventDefault(); navigate('/brand'); }} className="hover:text-[#141413]">
                  Brand &amp; Logo Assets
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[#141413]">Company &amp; Policies</p>
            <ul className="space-y-1.5 text-[#5C5B57]">
              {[
                ['About Us', '/about'],
                ['Contact Care', '/contact'],
                ['Shipping Policy', '/shipping'],
                ['Refund Policy', '/refund'],
              ].map(([label, href]) => (
                <li key={href}>
                  <a href={href} onClick={(e) => { e.preventDefault(); navigate(href); }} className="hover:text-[#141413]">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[#141413]">Legal &amp; Operations</p>
            <ul className="space-y-1.5 text-[#5C5B57]">
              <li>
                <a href="/privacy" onClick={(e) => { e.preventDefault(); navigate('/privacy'); }} className="hover:text-[#141413]">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="/terms" onClick={(e) => { e.preventDefault(); navigate('/terms'); }} className="hover:text-[#141413]">
                  Terms of Service
                </a>
              </li>
              <li>
                <a href="/admin" onClick={(e) => { e.preventDefault(); navigate('/admin'); }} className="hover:text-[#141413]">
                  Owner &amp; Staff Portal
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#E5E3DC] px-4 sm:px-6 py-4 max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B6A65]">
          <span>© {new Date().getFullYear()} {settings.legalName}. All rights reserved.</span>
          <span className="font-mono">Currency: INR (₹) · GST Compliant</span>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        settings={settings}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCheckout={() => {
          setCartOpen(false);
          navigate('/checkout');
        }}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#141413] text-[#FAFAF8] text-xs font-medium rounded-md shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
