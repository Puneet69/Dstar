import React, { useState } from 'react';
import { Download, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import type { AdminUserSummary, Category, Order, Product, StoreSettings } from '../types.ts';
import { apiFetch, formatInr } from '../lib/api.ts';
import { downloadOrderInvoicePdf } from '../lib/invoicePdf.ts';

interface ProductsSectionProps {
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}

export const AdminProductsSection: React.FC<ProductsSectionProps> = ({
  products,
  categories,
  onRefresh,
}) => {
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'name,categorySlug,sku,size,color,priceInr,discountPriceInr,stock,gstRate,status,description\nBrushed Brass Pen,home-lighting,DST-PEN-01,Standard,Brass,2490,2190,25,18,published,Machined solid brass rollerball pen'
  );
  const [msg, setMsg] = useState('');

  // Form fields for product create/edit
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [description, setDescription] = useState('');
  const [gstRate, setGstRate] = useState(18);
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [imageUrlsText, setImageUrlsText] = useState('');
  const [variants, setVariants] = useState<
    Array<{
      id?: string;
      sku: string;
      size: string;
      color: string;
      colorHex: string;
      priceInr: number;
      discountPriceInr: number | null;
      stock: number;
    }>
  >([
    {
      sku: 'DST-NEW-01',
      size: 'Standard',
      color: 'Charcoal',
      colorHex: '#18181B',
      priceInr: 2990,
      discountPriceInr: null,
      stock: 15,
    },
  ]);

  const openCreate = () => {
    setEditing({});
    setName('');
    setCategoryId(categories[0]?.id || '');
    setDescription('');
    setGstRate(18);
    setStatus('published');
    setImageUrlsText('');
    setVariants([
      {
        sku: `DST-${Date.now().toString().slice(-4)}`,
        size: 'Standard',
        color: 'Charcoal',
        colorHex: '#18181B',
        priceInr: 2990,
        discountPriceInr: null,
        stock: 15,
      },
    ]);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCategoryId(p.categoryId);
    setDescription(p.description);
    setGstRate(p.gstRate);
    setStatus(p.status);
    setImageUrlsText(p.images.map((i) => i.url).join('\n'));
    setVariants(
      p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        color: v.color,
        colorHex: v.colorHex,
        priceInr: v.priceInr,
        discountPriceInr: v.discountPriceInr,
        stock: v.stock,
      }))
    );
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const imageUrls = imageUrlsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name,
      categoryId,
      description,
      gstRate: Number(gstRate),
      status,
      variants,
      imageUrls,
    };

    if (editing?.id) {
      await apiFetch(`/api/admin/products/${editing.id}`, {
        method: 'PUT',
        authScope: 'admin',
        body: JSON.stringify(payload),
      });
      setMsg('Product updated.');
    } else {
      await apiFetch('/api/admin/products', {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify(payload),
      });
      setMsg('Product created.');
    }
    setEditing(null);
    await onRefresh();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE', authScope: 'admin' });
    setMsg('Product deleted.');
    await onRefresh();
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ importedCount: number }>('/api/admin/products/import-csv', {
      method: 'POST',
      authScope: 'admin',
      body: JSON.stringify({ csv: csvText }),
    });
    setMsg(`Imported ${res.importedCount} product(s) from CSV.`);
    setCsvOpen(false);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#141413]">Product Catalog</h2>
          <p className="text-xs text-[#5C5B57]">{products.length} total SKUs configured</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCsvOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DDDAD0] bg-white rounded-md hover:bg-[#F3F1EA] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Bulk CSV Import
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#141413] text-white rounded-md hover:bg-[#2A2A28] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Product
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 text-xs bg-[#F3F1EA] border border-[#DDDAD0] rounded-md text-[#141413]">
          {msg}
        </div>
      )}

      {csvOpen && (
        <form onSubmit={handleImportCsv} className="border border-[#E5E3DC] bg-white rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#141413]">Bulk CSV Import</h3>
            <span className="text-[11px] font-mono text-[#5C5B57]">
              Columns: name,categorySlug,sku,size,color,priceInr,discountPriceInr,stock,gstRate,status,description
            </span>
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3 text-xs font-mono border border-[#DDDAD0] rounded bg-[#FAFAF8]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCsvOpen(false)}
              className="px-3 py-1.5 text-xs border border-[#DDDAD0] rounded cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs bg-[#141413] text-white rounded cursor-pointer"
            >
              Import Rows
            </button>
          </div>
        </form>
      )}

      {editing && (
        <form onSubmit={handleSaveProduct} className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#141413]">
            {editing.id ? `Edit: ${editing.name}` : 'Create New Product'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium mb-1">Product Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">GST %</label>
                <input
                  type="number"
                  value={gstRate}
                  onChange={(e) => setGstRate(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono border border-[#DDDAD0] rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                  className="w-full px-2 py-2 text-xs border border-[#DDDAD0] rounded bg-white"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Image URLs (one per line, Cloudinary / S3 / studio asset path)
            </label>
            <textarea
              rows={2}
              value={imageUrlsText}
              onChange={(e) => setImageUrlsText(e.target.value)}
              placeholder="/src/assets/images/..."
              className="w-full px-3 py-2 text-xs font-mono border border-[#DDDAD0] rounded"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">Variants (Size, Color, INR Price, Stock)</label>
              <button
                type="button"
                onClick={() =>
                  setVariants((prev) => [
                    ...prev,
                    {
                      sku: `DST-${Date.now().toString().slice(-4)}`,
                      size: 'L',
                      color: 'Obsidian',
                      colorHex: '#18181B',
                      priceInr: 2990,
                      discountPriceInr: null,
                      stock: 10,
                    },
                  ])
                }
                className="text-xs font-medium text-[#B68D40] cursor-pointer"
              >
                + Add Variant
              </button>
            </div>
            {variants.map((v, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
                <input
                  value={v.sku}
                  onChange={(e) => {
                    const copy = [...variants];
                    copy[idx].sku = e.target.value;
                    setVariants(copy);
                  }}
                  placeholder="SKU"
                  className="px-2 py-1.5 text-xs font-mono border border-[#DDDAD0] rounded"
                />
                <input
                  value={v.size}
                  onChange={(e) => {
                    const copy = [...variants];
                    copy[idx].size = e.target.value;
                    setVariants(copy);
                  }}
                  placeholder="Size"
                  className="px-2 py-1.5 text-xs border border-[#DDDAD0] rounded"
                />
                <input
                  value={v.color}
                  onChange={(e) => {
                    const copy = [...variants];
                    copy[idx].color = e.target.value;
                    setVariants(copy);
                  }}
                  placeholder="Color"
                  className="px-2 py-1.5 text-xs border border-[#DDDAD0] rounded"
                />
                <input
                  type="number"
                  value={v.priceInr}
                  onChange={(e) => {
                    const copy = [...variants];
                    copy[idx].priceInr = Number(e.target.value);
                    setVariants(copy);
                  }}
                  placeholder="MRP INR"
                  className="px-2 py-1.5 text-xs font-mono border border-[#DDDAD0] rounded"
                />
                <input
                  type="number"
                  value={v.discountPriceInr ?? ''}
                  onChange={(e) => {
                    const copy = [...variants];
                    copy[idx].discountPriceInr = e.target.value ? Number(e.target.value) : null;
                    setVariants(copy);
                  }}
                  placeholder="Sale INR"
                  className="px-2 py-1.5 text-xs font-mono border border-[#DDDAD0] rounded"
                />
                <input
                  type="number"
                  value={v.stock}
                  onChange={(e) => {
                    const copy = [...variants];
                    copy[idx].stock = Number(e.target.value);
                    setVariants(copy);
                  }}
                  placeholder="Stock"
                  className="px-2 py-1.5 text-xs font-mono border border-[#DDDAD0] rounded"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 text-xs border border-[#DDDAD0] rounded cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-medium bg-[#141413] text-white rounded cursor-pointer"
            >
              Save Product
            </button>
          </div>
        </form>
      )}

      <div className="border border-[#E5E3DC] bg-white rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F6F2] border-b border-[#E5E3DC] text-[#5C5B57]">
            <tr>
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Variants</th>
              <th className="py-3 px-4 font-medium text-right">Price (INR)</th>
              <th className="py-3 px-4 font-medium text-right">Stock</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE6]">
            {products.map((p) => {
              const firstV = p.variants[0];
              const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
              return (
                <tr key={p.id} className="hover:bg-[#FAFAF8]">
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#141413]">{p.name}</p>
                    <p className="text-[11px] font-mono text-[#6B6A65]">{firstV?.sku}</p>
                  </td>
                  <td className="py-3 px-4 capitalize">
                    <span
                      className={
                        p.status === 'published' ? 'text-[#16A34A] font-medium' : 'text-[#D97706]'
                      }
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {p.variants.length}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {firstV ? formatInr(firstV.discountPriceInr ?? firstV.priceInr) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{totalStock}</td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="text-xs font-medium text-[#141413] underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="text-xs text-red-700 hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface OrdersSectionProps {
  orders: Order[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

export const AdminOrdersSection: React.FC<OrdersSectionProps> = ({
  orders,
  settings,
  onRefresh,
}) => {
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [courierName, setCourierName] = useState('');
  const [notice, setNotice] = useState('');

  const filtered = orders.filter((o) => statusFilter === 'all' || o.orderStatus === statusFilter);

  const openManage = (o: Order) => {
    setSelectedOrder(o);
    setNextStatus(o.orderStatus);
    setTrackingNumber(o.trackingNumber || '');
    setCourierName(o.courierName || 'BlueDart Express');
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    await apiFetch(`/api/admin/orders/${selectedOrder.id}/status`, {
      method: 'PATCH',
      authScope: 'admin',
      body: JSON.stringify({
        orderStatus: nextStatus,
        trackingNumber,
        courierName,
      }),
    });
    setNotice(`Order ${selectedOrder.orderNumber} updated to ${nextStatus.toUpperCase()} and customer notified.`);
    setSelectedOrder(null);
    await onRefresh();
  };

  const handleRefund = async (o: Order) => {
    await apiFetch(`/api/admin/orders/${o.id}/refund`, {
      method: 'POST',
      authScope: 'admin',
      body: JSON.stringify({}),
    });
    setNotice(`Refund processed for ${o.orderNumber} and inventory restored.`);
    setSelectedOrder(null);
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#141413]">Orders &amp; Fulfillment</h2>
          <p className="text-xs text-[#5C5B57]">
            Update order stages, assign courier tracking, download GST invoices, or issue refunds.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-[#DDDAD0] rounded-md bg-white"
        >
          <option value="all">All Statuses ({orders.length})</option>
          {['placed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'].map(
            (st) => (
              <option key={st} value={st}>
                {st.toUpperCase()}
              </option>
            )
          )}
        </select>
      </div>

      {notice && (
        <div className="p-3 rounded-md bg-[#F3F1EA] border border-[#DDDAD0] text-xs text-[#141413]">
          {notice}
        </div>
      )}

      {selectedOrder && (
        <form
          onSubmit={handleUpdateOrder}
          className="border border-[#E5E3DC] bg-white rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E5E3DC] pb-3">
            <h3 className="text-sm font-semibold text-[#141413]">
              Manage Order {selectedOrder.orderNumber} ({selectedOrder.shippingAddress.fullName})
            </h3>
            {selectedOrder.paymentStatus === 'paid' && (
              <button
                type="button"
                onClick={() => handleRefund(selectedOrder)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded hover:bg-red-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refund via Razorpay
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Order Status</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded bg-white"
              >
                {['placed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled'].map((s) => (
                  <option key={s} value={s}>
                    {s.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Courier Name</label>
              <input
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
                placeholder="BlueDart Express"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tracking Number</label>
              <input
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-[#DDDAD0] rounded"
                placeholder="AWB123456789"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="px-3 py-1.5 text-xs border border-[#DDDAD0] rounded cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium bg-[#141413] text-white rounded cursor-pointer"
            >
              Save &amp; Notify Customer
            </button>
          </div>
        </form>
      )}

      <div className="border border-[#E5E3DC] bg-white rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F6F2] border-b border-[#E5E3DC] text-[#5C5B57]">
            <tr>
              <th className="py-3 px-4 font-medium">Order</th>
              <th className="py-3 px-4 font-medium">Customer</th>
              <th className="py-3 px-4 font-medium">Payment</th>
              <th className="py-3 px-4 font-medium">Fulfillment</th>
              <th className="py-3 px-4 font-medium text-right">Total</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE6]">
            {filtered.map((o) => (
              <tr key={o.id} className="hover:bg-[#FAFAF8]">
                <td className="py-3 px-4">
                  <p className="font-mono font-medium text-[#141413]">{o.orderNumber}</p>
                  <p className="text-[11px] text-[#6B6A65]">
                    {new Date(o.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </td>
                <td className="py-3 px-4">
                  <p className="text-[#141413]">{o.shippingAddress.fullName}</p>
                  <p className="text-[11px] text-[#6B6A65]">{o.shippingAddress.city}</p>
                </td>
                <td className="py-3 px-4 uppercase">
                  <span className="font-mono text-[11px]">
                    {o.paymentMethod} · {o.paymentStatus}
                  </span>
                </td>
                <td className="py-3 px-4 capitalize font-medium">{o.orderStatus}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {formatInr(o.totalInr)}
                </td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openManage(o)}
                    className="text-xs font-medium text-[#141413] underline cursor-pointer"
                  >
                    Manage
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadOrderInvoicePdf(o, settings)}
                    className="inline-flex items-center gap-1 text-xs text-[#B68D40] hover:underline cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface SettingsAndStaffProps {
  settings: StoreSettings;
  staff: AdminUserSummary[];
  currentAdminRole: 'owner' | 'staff';
  onRefresh: () => Promise<void>;
}

export const AdminSettingsAndStaffSection: React.FC<SettingsAndStaffProps> = ({
  settings,
  staff,
  currentAdminRole,
  onRefresh,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [savedMsg, setSavedMsg] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'staff' | 'owner'>('staff');
  const [staffError, setStaffError] = useState('');

  const isOwner = currentAdminRole === 'owner';

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    await apiFetch('/api/admin/settings', {
      method: 'PUT',
      authScope: 'admin',
      body: JSON.stringify(form),
    });
    setSavedMsg('Store settings saved.');
    await onRefresh();
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError('');
    try {
      await apiFetch('/api/admin/staff', {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({
          name: staffName,
          email: staffEmail,
          password: staffPassword,
          role: staffRole,
        }),
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      await onRefresh();
    } catch (err) {
      setStaffError((err as Error).message);
    }
  };

  const handleRemoveStaff = async (id: string) => {
    await apiFetch(`/api/admin/staff/${id}`, { method: 'DELETE', authScope: 'admin' });
    await onRefresh();
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSaveSettings}
        className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#E5E3DC] pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#141413]">Store &amp; GST Configuration</h2>
            <p className="text-xs text-[#5C5B57]">
              {isOwner
                ? 'Configure GSTIN, shipping thresholds, Razorpay/COD toggles, and notification templates.'
                : 'Read-only view (Owner role required to edit store settings).'}
            </p>
          </div>
          {isOwner && (
            <button
              type="submit"
              className="px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-md cursor-pointer"
            >
              Save Settings
            </button>
          )}
        </div>

        {savedMsg && <p className="text-xs text-[#16A34A]">{savedMsg}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Store Name</label>
            <input
              disabled={!isOwner}
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full px-3 py-2 border border-[#DDDAD0] rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Legal Entity Name</label>
            <input
              disabled={!isOwner}
              value={form.legalName}
              onChange={(e) => setForm({ ...form, legalName: e.target.value })}
              className="w-full px-3 py-2 border border-[#DDDAD0] rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">GSTIN</label>
            <input
              disabled={!isOwner}
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              className="w-full px-3 py-2 font-mono border border-[#DDDAD0] rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Free Shipping Above (INR)</label>
            <input
              disabled={!isOwner}
              type="number"
              value={form.freeShippingThresholdInr}
              onChange={(e) =>
                setForm({ ...form, freeShippingThresholdInr: Number(e.target.value) })
              }
              className="w-full px-3 py-2 font-mono border border-[#DDDAD0] rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Flat Shipping Fee (INR)</label>
            <input
              disabled={!isOwner}
              type="number"
              value={form.flatShippingInr}
              onChange={(e) => setForm({ ...form, flatShippingInr: Number(e.target.value) })}
              className="w-full px-3 py-2 font-mono border border-[#DDDAD0] rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Origin State (GST CGST/SGST)</label>
            <input
              disabled={!isOwner}
              value={form.stateName}
              onChange={(e) => setForm({ ...form, stateName: e.target.value })}
              className="w-full px-3 py-2 border border-[#DDDAD0] rounded"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              disabled={!isOwner}
              type="checkbox"
              checked={form.razorpayEnabled}
              onChange={(e) => setForm({ ...form, razorpayEnabled: e.target.checked })}
            />
            <span>Razorpay Online</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              disabled={!isOwner}
              type="checkbox"
              checked={form.codEnabled}
              onChange={(e) => setForm({ ...form, codEnabled: e.target.checked })}
            />
            <span>Cash on Delivery (COD)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              disabled={!isOwner}
              type="checkbox"
              checked={Boolean(form.whatsappEnabled)}
              onChange={(e) => setForm({ ...form, whatsappEnabled: e.target.checked })}
            />
            <span>WhatsApp Cloud Alerts</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              disabled={!isOwner}
              type="checkbox"
              checked={Boolean(form.emailEnabled)}
              onChange={(e) => setForm({ ...form, emailEnabled: e.target.checked })}
            />
            <span>Email Invoice Alerts</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
          <div>
            <label className="block font-medium mb-1">WhatsApp Order Template</label>
            <input
              disabled={!isOwner}
              value={form.whatsappOrderTemplate || ''}
              onChange={(e) => setForm({ ...form, whatsappOrderTemplate: e.target.value })}
              className="w-full px-3 py-2 font-mono border border-[#DDDAD0] rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">WhatsApp Status Template</label>
            <input
              disabled={!isOwner}
              value={form.whatsappStatusTemplate || ''}
              onChange={(e) => setForm({ ...form, whatsappStatusTemplate: e.target.value })}
              className="w-full px-3 py-2 font-mono border border-[#DDDAD0] rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Email Invoice Subject</label>
            <input
              disabled={!isOwner}
              value={form.emailOrderSubject || ''}
              onChange={(e) => setForm({ ...form, emailOrderSubject: e.target.value })}
              className="w-full px-3 py-2 border border-[#DDDAD0] rounded"
            />
          </div>
        </div>
      </form>

      {/* Staff Management (RBAC: Owner & Staff) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#141413]">Team &amp; Role Access</h3>
          <div className="divide-y divide-[#EFECE6] text-xs">
            {staff.map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-[#141413]">{m.name}</p>
                  <p className="text-[#5C5B57]">{m.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono uppercase text-[11px] text-[#B68D40]">{m.role}</span>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStaff(m.id)}
                      className="text-[#8A8983] hover:text-red-700 cursor-pointer"
                      aria-label={`Remove ${m.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {isOwner && (
          <form
            onSubmit={handleAddStaff}
            className="lg:col-span-5 border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-3"
          >
            <h3 className="text-sm font-semibold text-[#141413]">Add Staff Member</h3>
            {staffError && <p className="text-xs text-red-700">{staffError}</p>}
            <input
              required
              placeholder="Full Name"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
            />
            <input
              required
              type="email"
              placeholder="Staff Email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
            />
            <input
              required
              minLength={8}
              type="password"
              placeholder="Password (min 8 chars)"
              value={staffPassword}
              onChange={(e) => setStaffPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded"
            />
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as 'staff' | 'owner')}
              className="w-full px-3 py-2 text-xs border border-[#DDDAD0] rounded bg-white"
            >
              <option value="staff">Staff (Orders, Products, Customers)</option>
              <option value="owner">Owner (Full Access + Settings &amp; Staff)</option>
            </select>
            <button
              type="submit"
              className="w-full py-2 bg-[#141413] text-white text-xs font-medium rounded cursor-pointer"
            >
              Create Account
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
