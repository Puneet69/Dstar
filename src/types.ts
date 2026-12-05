export type NotificationChannel = 'whatsapp' | 'email' | 'both';
export type OrderStatus =
  | 'placed'
  | 'paid'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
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
  variants: ProductVariant[];
  images: ProductImage[];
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
  whatsappEnabled?: boolean;
  emailEnabled?: boolean;
  whatsappOrderTemplate?: string;
  whatsappStatusTemplate?: string;
  emailOrderSubject?: string;
  razorpayKeyId?: string | null;
}

export interface CartItem {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

export interface ShippingAddress {
  id?: string;
  fullName: string;
  phone: string;
  email?: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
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
  shippingAddress: ShippingAddress & { email: string };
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
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  orderStatus: OrderStatus;
  trackingNumber: string;
  courierName: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  preferredChannel: NotificationChannel;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface CustomerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  preferredChannel: NotificationChannel;
  createdAt?: string;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'staff';
  active?: boolean;
  createdAt?: string;
}
