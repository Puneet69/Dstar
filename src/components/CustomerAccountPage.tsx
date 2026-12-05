import React, { useState } from 'react';
import { Download, Heart, LogOut, MapPin, Package, Plus, Trash2, User as UserIcon } from 'lucide-react';
import type {
  CustomerUser,
  NotificationChannel,
  Order,
  Product,
  ShippingAddress,
  StoreSettings,
} from '../types.ts';
import { apiFetch, formatInr, setCustomerToken } from '../lib/api.ts';
import { downloadOrderInvoicePdf } from '../lib/invoicePdf.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CustomerAccountPageProps {
  customer: CustomerUser | null;
  addresses: ShippingAddress[];
  orders: Order[];
  wishlistIds: string[];
  products: Product[];
  settings: StoreSettings;
  onAuthSuccess: () => Promise<void>;
  onLogout: () => Promise<void>;
  onNavigate: (path: string) => void;
  onToggleWishlist: (productId: string) => void;
}

export const CustomerAccountPage: React.FC<CustomerAccountPageProps> = ({
  customer,
  addresses,
  orders,
  wishlistIds,
  products,
  settings,
  onAuthSuccess,
  onLogout,
  onNavigate,
  onToggleWishlist,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'otp'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'orders' | 'addresses' | 'wishlist' | 'profile'>('orders');

  // Address form
  const [addrForm, setAddrForm] = useState({
    fullName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: 'Karnataka',
    pincode: '',
  });
  const [profileChannel, setProfileChannel] = useState<NotificationChannel>(
    customer?.preferredChannel || 'both'
  );
  const [profileSaved, setProfileSaved] = useState('');

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setCustomerToken(res.token);
      await onAuthSuccess();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password }),
      });
      setCustomerToken(res.token);
      await onAuthSuccess();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const res = await apiFetch<{ sent: boolean; previewOtp?: string }>('/api/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setOtpRequested(true);
      setPreviewOtp(res.previewOtp || null);
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string }>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email, code: otpCode }),
      });
      setCustomerToken(res.token);
      await onAuthSuccess();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!customer) {
    return (
      <div className="max-w-[460px] mx-auto px-4 py-14">
        <div className="border border-[#E5E3DC] bg-white rounded-xl p-7 space-y-6">
          <div>
            <h1 className="text-2xl font-semibold text-[#141413]">Customer Account</h1>
            <p className="text-xs text-[#5C5B57] mt-1">
              Access your saved addresses, GST invoices, wishlist, and order history.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3F1EA] rounded-md text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`py-2 rounded cursor-pointer ${
                authMode === 'login' ? 'bg-white text-[#141413] shadow-sm' : 'text-[#5C5B57]'
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('otp');
                setAuthError('');
              }}
              className={`py-2 rounded cursor-pointer ${
                authMode === 'otp' ? 'bg-white text-[#141413] shadow-sm' : 'text-[#5C5B57]'
              }`}
            >
              Email OTP
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthError('');
              }}
              className={`py-2 rounded cursor-pointer ${
                authMode === 'signup' ? 'bg-white text-[#141413] shadow-sm' : 'text-[#5C5B57]'
              }`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800">
              {authError}
            </div>
          )}

          {authMode === 'login' && (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">Password</label>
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
                disabled={busy}
                className="w-full py-2.5 bg-[#141413] text-white text-sm font-medium rounded-md cursor-pointer"
              >
                {busy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {authMode === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">
                  Mobile Number
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="+91 98..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">
                  Password (min 6 chars)
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 bg-[#141413] text-white text-sm font-medium rounded-md cursor-pointer"
              >
                {busy ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          {authMode === 'otp' && (
            <form onSubmit={otpRequested ? handleVerifyOtp : handleRequestOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#3D3C38] mb-1">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md"
                  placeholder="aarav.mehta@example.in"
                />
              </div>
              {otpRequested && (
                <div>
                  <label className="block text-xs font-medium text-[#3D3C38] mb-1">
                    6-Digit OTP Code
                  </label>
                  <input
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#DDDAD0] rounded-md"
                    placeholder="123456"
                  />
                  {previewOtp && (
                    <p className="text-xs font-mono text-[#B68D40] mt-1.5">
                      Preview OTP (SMTP not set): {previewOtp}
                    </p>
                  )}
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 bg-[#141413] text-white text-sm font-medium rounded-md cursor-pointer"
              >
                {otpRequested ? 'Verify & Sign In' : 'Send 6-Digit OTP'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/account/addresses', {
      method: 'POST',
      body: JSON.stringify({ ...addrForm, isDefault: addresses.length === 0 }),
    });
    setAddrForm({ fullName: '', phone: '', line1: '', line2: '', city: '', state: 'Karnataka', pincode: '' });
    await onAuthSuccess();
  };

  const handleDeleteAddress = async (id: string) => {
    await apiFetch(`/api/account/addresses/${id}`, { method: 'DELETE' });
    await onAuthSuccess();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify({ preferredChannel: profileChannel }),
    });
    setProfileSaved('Notification preferences updated.');
    await onAuthSuccess();
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E3DC] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#141413]">Welcome, {customer.name}</h1>
          <p className="text-xs text-[#5C5B57] mt-0.5">{customer.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#DDDAD0] rounded-md hover:bg-[#F3F1EA] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
          { id: 'addresses', label: `Saved Addresses (${addresses.length})`, icon: MapPin },
          { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
          { id: 'profile', label: 'Notification Preferences', icon: UserIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#141413] text-white'
                  : 'bg-[#F3F1EA] text-[#5C5B57] hover:text-[#141413]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <p className="text-sm text-[#5C5B57]">No orders placed yet.</p>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="border border-[#E5E3DC] bg-white rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-mono font-semibold text-[#141413]">
                      {ord.orderNumber}
                    </p>
                    <p className="text-xs text-[#5C5B57]">
                      {new Date(ord.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}{' '}
                      · Status: <span className="capitalize font-medium">{ord.orderStatus}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-mono font-semibold tabular-nums">
                      {formatInr(ord.totalInr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadOrderInvoicePdf(ord, settings)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#141413] rounded hover:bg-[#141413] hover:text-white cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Invoice
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'addresses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="border border-[#E5E3DC] bg-white rounded-lg p-4 flex justify-between items-start text-xs"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-[#141413]">{addr.fullName}</p>
                  <p className="text-[#5C5B57]">{addr.line1}</p>
                  <p className="text-[#5C5B57]">
                    {addr.city}, {addr.state} - {addr.pincode}
                  </p>
                  <p className="font-mono text-[#5C5B57]">{addr.phone}</p>
                </div>
                {addr.id && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id!)}
                    className="p-1.5 text-[#8A8983] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="border border-[#E5E3DC] bg-white rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#141413] flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add New Address
            </h3>
            <input
              required
              placeholder="Full Name"
              value={addrForm.fullName}
              onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
            />
            <input
              required
              placeholder="Phone"
              value={addrForm.phone}
              onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
            />
            <input
              required
              placeholder="Address Line 1"
              value={addrForm.line1}
              onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                placeholder="City"
                value={addrForm.city}
                onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                className="px-3 py-2 text-xs border border-[#DDDAD0] rounded"
              />
              <input
                required
                placeholder="State"
                value={addrForm.state}
                onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                className="px-3 py-2 text-xs border border-[#DDDAD0] rounded"
              />
              <input
                required
                pattern="\d{6}"
                placeholder="PIN Code"
                value={addrForm.pincode}
                onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                className="px-3 py-2 text-xs font-mono border border-[#DDDAD0] rounded"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 bg-[#141413] text-white text-xs font-medium rounded cursor-pointer"
            >
              Save Address
            </button>
          </form>
        </div>
      )}

      {activeTab === 'wishlist' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {wishlistProducts.length === 0 ? (
            <p className="text-sm text-[#5C5B57] col-span-full">Your wishlist is empty.</p>
          ) : (
            wishlistProducts.map((p) => (
              <div key={p.id} className="border border-[#E5E3DC] bg-white rounded-lg overflow-hidden">
                <div
                  className="aspect-[4/3] cursor-pointer"
                  onClick={() => onNavigate(`/product/${p.slug}`)}
                >
                  <ProductVisual product={p} />
                </div>
                <div className="p-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-[#141413] truncate">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(p.id)}
                    className="text-xs text-red-700 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-md border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#141413]">
            Preferred Order Notification Channel
          </h3>
          <select
            value={profileChannel}
            onChange={(e) => setProfileChannel(e.target.value as NotificationChannel)}
            className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md bg-white"
          >
            <option value="both">WhatsApp + Email (PDF Invoice)</option>
            <option value="whatsapp">WhatsApp Business Alerts Only</option>
            <option value="email">Email Alerts &amp; PDF Only</option>
          </select>
          {profileSaved && <p className="text-xs text-[#16A34A]">{profileSaved}</p>}
          <button
            type="submit"
            className="px-5 py-2 bg-[#141413] text-white text-xs font-medium rounded-md cursor-pointer"
          >
            Save Preference
          </button>
        </form>
      )}
    </div>
  );
};
