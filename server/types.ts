export type NotificationChannel = 'whatsapp' | 'email' | 'both';
export type AdminRole = 'owner' | 'staff';
export type OrderStatus =
  | 'placed'
  | 'paid'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type PaymentMethod = 'razorpay' | 'cod';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  preferredChannel: NotificationChannel;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
}

export interface Address {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  description: string;
  specs: string[];
  status: 'published' | 'draft';
  gstRate: number;
  featured: boolean;
  createdAt: string;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  priceInr: number;
  discountPriceInr: number | null;
  stock: number;
}

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  altText: string;
  sortOrder: number;
}

export interface CartItemRecord {
  id: string;
  productId: string;
  variantId: string;
  quantity: number;
}

export interface Cart {
  id: string;
  sessionKey: string;
  userId: string | null;
  items: CartItemRecord[];
  updatedAt: string;
}

export interface ShippingAddressSnapshot {
  fullName: string;
  phone: string;
  email: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  productName: string;
  sku: string;
  variantLabel: string;
  quantity: number;
  unitPriceInr: number;
  gstRate: number;
  lineTotalInr: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  guestEmail: string;
  guestPhone: string;
  shippingAddress: ShippingAddressSnapshot;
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
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  trackingNumber: string;
  courierName: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  preferredChannel: NotificationChannel;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  provider: PaymentMethod;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  razorpaySignature: string | null;
  method: string;
  amountInr: number;
  status: PaymentStatus;
  webhookEventId: string | null;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrderInr: number;
  maxDiscountInr: number | null;
  usageLimit: number;
  usedCount: number;
  active: boolean;
  expiresAt: string;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
}

export interface NotificationLog {
  id: string;
  orderId: string;
  orderNumber: string;
  channel: 'whatsapp' | 'email';
  recipient: string;
  templateName: string;
  status: 'sent' | 'queued' | 'failed';
  providerMessageId: string;
  previewText: string;
  createdAt: string;
}

export interface PageView {
  id: string;
  sessionId: string;
  path: string;
  title: string;
  referrer: string;
  source: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet';
  city: string;
  country: string;
  createdAt: string;
}

export interface VisitorSession {
  id: string;
  visitorId: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet';
  source: string;
  city: string;
  lastSeenAt: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  legalName: string;
  gstin: string;
  registeredAddress: string;
  stateName: string;
  supportEmail: string;
  supportPhone: string;
  freeShippingThresholdInr: number;
  flatShippingInr: number;
  razorpayEnabled: boolean;
  codEnabled: boolean;
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  whatsappOrderTemplate: string;
  whatsappStatusTemplate: string;
  emailOrderSubject: string;
}

export interface DatabaseSchema {
  users: User[];
  adminUsers: AdminUser[];
  addresses: Address[];
  categories: Category[];
  products: Product[];
  productVariants: ProductVariant[];
  productImages: ProductImage[];
  carts: Cart[];
  orders: Order[];
  orderItems: OrderItem[];
  payments: PaymentRecord[];
  coupons: Coupon[];
  wishlists: WishlistItem[];
  notificationLogs: NotificationLog[];
  pageViews: PageView[];
  sessions: VisitorSession[];
  storeSettings: StoreSettings;
}
