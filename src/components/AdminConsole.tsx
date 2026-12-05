import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BarChart3,
  Bell,
  CreditCard,
  FolderTree,
  LogOut,
  Package,
  Settings,
  ShoppingCart,
  Tag,
  TicketPercent,
  Users,
} from 'lucide-react';
import type { AdminUserSummary, Category, Order, Product, StoreSettings } from '../types.ts';
import { apiFetch, formatInr, setAdminToken } from '../lib/api.ts';
import { DstarLogo } from './DstarLogo.tsx';
import {
  AdminOrdersSection,
  AdminProductsSection,
  AdminSettingsAndStaffSection,
} from './AdminCatalogAndOrders.tsx';

interface AdminOverviewData {
  kpis: {
    revenueInr: number;
    ordersCount: number;
    newCustomersCount: number;
    conversionRate: number;
    incomingOrders: number;
    incomingCustomers: number;
    outgoingOrders: number;
    packedCount: number;
    shippedCount: number;
    deliveredCount: number;
  };
  chartSeries: Array<{ date: string; revenue: number; orders: number; views: number }>;
  topProducts: Array<{ name: string; units: number; revenue: number }>;
  traffic: {
    pageViews: number;
    uniqueVisitors: number;
    sessions: number;
    liveVisitorsNow: number;
    topPages: Array<{ name: string; count: number }>;
    sources: Array<{ name: string; count: number }>;
    devices: Array<{ name: string; count: number }>;
    locations: Array<{ name: string; count: number }>;
  };
}

interface AdminCustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  preferredChannel: string;
  createdAt: string;
  ordersCount: number;
  isReturning: boolean;
  totalSpentInr: number;
  orders: Order[];
}

interface PaymentTx {
  id: string;
  orderNumber: string;
  provider: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  method: string;
  amountInr: number;
  status: string;
  createdAt: string;
}

interface CouponRecord {
  id: string;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrderInr: number;
  maxDiscountInr: number | null;
  usageLimit: number;
  usedCount: number;
  active: boolean;
}

interface NotificationLogRecord {
  id: string;
  orderNumber: string;
  channel: 'whatsapp' | 'email';
  recipient: string;
  templateName: string;
  status: string;
  previewText: string;
  createdAt: string;
}

type AdminSection =
  | 'dashboard'
  | 'traffic'
  | 'customers'
  | 'products'
  | 'orders'
  | 'payments'
  | 'coupons'
  | 'categories'
  | 'notifications'
  | 'settings';

export const AdminConsole: React.FC<{ onBackToStore: () => void; onCatalogMutated: () => void }> = ({
  onBackToStore,
  onCatalogMutated,
}) => {
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    authenticated: boolean;
    requiresOwnerClaim: boolean;
    envPasscodeConfigured: boolean;
    admin: AdminUserSummary | null;
  }>({
    loading: true,
    authenticated: false,
    requiresOwnerClaim: false,
    envPasscodeConfigured: false,
    admin: null,
  });

  // Auth forms
  const [claimName, setClaimName] = useState('DSTAR Owner');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Admin workspace state
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [dateDays, setDateDays] = useState(30);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [customersData, setCustomersData] = useState<{
    summary: {
      totalCustomers: number;
      newCustomers: number;
      returningCustomers: number;
      incomingOrders: number;
      outgoingOrders: number;
    };
    customers: AdminCustomerRecord[];
  } | null>(null);
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<PaymentTx[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationLogRecord[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [staff, setStaff] = useState<AdminUserSummary[]>([]);

  // Coupon & category creation inputs
  const [newCoupon, setNewCoupon] = useState({ code: '', type: 'percent', value: 15, minOrderInr: 1500 });
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');

  const loadAdminStatus = useCallback(async () => {
    try {
      const s = await apiFetch<{
        authenticated: boolean;
        requiresOwnerClaim: boolean;
        envPasscodeConfigured: boolean;
        admin: AdminUserSummary | null;
      }>('/api/admin/auth/status', { authScope: 'admin' });
      setAuthStatus({ loading: false, ...s });
    } catch {
      setAuthStatus((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    const [ov, cust, prodRes, ordRes, payRes, cpnRes, notifRes, setRes, stfRes] = await Promise.all([
      apiFetch<AdminOverviewData>(`/api/admin/overview?days=${dateDays}`, { authScope: 'admin' }),
      apiFetch<NonNullable<typeof customersData>>('/api/admin/customers', { authScope: 'admin' }),
      apiFetch<{ products: Product[]; categories: Category[] }>('/api/admin/products', { authScope: 'admin' }),
      apiFetch<{ orders: Order[] }>('/api/admin/orders', { authScope: 'admin' }),
      apiFetch<{ payments: PaymentTx[] }>('/api/admin/payments', { authScope: 'admin' }),
      apiFetch<{ coupons: CouponRecord[] }>('/api/admin/coupons', { authScope: 'admin' }),
      apiFetch<{ logs: NotificationLogRecord[] }>('/api/admin/notifications', { authScope: 'admin' }),
      apiFetch<{ settings: StoreSettings }>('/api/admin/settings', { authScope: 'admin' }),
      apiFetch<{ staff: AdminUserSummary[] }>('/api/admin/staff', { authScope: 'admin' }),
    ]);

    setOverview(ov);
    setCustomersData(cust);
    setProducts(prodRes.products);
    setCategories(prodRes.categories);
    setOrders(ordRes.orders);
    setPayments(payRes.payments);
    setCoupons(cpnRes.coupons);
    setNotifications(notifRes.logs);
    setSettings(setRes.settings);
    setStaff(stfRes.staff);
    onCatalogMutated();
  }, [dateDays, onCatalogMutated]);

  useEffect(() => {
    loadAdminStatus();
  }, [loadAdminStatus]);

  useEffect(() => {
    if (authStatus.authenticated) {
      loadDashboardData();
    }
  }, [authStatus.authenticated, loadDashboardData]);

  const handleClaimOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await apiFetch<{ token: string; admin: AdminUserSummary }>('/api/admin/auth/claim', {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({ name: claimName, email, password }),
      });
      setAdminToken(res.token);
      setAuthStatus({
        loading: false,
        authenticated: true,
        requiresOwnerClaim: false,
        envPasscodeConfigured: false,
        admin: res.admin,
      });
    } catch (err) {
      setAuthError((err as Error).message);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await apiFetch<{ token: string; admin: AdminUserSummary }>('/api/admin/auth/login', {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({ email, password }),
      });
      setAdminToken(res.token);
      setAuthStatus({
        loading: false,
        authenticated: true,
        requiresOwnerClaim: false,
        envPasscodeConfigured: authStatus.envPasscodeConfigured,
        admin: res.admin,
      });
    } catch (err) {
      setAuthError((err as Error).message);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/admin/auth/logout', { method: 'POST', authScope: 'admin' });
    setAdminToken(null);
    await loadAdminStatus();
  };

  if (authStatus.loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F3] flex items-center justify-center text-xs font-mono text-[#5C5B57]">
        Loading DSTAR Admin Console...
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <div className="min-h-screen bg-[#F5F5F3] flex flex-col items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-[#E5E3DC] rounded-xl p-8 space-y-6">
          <div className="flex items-center justify-between">
            <DstarLogo variant="full-color" height={24} />
            <button
              type="button"
              onClick={onBackToStore}
              className="text-xs text-[#5C5B57] hover:text-[#141413] cursor-pointer"
            >
              ← Storefront
            </button>
          </div>

          {authStatus.requiresOwnerClaim ? (
            <form onSubmit={handleClaimOwner} className="space-y-4">
              <div>
                <h1 className="text-xl font-semibold text-[#141413]">Claim Owner Account</h1>
                <p className="text-xs text-[#5C5B57] mt-1">
                  First-run setup: create your private Owner login for the DSTAR Operations
                  Console.
                </p>
              </div>
              {authError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                  {authError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">Owner Name</label>
                <input
                  required
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Owner Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="owner@dstarstudio.in"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Owner Password (min 8 characters)
                </label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#141413] text-white text-sm font-medium rounded-md hover:bg-[#2A2A28] cursor-pointer"
              >
                Initialize Owner Access
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <h1 className="text-xl font-semibold text-[#141413]">Admin Sign In</h1>
                <p className="text-xs text-[#5C5B57] mt-1">
                  Restricted to DSTAR Owner and Staff accounts.
                </p>
              </div>
              {authError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                  {authError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">Admin Email</label>
                <input
                  type="email"
                  required={!authStatus.envPasscodeConfigured}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Password / Passcode</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#141413] text-white text-sm font-medium rounded-md hover:bg-[#2A2A28] cursor-pointer"
              >
                Sign In to Console
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const navLinks: Array<{ id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'traffic', label: 'Traffic Analytics', icon: Activity },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'coupons', label: 'Coupons', icon: TicketPercent },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'notifications', label: 'Notification Logs', icon: Bell },
    { id: 'settings', label: 'Settings & Staff', icon: Settings },
  ];

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/coupons', {
      method: 'POST',
      authScope: 'admin',
      body: JSON.stringify(newCoupon),
    });
    setNewCoupon({ code: '', type: 'percent', value: 15, minOrderInr: 1500 });
    await loadDashboardData();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/categories', {
      method: 'POST',
      authScope: 'admin',
      body: JSON.stringify({ name: newCategoryName, description: newCategoryDesc }),
    });
    setNewCategoryName('');
    setNewCategoryDesc('');
    await loadDashboardData();
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] flex flex-col lg:flex-row">
      {/* Sidebar (240px) */}
      <aside className="w-full lg:w-60 bg-[#141413] text-[#FAFAF8] flex flex-col justify-between shrink-0">
        <div>
          <div className="px-5 h-16 flex items-center justify-between border-b border-white/10">
            <DstarLogo variant="full-color" inverted height={22} />
            <span className="text-[11px] font-mono text-[#B68D40] uppercase">
              {authStatus.admin?.role}
            </span>
          </div>

          <nav className="p-3 space-y-1 flex lg:block overflow-x-auto">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white/12 text-white'
                      : 'text-[#B5B3AC] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2 hidden lg:block">
          <p className="text-xs font-medium truncate">{authStatus.admin?.name}</p>
          <p className="text-[11px] text-[#9A9890] truncate">{authStatus.admin?.email}</p>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onBackToStore}
              className="flex-1 py-1.5 text-xs border border-white/20 rounded hover:bg-white/10 cursor-pointer"
            >
              Storefront
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 border border-white/20 rounded hover:bg-white/10 cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E5E3DC] px-6 flex items-center justify-between gap-4">
          <div className="text-xs text-[#5C5B57] flex items-center gap-2">
            <span>DSTAR Operations</span>
            <span>/</span>
            <span className="font-semibold text-[#141413] capitalize">{section}</span>
          </div>

          <div className="flex items-center gap-3">
            {(section === 'dashboard' || section === 'traffic') && (
              <div className="inline-flex border border-[#DDDAD0] rounded-md overflow-hidden bg-[#FAFAF8]">
                {[7, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDateDays(d)}
                    className={`px-3 py-1.5 text-xs font-mono cursor-pointer ${
                      dateDays === d ? 'bg-[#141413] text-white' : 'text-[#5C5B57]'
                    }`}
                  >
                    {d}D
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={onBackToStore}
              className="lg:hidden text-xs font-medium underline"
            >
              Storefront
            </button>
          </div>
        </header>

        <main className="p-6 max-w-[1280px] w-full space-y-6">
          {/* DASHBOARD */}
          {section === 'dashboard' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5">
                  <p className="text-xs text-[#5C5B57]">Revenue ({dateDays}d)</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
                    {formatInr(overview.kpis.revenueInr)}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5">
                  <p className="text-xs text-[#5C5B57]">Orders</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
                    {overview.kpis.ordersCount}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5">
                  <p className="text-xs text-[#5C5B57]">New Customers</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
                    {overview.kpis.newCustomersCount}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5">
                  <p className="text-xs text-[#5C5B57]">Conversion Rate</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
                    {overview.kpis.conversionRate}%
                  </p>
                </div>
              </div>

              {/* Incoming vs Outgoing Separate Counts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#5C5B57]">
                      Incoming (New Orders &amp; New Customers)
                    </p>
                    <p className="text-sm text-[#141413] mt-1">
                      <span className="font-mono font-semibold tabular-nums">
                        {overview.kpis.incomingOrders}
                      </span>{' '}
                      new orders awaiting dispatch ·{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {overview.kpis.incomingCustomers}
                      </span>{' '}
                      new customers
                    </p>
                  </div>
                  <span className="text-2xl font-mono font-semibold tabular-nums text-[#B68D40]">
                    {overview.kpis.incomingOrders + overview.kpis.incomingCustomers}
                  </span>
                </div>

                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#5C5B57]">
                      Outgoing (Packed, Shipped, Delivered)
                    </p>
                    <p className="text-sm text-[#141413] mt-1 font-mono tabular-nums">
                      {overview.kpis.packedCount} packed · {overview.kpis.shippedCount} shipped ·{' '}
                      {overview.kpis.deliveredCount} delivered
                    </p>
                  </div>
                  <span className="text-2xl font-mono font-semibold tabular-nums text-[#16A34A]">
                    {overview.kpis.outgoingOrders}
                  </span>
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 bg-white border border-[#E5E3DC] rounded-lg p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-[#141413]">
                    Daily Revenue (INR) &amp; Store Views
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={overview.chartSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B6A65' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#6B6A65' }} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#141413"
                          fill="#E9E5DA"
                          name="Revenue (INR)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-4 bg-white border border-[#E5E3DC] rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-[#141413]">Top Products</h3>
                  <div className="divide-y divide-[#EFECE6] text-xs">
                    {overview.topProducts.map((tp) => (
                      <div key={tp.name} className="py-2.5 flex justify-between gap-2">
                        <div>
                          <p className="font-medium text-[#141413]">{tp.name}</p>
                          <p className="text-[#6B6A65] font-mono">{tp.units} sold</p>
                        </div>
                        <span className="font-mono tabular-nums font-medium">
                          {formatInr(tp.revenue)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TRAFFIC ANALYTICS */}
          {section === 'traffic' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5">
                  <p className="text-xs text-[#5C5B57]">Live Visitors Now (5m)</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#16A34A] mt-1">
                    {overview.traffic.liveVisitorsNow}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5">
                  <p className="text-xs text-[#5C5B57]">Page Views ({dateDays}d)</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
                    {overview.traffic.pageViews}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5">
                  <p className="text-xs text-[#5C5B57]">Unique Visitors</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
                    {overview.traffic.uniqueVisitors}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-5">
                  <p className="text-xs text-[#5C5B57]">Sessions</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
                    {overview.traffic.sessions}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E5E3DC] rounded-lg p-5 space-y-4">
                <h3 className="text-sm font-semibold text-[#141413]">Daily Page Views</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.chartSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B6A65' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#6B6A65' }} />
                      <Tooltip />
                      <Bar dataKey="views" fill="#B68D40" name="Page Views" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { title: 'Top Pages', rows: overview.traffic.topPages },
                  { title: 'Traffic Sources', rows: overview.traffic.sources },
                  { title: 'Device Types', rows: overview.traffic.devices },
                  { title: 'Locations (India)', rows: overview.traffic.locations },
                ].map((panel) => (
                  <div key={panel.title} className="bg-white border border-[#E5E3DC] rounded-lg p-4 space-y-3">
                    <h4 className="text-xs font-semibold text-[#141413]">{panel.title}</h4>
                    <div className="space-y-2 text-xs">
                      {panel.rows.map((r) => (
                        <div key={r.name} className="flex justify-between">
                          <span className="text-[#5C5B57] truncate max-w-[70%]">{r.name}</span>
                          <span className="font-mono tabular-nums text-[#141413]">{r.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CUSTOMERS */}
          {section === 'customers' && customersData && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-4">
                  <p className="text-xs text-[#5C5B57]">Total Customers</p>
                  <p className="text-xl font-mono font-semibold tabular-nums mt-1">
                    {customersData.summary.totalCustomers}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-4">
                  <p className="text-xs text-[#5C5B57]">New Customers</p>
                  <p className="text-xl font-mono font-semibold tabular-nums mt-1">
                    {customersData.summary.newCustomers}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-4">
                  <p className="text-xs text-[#5C5B57]">Returning Customers</p>
                  <p className="text-xl font-mono font-semibold tabular-nums mt-1">
                    {customersData.summary.returningCustomers}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-4">
                  <p className="text-xs text-[#5C5B57]">Incoming Orders</p>
                  <p className="text-xl font-mono font-semibold tabular-nums text-[#B68D40] mt-1">
                    {customersData.summary.incomingOrders}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DC] rounded-lg p-4">
                  <p className="text-xs text-[#5C5B57]">Outgoing Fulfilled</p>
                  <p className="text-xl font-mono font-semibold tabular-nums text-[#16A34A] mt-1">
                    {customersData.summary.outgoingOrders}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E5E3DC] rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F6F2] border-b border-[#E5E3DC] text-[#5C5B57]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Customer</th>
                      <th className="py-3 px-4 font-medium">Type</th>
                      <th className="py-3 px-4 font-medium">Channel</th>
                      <th className="py-3 px-4 font-medium text-right">Orders</th>
                      <th className="py-3 px-4 font-medium text-right">Lifetime Spend</th>
                      <th className="py-3 px-4 font-medium text-right">History</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {customersData.customers.map((c) => (
                      <React.Fragment key={c.id}>
                        <tr className="hover:bg-[#FAFAF8]">
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#141413]">{c.name}</p>
                            <p className="text-[11px] text-[#6B6A65]">
                              {c.email} · {c.phone}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            {c.isReturning ? 'Returning' : 'New'}
                          </td>
                          <td className="py-3 px-4 uppercase font-mono text-[11px]">
                            {c.preferredChannel}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {c.ordersCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {formatInr(c.totalSpentInr)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCustomerId(expandedCustomerId === c.id ? null : c.id)
                              }
                              className="text-xs font-medium underline cursor-pointer"
                            >
                              {expandedCustomerId === c.id ? 'Hide' : 'View Orders'}
                            </button>
                          </td>
                        </tr>
                        {expandedCustomerId === c.id && (
                          <tr className="bg-[#FAFAF8]">
                            <td colSpan={6} className="px-6 py-4 space-y-2">
                              {c.orders.length === 0 ? (
                                <p className="text-xs text-[#6B6A65]">No orders recorded yet.</p>
                              ) : (
                                c.orders.map((ord) => (
                                  <div
                                    key={ord.id}
                                    className="flex justify-between text-xs border-b border-[#E5E3DC] pb-2 last:border-b-0"
                                  >
                                    <span className="font-mono">
                                      {ord.orderNumber} · {ord.orderStatus.toUpperCase()}
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {formatInr(ord.totalInr)}
                                    </span>
                                  </div>
                                ))
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PRODUCTS */}
          {section === 'products' && (
            <AdminProductsSection
              products={products}
              categories={categories}
              onRefresh={loadDashboardData}
            />
          )}

          {/* ORDERS */}
          {section === 'orders' && settings && (
            <AdminOrdersSection orders={orders} settings={settings} onRefresh={loadDashboardData} />
          )}

          {/* PAYMENTS */}
          {section === 'payments' && (
            <div className="bg-white border border-[#E5E3DC] rounded-lg overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F6F2] border-b border-[#E5E3DC] text-[#5C5B57]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Gateway / Method</th>
                    <th className="py-3 px-4 font-medium">Razorpay Ref</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {payments.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 px-4 font-mono">{tx.orderNumber}</td>
                      <td className="py-3 px-4">{tx.method}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#5C5B57]">
                        {tx.razorpayPaymentId || 'COD'}
                      </td>
                      <td className="py-3 px-4 uppercase font-mono text-[11px]">{tx.status}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatInr(tx.amountInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* COUPONS */}
          {section === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-[#E5E3DC] rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F6F2] border-b border-[#E5E3DC] text-[#5C5B57]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Code</th>
                      <th className="py-3 px-4 font-medium">Discount</th>
                      <th className="py-3 px-4 font-medium text-right">Min Spend</th>
                      <th className="py-3 px-4 font-medium text-right">Used</th>
                      <th className="py-3 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {coupons.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 px-4 font-mono font-semibold">{c.code}</td>
                        <td className="py-3 px-4 font-mono">
                          {c.type === 'percent' ? `${c.value}%` : formatInr(c.value)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatInr(c.minOrderInr)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {c.usedCount}/{c.usageLimit}
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/coupons/${c.id}`, {
                                method: 'PATCH',
                                authScope: 'admin',
                                body: JSON.stringify({ active: !c.active }),
                              });
                              await loadDashboardData();
                            }}
                            className="underline cursor-pointer"
                          >
                            {c.active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/coupons/${c.id}`, {
                                method: 'DELETE',
                                authScope: 'admin',
                              });
                              await loadDashboardData();
                            }}
                            className="text-red-700 underline cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form
                onSubmit={handleCreateCoupon}
                className="lg:col-span-5 bg-white border border-[#E5E3DC] rounded-lg p-5 space-y-3"
              >
                <h3 className="text-sm font-semibold text-[#141413] flex items-center gap-1.5">
                  <Tag className="w-4 h-4" /> Create Coupon
                </h3>
                <input
                  required
                  placeholder="Code (e.g. FESTIVE15)"
                  value={newCoupon.code}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-[#DDDAD0] rounded uppercase"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newCoupon.type}
                    onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#DDDAD0] rounded bg-white"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="flat">Flat (INR)</option>
                  </select>
                  <input
                    type="number"
                    value={newCoupon.value}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, value: Number(e.target.value) })
                    }
                    className="px-3 py-2 text-xs font-mono border border-[#DDDAD0] rounded"
                  />
                </div>
                <input
                  type="number"
                  placeholder="Minimum Order (INR)"
                  value={newCoupon.minOrderInr}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, minOrderInr: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-[#DDDAD0] rounded"
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-[#141413] text-white text-xs font-medium rounded cursor-pointer"
                >
                  Save Coupon
                </button>
              </form>
            </div>
          )}

          {/* CATEGORIES */}
          {section === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-[#E5E3DC] rounded-lg divide-y divide-[#EFECE6]">
                {categories.map((cat) => (
                  <div key={cat.id} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#141413]">{cat.name}</p>
                      <p className="text-[#5C5B57]">{cat.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/categories/${cat.id}`, {
                          method: 'DELETE',
                          authScope: 'admin',
                        });
                        await loadDashboardData();
                      }}
                      className="text-red-700 underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <form
                onSubmit={handleCreateCategory}
                className="lg:col-span-5 bg-white border border-[#E5E3DC] rounded-lg p-5 space-y-3"
              >
                <h3 className="text-sm font-semibold text-[#141413]">Add Category</h3>
                <input
                  required
                  placeholder="Category Name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
                />
                <input
                  placeholder="Short Description"
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-[#141413] text-white text-xs font-medium rounded cursor-pointer"
                >
                  Create Category
                </button>
              </form>
            </div>
          )}

          {/* NOTIFICATION LOGS */}
          {section === 'notifications' && (
            <div className="bg-white border border-[#E5E3DC] rounded-lg overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F6F2] border-b border-[#E5E3DC] text-[#5C5B57]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Channel</th>
                    <th className="py-3 px-4 font-medium">Recipient</th>
                    <th className="py-3 px-4 font-medium">Template</th>
                    <th className="py-3 px-4 font-medium">Message Preview</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {notifications.map((n) => (
                    <tr key={n.id}>
                      <td className="py-3 px-4 font-mono">{n.orderNumber}</td>
                      <td className="py-3 px-4 uppercase font-mono text-[11px]">{n.channel}</td>
                      <td className="py-3 px-4 font-mono text-[11px]">{n.recipient}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#5C5B57]">
                        {n.templateName}
                      </td>
                      <td className="py-3 px-4 max-w-md truncate text-[#3D3C38]">{n.previewText}</td>
                      <td className="py-3 px-4 uppercase font-mono text-[11px] text-[#16A34A]">
                        {n.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* SETTINGS & STAFF */}
          {section === 'settings' && settings && authStatus.admin && (
            <AdminSettingsAndStaffSection
              settings={settings}
              staff={staff}
              currentAdminRole={authStatus.admin.role}
              onRefresh={loadDashboardData}
            />
          )}
        </main>
      </div>
    </div>
  );
};
