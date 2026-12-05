-- DSTAR PostgreSQL Production Schema (19 Tables + Relationships + Indexes)
-- Compatible with PostgreSQL 15+ and Alembic migrations

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(24),
  password_hash TEXT NOT NULL,
  preferred_channel VARCHAR(16) NOT NULL DEFAULT 'both' CHECK (preferred_channel IN ('whatsapp', 'email', 'both')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'staff')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  line1 VARCHAR(255) NOT NULL,
  line2 VARCHAR(255),
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode CHAR(6) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(140) UNIQUE NOT NULL,
  description TEXT,
  display_order INT NOT NULL DEFAULT 0
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(220) UNIQUE NOT NULL,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  description TEXT NOT NULL DEFAULT '',
  specs JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(16) NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  gst_rate NUMERIC(5,2) NOT NULL DEFAULT 18.00,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku VARCHAR(80) UNIQUE NOT NULL,
  size VARCHAR(40) NOT NULL DEFAULT 'Standard',
  color VARCHAR(60) NOT NULL DEFAULT 'Charcoal',
  color_hex CHAR(7) NOT NULL DEFAULT '#141413',
  price_inr NUMERIC(12,2) NOT NULL,
  discount_price_inr NUMERIC(12,2),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0)
);

CREATE TABLE product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  alt_text VARCHAR(200),
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_key VARCHAR(120) UNIQUE NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity INT NOT NULL CHECK (quantity > 0),
  UNIQUE (cart_id, variant_id)
);

CREATE TABLE coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) UNIQUE NOT NULL,
  type VARCHAR(16) NOT NULL CHECK (type IN ('percent', 'flat')),
  value NUMERIC(10,2) NOT NULL,
  min_order_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  max_discount_inr NUMERIC(12,2),
  usage_limit INT NOT NULL DEFAULT 100,
  used_count INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(40) UNIQUE NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_email VARCHAR(255) NOT NULL,
  guest_phone VARCHAR(24) NOT NULL,
  shipping_address JSONB NOT NULL,
  subtotal_inr NUMERIC(12,2) NOT NULL,
  discount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  coupon_code VARCHAR(40),
  taxable_value_inr NUMERIC(12,2) NOT NULL,
  gst_amount_inr NUMERIC(12,2) NOT NULL,
  cgst_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  sgst_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  igst_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  shipping_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_inr NUMERIC(12,2) NOT NULL,
  payment_method VARCHAR(16) NOT NULL CHECK (payment_method IN ('razorpay', 'cod')),
  payment_status VARCHAR(16) NOT NULL CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  order_status VARCHAR(16) NOT NULL CHECK (order_status IN ('placed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded')),
  tracking_number VARCHAR(100) DEFAULT '',
  courier_name VARCHAR(80) DEFAULT '',
  razorpay_order_id VARCHAR(120),
  razorpay_payment_id VARCHAR(120),
  preferred_channel VARCHAR(16) NOT NULL DEFAULT 'both',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  variant_id UUID NOT NULL REFERENCES product_variants(id),
  product_name VARCHAR(200) NOT NULL,
  sku VARCHAR(80) NOT NULL,
  variant_label VARCHAR(120) NOT NULL,
  quantity INT NOT NULL,
  unit_price_inr NUMERIC(12,2) NOT NULL,
  gst_rate NUMERIC(5,2) NOT NULL,
  line_total_inr NUMERIC(12,2) NOT NULL
);

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  provider VARCHAR(16) NOT NULL,
  razorpay_order_id VARCHAR(120),
  razorpay_payment_id VARCHAR(120),
  razorpay_signature TEXT,
  method VARCHAR(60),
  amount_inr NUMERIC(12,2) NOT NULL,
  status VARCHAR(16) NOT NULL,
  webhook_event_id VARCHAR(120) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  channel VARCHAR(16) NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  recipient VARCHAR(255) NOT NULL,
  template_name VARCHAR(120) NOT NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('sent', 'queued', 'failed')),
  provider_message_id VARCHAR(160),
  preview_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id VARCHAR(80) NOT NULL,
  device_type VARCHAR(20) NOT NULL,
  source VARCHAR(80) NOT NULL,
  city VARCHAR(80) NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE page_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  path VARCHAR(255) NOT NULL,
  title VARCHAR(160),
  referrer TEXT,
  source VARCHAR(80),
  device_type VARCHAR(20),
  city VARCHAR(80),
  country VARCHAR(80) DEFAULT 'India',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE store_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name VARCHAR(120) NOT NULL DEFAULT 'DSTAR',
  tagline VARCHAR(200) NOT NULL DEFAULT 'Precision Everyday Objects',
  legal_name VARCHAR(200) NOT NULL,
  gstin VARCHAR(20) NOT NULL,
  registered_address TEXT NOT NULL,
  state_name VARCHAR(80) NOT NULL DEFAULT 'Karnataka',
  support_email VARCHAR(255) NOT NULL,
  support_phone VARCHAR(30) NOT NULL,
  free_shipping_threshold_inr NUMERIC(12,2) NOT NULL DEFAULT 2500,
  flat_shipping_inr NUMERIC(12,2) NOT NULL DEFAULT 149,
  razorpay_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  cod_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_created ON orders(created_at DESC);
CREATE INDEX idx_page_views_created ON page_views(created_at DESC);
