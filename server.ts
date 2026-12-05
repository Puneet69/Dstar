import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { getDb, newId, saveDb } from './server/db.ts';
import {
  clearAuthCookie,
  csrfCheck,
  hashPassword,
  parseCookies,
  rateLimit,
  sanitizeImageUrl,
  setAuthCookie,
  signJwt,
  verifyJwt,
  verifyPassword,
  verifyRazorpaySignature,
  verifyWebhookSignature,
  type JwtPayload,
} from './server/security.ts';
import {
  buildOrderItems,
  computeServerOrderTotals,
  validateCouponForSubtotal,
  validateShippingAddress,
} from './server/checkoutEngine.ts';
import { dispatchOrderNotifications } from './server/notifications.ts';
import type { AdminRole, NotificationChannel, OrderStatus, ProductVariant } from './server/types.ts';

const PORT = Number(process.env.PORT || 3000);
const CUSTOMER_COOKIE = 'dstar_session';
const ADMIN_COOKIE = 'dstar_admin_session';

// In-memory OTP challenge store (6-digit codes, 10-min TTL, max 5 attempts)
const otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();

function extractToken(req: express.Request, cookieName: string): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies[cookieName] || null;
}

function getCustomerSession(req: express.Request): JwtPayload | null {
  const token = extractToken(req, CUSTOMER_COOKIE);
  if (!token) return null;
  const payload = verifyJwt(token);
  return payload && payload.type === 'customer' ? payload : null;
}

function getAdminSession(req: express.Request): JwtPayload | null {
  const token = extractToken(req, ADMIN_COOKIE);
  if (!token) return null;
  const payload = verifyJwt(token);
  return payload && payload.type === 'admin' ? payload : null;
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const session = getAdminSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  (req as express.Request & { admin: JwtPayload }).admin = session;
  return next();
}

function requireOwner(req: express.Request, res: express.Response, next: express.NextFunction) {
  const session = getAdminSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  if (session.role !== 'owner') {
    return res.status(403).json({ error: 'Owner permission required for this action.' });
  }
  (req as express.Request & { admin: JwtPayload }).admin = session;
  return next();
}

function parseDeviceType(ua: string): 'Desktop' | 'Mobile' | 'Tablet' {
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'Tablet';
  if (/mobile|iphone|ipod|android|blackberry|mini|windows\sce|palm/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

function parseSource(referrer: string): string {
  if (!referrer) return 'Direct';
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    if (host.includes('google')) return 'Google Search';
    if (host.includes('instagram')) return 'Instagram';
    if (host.includes('whatsapp') || host.includes('wa.me')) return 'WhatsApp Share';
    if (host.includes('facebook')) return 'Facebook';
    return host;
  } catch {
    return 'Direct';
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Capture rawBody for Razorpay webhook signature verification
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Apply CSRF protection to state-changing /api routes
  app.use('/api', csrfCheck);

  // SEO: Dynamic Sitemap & Robots.txt
  app.get('/sitemap.xml', (req, res) => {
    const db = getDb();
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const staticRoutes = ['/', '/shop', '/about', '/contact', '/shipping', '/refund', '/privacy', '/terms', '/brand'];
    const productRoutes = db.products
      .filter((p) => p.status === 'published')
      .map((p) => `/product/${p.slug}`);
    const urls = [...staticRoutes, ...productRoutes]
      .map((route) => `<url><loc>${baseUrl}${route}</loc><changefreq>weekly</changefreq></url>`)
      .join('');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
    );
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  // ---------------------------------------------------------------------------
  // PUBLIC STOREFRONT ENDPOINTS
  // ---------------------------------------------------------------------------
  app.get('/api/store/bootstrap', (_req, res) => {
    const db = getDb();
    const publishedProducts = db.products
      .filter((p) => p.status === 'published')
      .map((product) => ({
        ...product,
        variants: db.productVariants.filter((v) => v.productId === product.id),
        images: db.productImages
          .filter((img) => img.productId === product.id)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      }));

    res.json({
      storeSettings: {
        storeName: db.storeSettings.storeName,
        tagline: db.storeSettings.tagline,
        legalName: db.storeSettings.legalName,
        gstin: db.storeSettings.gstin,
        registeredAddress: db.storeSettings.registeredAddress,
        stateName: db.storeSettings.stateName,
        supportEmail: db.storeSettings.supportEmail,
        supportPhone: db.storeSettings.supportPhone,
        freeShippingThresholdInr: db.storeSettings.freeShippingThresholdInr,
        flatShippingInr: db.storeSettings.flatShippingInr,
        razorpayEnabled: db.storeSettings.razorpayEnabled,
        codEnabled: db.storeSettings.codEnabled,
        razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
      },
      categories: [...db.categories].sort((a, b) => a.displayOrder - b.displayOrder),
      products: publishedProducts,
    });
  });

  app.get('/api/products/:slug', (req, res) => {
    const db = getDb();
    const product = db.products.find((p) => p.slug === req.params.slug && p.status === 'published');
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    return res.json({
      ...product,
      variants: db.productVariants.filter((v) => v.productId === product.id),
      images: db.productImages
        .filter((img) => img.productId === product.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    });
  });

  app.post('/api/cart/validate-coupon', rateLimit(60000, 30), (req, res) => {
    const db = getDb();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const subtotalInr = Number(req.body?.subtotalInr || 0);
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === code);
    const check = validateCouponForSubtotal(coupon, subtotalInr);
    if (!check.valid) {
      return res.status(400).json({ error: check.reason });
    }
    return res.json({
      code: coupon!.code,
      type: coupon!.type,
      value: coupon!.value,
      discountInr: check.discountInr,
    });
  });

  app.post('/api/checkout/create-order', rateLimit(60000, 20), async (req, res) => {
    try {
      const db = getDb();
      const customer = getCustomerSession(req);
      const {
        items,
        couponCode,
        shippingAddress,
        paymentMethod,
        preferredChannel,
      } = req.body as {
        items: Array<{ variantId: string; quantity: number }>;
        couponCode?: string | null;
        shippingAddress: Record<string, string>;
        paymentMethod: 'razorpay' | 'cod';
        preferredChannel?: NotificationChannel;
      };

      if (paymentMethod !== 'razorpay' && paymentMethod !== 'cod') {
        return res.status(400).json({ error: 'Invalid payment method.' });
      }
      if (paymentMethod === 'razorpay' && !db.storeSettings.razorpayEnabled) {
        return res.status(400).json({ error: 'Online payments are currently disabled.' });
      }
      if (paymentMethod === 'cod' && !db.storeSettings.codEnabled) {
        return res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
      }

      const validAddress = validateShippingAddress(shippingAddress);
      const totals = computeServerOrderTotals(db, items, couponCode, validAddress.state);

      const orderId = newId('ord');
      const orderSeq = 1001 + db.orders.length;
      const orderNumber = `DST-2026-${orderSeq}`;
      const channel: NotificationChannel =
        preferredChannel === 'whatsapp' || preferredChannel === 'email' || preferredChannel === 'both'
          ? preferredChannel
          : 'both';

      let razorpayOrderId: string | null = null;
      let razorpayMode: 'live' | 'sandbox' = 'sandbox';

      if (paymentMethod === 'razorpay') {
        const keyId = process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (keyId && keySecret) {
          const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
          const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: Math.round(totals.totalInr * 100),
              currency: 'INR',
              receipt: orderNumber,
              notes: { orderId, customerEmail: validAddress.email },
            }),
          });
          if (!rzpRes.ok) {
            return res.status(502).json({ error: 'Failed to create Razorpay payment order.' });
          }
          const rzpData = (await rzpRes.json()) as { id: string };
          razorpayOrderId = rzpData.id;
          razorpayMode = 'live';
        } else {
          razorpayOrderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
          razorpayMode = 'sandbox';
        }
      }

      const now = new Date().toISOString();
      const order = {
        id: orderId,
        orderNumber,
        userId: customer ? customer.sub : null,
        guestEmail: validAddress.email,
        guestPhone: validAddress.phone,
        shippingAddress: validAddress,
        subtotalInr: totals.subtotalInr,
        discountInr: totals.discountInr,
        couponCode: totals.couponCode,
        taxableValueInr: totals.taxableValueInr,
        gstAmountInr: totals.gstAmountInr,
        cgstInr: totals.cgstInr,
        sgstInr: totals.sgstInr,
        igstInr: totals.igstInr,
        shippingInr: totals.shippingInr,
        totalInr: totals.totalInr,
        paymentMethod,
        paymentStatus: 'pending' as const,
        orderStatus: 'placed' as const,
        trackingNumber: '',
        courierName: '',
        razorpayOrderId,
        razorpayPaymentId: null,
        preferredChannel: channel,
        createdAt: now,
        updatedAt: now,
      };

      const orderItems = buildOrderItems(orderId, totals.items, newId);
      db.orders.unshift(order);
      db.orderItems.push(...orderItems);

      if (totals.couponCode) {
        const coupon = db.coupons.find((c) => c.code === totals.couponCode);
        if (coupon) coupon.usedCount += 1;
      }

      if (paymentMethod === 'cod') {
        // Decrement stock immediately for COD orders
        for (const item of totals.items) {
          const variant = db.productVariants.find((v) => v.id === item.variantId);
          if (variant) variant.stock = Math.max(0, variant.stock - item.quantity);
        }
        db.payments.unshift({
          id: newId('pay'),
          orderId: order.id,
          orderNumber: order.orderNumber,
          provider: 'cod',
          razorpayOrderId: null,
          razorpayPaymentId: null,
          razorpaySignature: null,
          method: 'Cash on Delivery',
          amountInr: order.totalInr,
          status: 'pending',
          webhookEventId: null,
          createdAt: now,
        });
        saveDb(db);
        await dispatchOrderNotifications({ order, eventType: 'order_confirmed' });
      } else {
        saveDb(db);
      }

      return res.status(201).json({
        order,
        items: orderItems,
        razorpay:
          paymentMethod === 'razorpay'
            ? {
                orderId: razorpayOrderId,
                amountPaise: Math.round(order.totalInr * 100),
                currency: 'INR',
                keyId: process.env.RAZORPAY_KEY_ID || null,
                mode: razorpayMode,
              }
            : null,
      });
    } catch (err) {
      return res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/payments/razorpay/verify', rateLimit(60000, 30), async (req, res) => {
    const db = getDb();
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature, paymentMethodLabel } =
      req.body as {
        orderId: string;
        razorpayOrderId: string;
        razorpayPaymentId: string;
        razorpaySignature: string;
        paymentMethodLabel?: string;
      };

    const order = db.orders.find((o) => o.id === orderId && o.razorpayOrderId === razorpayOrderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found for Razorpay verification.' });
    }
    if (order.paymentStatus === 'paid') {
      const items = db.orderItems.filter((oi) => oi.orderId === order.id);
      return res.json({ verified: true, order, items });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (secret) {
      if (!razorpaySignature || !verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature, secret)) {
        return res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
      }
    } else {
      // Sandbox verification when RAZORPAY_KEY_SECRET is not configured yet
      if (!razorpayPaymentId || !razorpaySignature || !razorpaySignature.startsWith('rzp_sig_')) {
        return res.status(400).json({ error: 'Invalid sandbox payment payload.' });
      }
    }

    order.paymentStatus = 'paid';
    order.orderStatus = 'paid';
    order.razorpayPaymentId = razorpayPaymentId;
    order.updatedAt = new Date().toISOString();

    const items = db.orderItems.filter((oi) => oi.orderId === order.id);
    for (const item of items) {
      const variant = db.productVariants.find((v) => v.id === item.variantId);
      if (variant) variant.stock = Math.max(0, variant.stock - item.quantity);
    }

    db.payments.unshift({
      id: newId('pay'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      provider: 'razorpay',
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      method: paymentMethodLabel || 'Razorpay Online',
      amountInr: order.totalInr,
      status: 'paid',
      webhookEventId: null,
      createdAt: new Date().toISOString(),
    });

    saveDb(db);
    await dispatchOrderNotifications({ order, eventType: 'order_confirmed' });
    return res.json({ verified: true, order, items });
  });

  // Idempotent Razorpay Webhook
  app.post('/api/webhooks/razorpay', async (req, res) => {
    const db = getDb();
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = (req as express.Request & { rawBody?: string }).rawBody || JSON.stringify(req.body);

    if (webhookSecret) {
      if (!signature || !verifyWebhookSignature(rawBody, signature, webhookSecret)) {
        return res.status(401).json({ error: 'Invalid webhook signature.' });
      }
    }

    const eventId = String(req.headers['x-razorpay-event-id'] || req.body?.event_id || '');
    if (eventId && db.payments.some((p) => p.webhookEventId === eventId)) {
      return res.json({ status: 'ok', duplicate: true });
    }

    const eventType = req.body?.event;
    if (eventType === 'payment.captured') {
      const paymentEntity = req.body?.payload?.payment?.entity;
      const rzpOrderId = paymentEntity?.order_id;
      const rzpPaymentId = paymentEntity?.id;
      const order = db.orders.find((o) => o.razorpayOrderId === rzpOrderId);
      if (order && order.paymentStatus !== 'paid') {
        order.paymentStatus = 'paid';
        order.orderStatus = 'paid';
        order.razorpayPaymentId = rzpPaymentId;
        order.updatedAt = new Date().toISOString();
        db.payments.unshift({
          id: newId('pay'),
          orderId: order.id,
          orderNumber: order.orderNumber,
          provider: 'razorpay',
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: rzpPaymentId,
          razorpaySignature: signature || 'webhook_verified',
          method: paymentEntity?.method || 'Razorpay Webhook',
          amountInr: order.totalInr,
          status: 'paid',
          webhookEventId: eventId || newId('evt'),
          createdAt: new Date().toISOString(),
        });
        saveDb(db);
        await dispatchOrderNotifications({ order, eventType: 'order_confirmed' });
      }
    }

    return res.json({ status: 'ok' });
  });

  app.get('/api/orders/track', rateLimit(60000, 30), (req, res) => {
    const db = getDb();
    const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
    const contact = String(req.query.contact || '').trim().toLowerCase();
    if (!orderNumber || !contact) {
      return res.status(400).json({ error: 'Order number and email or phone are required.' });
    }
    const order = db.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    const cleanPhone = order.guestPhone.replace(/[^\d]/g, '').slice(-10);
    const contactDigits = contact.replace(/[^\d]/g, '').slice(-10);
    const matchesEmail = order.guestEmail.toLowerCase() === contact;
    const matchesPhone = contactDigits.length >= 10 && cleanPhone === contactDigits;

    if (!matchesEmail && !matchesPhone) {
      return res.status(403).json({ error: 'Contact details do not match this order.' });
    }

    const items = db.orderItems.filter((oi) => oi.orderId === order.id);
    return res.json({ order, items });
  });

  // Lightweight first-party traffic analytics tracking
  app.post('/api/analytics/track', (req, res) => {
    const db = getDb();
    const pathVal = String(req.body?.path || '/').slice(0, 200);
    const title = String(req.body?.title || 'DSTAR').slice(0, 120);
    const referrer = String(req.body?.referrer || '').slice(0, 300);
    const visitorId = String(req.body?.visitorId || newId('vis')).slice(0, 64);
    const ua = String(req.headers['user-agent'] || '');
    const deviceType = parseDeviceType(ua);
    const source = parseSource(referrer);
    const now = new Date().toISOString();

    let session = db.sessions.find(
      (s) => s.visitorId === visitorId && Date.now() - new Date(s.lastSeenAt).getTime() < 30 * 60 * 1000
    );
    if (!session) {
      session = {
        id: newId('sess'),
        visitorId,
        deviceType,
        source,
        city: 'Bengaluru',
        lastSeenAt: now,
        createdAt: now,
      };
      db.sessions.unshift(session);
    } else {
      session.lastSeenAt = now;
    }

    db.pageViews.unshift({
      id: newId('pv'),
      sessionId: session.id,
      path: pathVal,
      title,
      referrer,
      source,
      deviceType,
      city: session.city,
      country: 'India',
      createdAt: now,
    });

    // Keep last 2000 views bounded
    if (db.pageViews.length > 2000) db.pageViews.length = 2000;
    if (db.sessions.length > 1000) db.sessions.length = 1000;
    saveDb(db);

    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // CUSTOMER AUTH & ACCOUNT ENDPOINTS
  // ---------------------------------------------------------------------------
  app.post('/api/auth/register', rateLimit(60000, 15), (req, res) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');

    if (name.length < 2) return res.status(400).json({ error: 'Name is required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Valid email is required.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = {
      id: newId('usr'),
      name,
      email,
      phone,
      passwordHash: hashPassword(password),
      preferredChannel: 'both' as const,
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(user);
    saveDb(db);

    const token = signJwt({ sub: user.id, type: 'customer', email: user.email, name: user.name });
    setAuthCookie(res, CUSTOMER_COOKIE, token);
    return res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        preferredChannel: user.preferredChannel,
      },
    });
  });

  app.post('/api/auth/login', rateLimit(60000, 20), (req, res) => {
    const db = getDb();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const token = signJwt({ sub: user.id, type: 'customer', email: user.email, name: user.name });
    setAuthCookie(res, CUSTOMER_COOKIE, token);
    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        preferredChannel: user.preferredChannel,
      },
    });
  });

  app.post('/api/auth/otp/request', rateLimit(60000, 10), (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required for OTP sign-in.' });
    }
    const code = String(crypto.randomInt(100000, 999999));
    otpStore.set(email, { code, expiresAt: Date.now() + 10 * 60 * 1000, attempts: 0 });
    const isSmtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    return res.json({
      sent: true,
      message: isSmtpConfigured
        ? 'A 6-digit verification code has been sent to your email.'
        : 'Verification code generated for preview sign-in.',
      previewOtp: isSmtpConfigured ? undefined : code,
    });
  });

  app.post('/api/auth/otp/verify', rateLimit(60000, 15), (req, res) => {
    const db = getDb();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const challenge = otpStore.get(email);
    if (!challenge || Date.now() > challenge.expiresAt) {
      return res.status(400).json({ error: 'OTP expired or not requested.' });
    }
    if (challenge.attempts >= 5) {
      otpStore.delete(email);
      return res.status(429).json({ error: 'Too many invalid OTP attempts.' });
    }
    if (challenge.code !== code) {
      challenge.attempts += 1;
      return res.status(401).json({ error: 'Incorrect OTP code.' });
    }
    otpStore.delete(email);

    let user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      user = {
        id: newId('usr'),
        name: email.split('@')[0],
        email,
        phone: '',
        passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
        preferredChannel: 'email',
        createdAt: new Date().toISOString(),
      };
      db.users.unshift(user);
      saveDb(db);
    }

    const token = signJwt({ sub: user.id, type: 'customer', email: user.email, name: user.name });
    setAuthCookie(res, CUSTOMER_COOKIE, token);
    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        preferredChannel: user.preferredChannel,
      },
    });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearAuthCookie(res, CUSTOMER_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/account/me', (req, res) => {
    const session = getCustomerSession(req);
    if (!session) return res.status(401).json({ error: 'Not signed in.' });
    const db = getDb();
    const user = db.users.find((u) => u.id === session.sub);
    if (!user) return res.status(401).json({ error: 'Account not found.' });

    const addresses = db.addresses.filter((a) => a.userId === user.id);
    const orders = db.orders
      .filter((o) => o.userId === user.id || o.guestEmail.toLowerCase() === user.email.toLowerCase())
      .map((order) => ({
        ...order,
        items: db.orderItems.filter((oi) => oi.orderId === order.id),
      }));
    const wishlistProductIds = db.wishlists.filter((w) => w.userId === user.id).map((w) => w.productId);

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        preferredChannel: user.preferredChannel,
        createdAt: user.createdAt,
      },
      addresses,
      orders,
      wishlistProductIds,
    });
  });

  app.patch('/api/account/profile', (req, res) => {
    const session = getCustomerSession(req);
    if (!session) return res.status(401).json({ error: 'Sign in required.' });
    const db = getDb();
    const user = db.users.find((u) => u.id === session.sub);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (req.body?.name) user.name = String(req.body.name).trim();
    if (req.body?.phone !== undefined) user.phone = String(req.body.phone).trim();
    if (['whatsapp', 'email', 'both'].includes(req.body?.preferredChannel)) {
      user.preferredChannel = req.body.preferredChannel;
    }
    saveDb(db);
    return res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      preferredChannel: user.preferredChannel,
    });
  });

  app.post('/api/account/addresses', (req, res) => {
    const session = getCustomerSession(req);
    if (!session) return res.status(401).json({ error: 'Sign in required.' });
    const db = getDb();
    const address = {
      id: newId('addr'),
      userId: session.sub,
      fullName: String(req.body?.fullName || '').trim(),
      phone: String(req.body?.phone || '').trim(),
      line1: String(req.body?.line1 || '').trim(),
      line2: String(req.body?.line2 || '').trim(),
      city: String(req.body?.city || '').trim(),
      state: String(req.body?.state || '').trim(),
      pincode: String(req.body?.pincode || '').trim(),
      isDefault: Boolean(req.body?.isDefault),
    };
    if (!address.fullName || !address.line1 || !/^\d{6}$/.test(address.pincode)) {
      return res.status(400).json({ error: 'Complete address and valid 6-digit pincode required.' });
    }
    if (address.isDefault) {
      db.addresses.filter((a) => a.userId === session.sub).forEach((a) => (a.isDefault = false));
    }
    db.addresses.push(address);
    saveDb(db);
    return res.status(201).json(address);
  });

  app.delete('/api/account/addresses/:id', (req, res) => {
    const session = getCustomerSession(req);
    if (!session) return res.status(401).json({ error: 'Sign in required.' });
    const db = getDb();
    db.addresses = db.addresses.filter((a) => !(a.id === req.params.id && a.userId === session.sub));
    saveDb(db);
    return res.json({ ok: true });
  });

  app.post('/api/account/wishlist/toggle', (req, res) => {
    const session = getCustomerSession(req);
    if (!session) return res.status(401).json({ error: 'Sign in to save items to your wishlist.' });
    const productId = String(req.body?.productId || '');
    const db = getDb();
    const idx = db.wishlists.findIndex((w) => w.userId === session.sub && w.productId === productId);
    let saved = false;
    if (idx >= 0) {
      db.wishlists.splice(idx, 1);
    } else {
      db.wishlists.push({ id: newId('wl'), userId: session.sub, productId, createdAt: new Date().toISOString() });
      saved = true;
    }
    saveDb(db);
    return res.json({ saved, wishlistProductIds: db.wishlists.filter((w) => w.userId === session.sub).map((w) => w.productId) });
  });

  // ---------------------------------------------------------------------------
  // ADMIN AUTH & OPERATIONS CONSOLE ENDPOINTS
  // ---------------------------------------------------------------------------
  app.get('/api/admin/auth/status', (req, res) => {
    const db = getDb();
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    const hasClaimedOwner = db.adminUsers.some((a) => a.role === 'owner' && a.active);
    const requiresOwnerClaim = !envPasscodeSet && !hasClaimedOwner;
    const session = getAdminSession(req);

    res.json({
      authenticated: Boolean(session),
      requiresOwnerClaim,
      envPasscodeConfigured: envPasscodeSet,
      admin: session
        ? { id: session.sub, name: session.name, email: session.email, role: session.role }
        : null,
    });
  });

  // First-run Owner bootstrap route: locks itself once an Owner exists or ADMIN_PASSCODE is set
  app.post('/api/admin/auth/claim', rateLimit(60000, 10), (req, res) => {
    const db = getDb();
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    const hasClaimedOwner = db.adminUsers.some((a) => a.role === 'owner' && a.active);
    if (envPasscodeSet || hasClaimedOwner) {
      return res.status(403).json({ error: 'Owner account is already configured. Please sign in.' });
    }

    const name = String(req.body?.name || 'DSTAR Owner').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid Owner email is required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Owner password must be at least 8 characters.' });
    }

    const owner = {
      id: newId('adm'),
      name,
      email,
      passwordHash: hashPassword(password),
      role: 'owner' as const,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.adminUsers.push(owner);
    saveDb(db);

    const token = signJwt({
      sub: owner.id,
      type: 'admin',
      role: 'owner',
      email: owner.email,
      name: owner.name,
    });
    setAuthCookie(res, ADMIN_COOKIE, token);

    return res.status(201).json({
      token,
      admin: { id: owner.id, name: owner.name, email: owner.email, role: owner.role },
    });
  });

  app.post('/api/admin/auth/login', rateLimit(60000, 15), (req, res) => {
    const db = getDb();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    // Environment ADMIN_PASSCODE takes precedence for Owner login
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode && password === envPasscode) {
      const token = signJwt({
        sub: 'adm_env_owner',
        type: 'admin',
        role: 'owner',
        email: email || db.storeSettings.supportEmail,
        name: 'Store Owner',
      });
      setAuthCookie(res, ADMIN_COOKIE, token);
      return res.json({
        token,
        admin: {
          id: 'adm_env_owner',
          name: 'Store Owner',
          email: email || db.storeSettings.supportEmail,
          role: 'owner',
        },
      });
    }

    const adminUser = db.adminUsers.find((a) => a.email.toLowerCase() === email && a.active);
    if (!adminUser || !verifyPassword(password, adminUser.passwordHash)) {
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }

    const token = signJwt({
      sub: adminUser.id,
      type: 'admin',
      role: adminUser.role,
      email: adminUser.email,
      name: adminUser.name,
    });
    setAuthCookie(res, ADMIN_COOKIE, token);
    return res.json({
      token,
      admin: {
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
      },
    });
  });

  app.post('/api/admin/auth/logout', (_req, res) => {
    clearAuthCookie(res, ADMIN_COOKIE);
    res.json({ ok: true });
  });

  // Admin Overview + Traffic Analytics
  app.get('/api/admin/overview', requireAdmin, (req, res) => {
    const db = getDb();
    const days = Math.min(365, Math.max(1, Number(req.query.days || 30)));
    const cutoff = Date.now() - days * 86400000;

    const ordersInRange = db.orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
    const validOrders = ordersInRange.filter((o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'refunded');
    const revenueInr = validOrders.reduce((sum, o) => sum + o.totalInr, 0);
    const newCustomersCount = db.users.filter((u) => new Date(u.createdAt).getTime() >= cutoff).length;

    const viewsInRange = db.pageViews.filter((pv) => new Date(pv.createdAt).getTime() >= cutoff);
    const sessionsInRange = db.sessions.filter((s) => new Date(s.createdAt).getTime() >= cutoff);
    const uniqueVisitors = new Set(sessionsInRange.map((s) => s.visitorId)).size;
    const liveVisitorsNow = db.sessions.filter(
      (s) => Date.now() - new Date(s.lastSeenAt).getTime() <= 5 * 60 * 1000
    ).length;

    const conversionRate =
      sessionsInRange.length > 0 ? Number(((validOrders.length / sessionsInRange.length) * 100).toFixed(2)) : 0;

    // Incoming vs Outgoing metrics
    const incomingOrders = ordersInRange.filter((o) => o.orderStatus === 'placed' || o.orderStatus === 'paid').length;
    const outgoingOrders = ordersInRange.filter((o) =>
      ['packed', 'shipped', 'delivered'].includes(o.orderStatus)
    ).length;

    // Daily chart buckets
    const dailyMap = new Map<string, { date: string; revenue: number; orders: number; views: number }>();
    const chartDays = Math.min(days, 30);
    for (let i = chartDays - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, {
        date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        revenue: 0,
        orders: 0,
        views: 0,
      });
    }
    for (const o of validOrders) {
      const key = o.createdAt.slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.revenue += o.totalInr;
        bucket.orders += 1;
      }
    }
    for (const pv of viewsInRange) {
      const key = pv.createdAt.slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) bucket.views += 1;
    }

    // Top products by revenue
    const productStats = new Map<string, { name: string; units: number; revenue: number }>();
    for (const o of validOrders) {
      const items = db.orderItems.filter((oi) => oi.orderId === o.id);
      for (const item of items) {
        const cur = productStats.get(item.productId) || { name: item.productName, units: 0, revenue: 0 };
        cur.units += item.quantity;
        cur.revenue += item.lineTotalInr;
        productStats.set(item.productId, cur);
      }
    }
    const topProducts = [...productStats.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    // Traffic breakdowns
    const countMap = (items: string[]) => {
      const m = new Map<string, number>();
      for (const item of items) m.set(item, (m.get(item) || 0) + 1);
      return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
    };

    res.json({
      kpis: {
        revenueInr,
        ordersCount: validOrders.length,
        newCustomersCount,
        conversionRate,
        incomingOrders,
        incomingCustomers: newCustomersCount,
        outgoingOrders,
        packedCount: db.orders.filter((o) => o.orderStatus === 'packed').length,
        shippedCount: db.orders.filter((o) => o.orderStatus === 'shipped').length,
        deliveredCount: db.orders.filter((o) => o.orderStatus === 'delivered').length,
      },
      chartSeries: [...dailyMap.values()],
      topProducts,
      traffic: {
        pageViews: viewsInRange.length,
        uniqueVisitors,
        sessions: sessionsInRange.length,
        liveVisitorsNow: Math.max(1, liveVisitorsNow),
        topPages: countMap(viewsInRange.map((v) => v.path)).slice(0, 6),
        sources: countMap(viewsInRange.map((v) => v.source)).slice(0, 5),
        devices: countMap(viewsInRange.map((v) => v.deviceType)),
        locations: countMap(viewsInRange.map((v) => v.city)).slice(0, 6),
      },
    });
  });

  app.get('/api/admin/customers', requireAdmin, (_req, res) => {
    const db = getDb();
    const customers = db.users.map((user) => {
      const userOrders = db.orders
        .filter((o) => o.userId === user.id || o.guestEmail.toLowerCase() === user.email.toLowerCase())
        .map((o) => ({
          ...o,
          items: db.orderItems.filter((oi) => oi.orderId === o.id),
        }));
      const totalSpentInr = userOrders
        .filter((o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'refunded')
        .reduce((s, o) => s + o.totalInr, 0);
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        preferredChannel: user.preferredChannel,
        createdAt: user.createdAt,
        ordersCount: userOrders.length,
        isReturning: userOrders.length > 1,
        totalSpentInr,
        orders: userOrders,
      };
    });

    const newCustomers = customers.filter((c) => c.ordersCount <= 1).length;
    const returningCustomers = customers.filter((c) => c.ordersCount > 1).length;

    res.json({
      summary: {
        totalCustomers: customers.length,
        newCustomers,
        returningCustomers,
        incomingOrders: db.orders.filter((o) => o.orderStatus === 'placed' || o.orderStatus === 'paid').length,
        outgoingOrders: db.orders.filter((o) => ['packed', 'shipped', 'delivered'].includes(o.orderStatus)).length,
      },
      customers,
    });
  });

  // Products CRUD + Bulk CSV Import
  app.get('/api/admin/products', requireAdmin, (_req, res) => {
    const db = getDb();
    const products = db.products.map((p) => ({
      ...p,
      variants: db.productVariants.filter((v) => v.productId === p.id),
      images: db.productImages.filter((i) => i.productId === p.id).sort((a, b) => a.sortOrder - b.sortOrder),
    }));
    res.json({ products, categories: db.categories });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const db = getDb();
    const { name, slug, categoryId, description, specs, status, gstRate, featured, variants, imageUrls } = req.body;
    if (!name || !categoryId) return res.status(400).json({ error: 'Product name and category are required.' });
    const cleanSlug =
      String(slug || name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || newId('prod');

    const productId = newId('prod');
    const product = {
      id: productId,
      name: String(name).trim(),
      slug: cleanSlug,
      categoryId: String(categoryId),
      description: String(description || '').trim(),
      specs: Array.isArray(specs) ? specs.map(String) : [],
      status: status === 'draft' ? ('draft' as const) : ('published' as const),
      gstRate: Number(gstRate) || 18,
      featured: Boolean(featured),
      createdAt: new Date().toISOString(),
    };

    const incomingVariants = Array.isArray(variants) && variants.length > 0 ? variants : [{}];
    const createdVariants: ProductVariant[] = incomingVariants.map((v: Partial<ProductVariant>, i: number) => ({
      id: newId('var'),
      productId,
      sku: String(v.sku || `DST-${productId.slice(-4).toUpperCase()}-${i + 1}`),
      size: String(v.size || 'Standard'),
      color: String(v.color || 'Charcoal'),
      colorHex: String(v.colorHex || '#18181B'),
      priceInr: Math.max(1, Number(v.priceInr) || 1990),
      discountPriceInr: v.discountPriceInr ? Number(v.discountPriceInr) : null,
      stock: Math.max(0, Number(v.stock) || 0),
    }));

    const urls = Array.isArray(imageUrls) ? imageUrls.map(sanitizeImageUrl).filter(Boolean) : [];
    const createdImages = urls.map((url, idx) => ({
      id: newId('img'),
      productId,
      url,
      altText: product.name,
      sortOrder: idx + 1,
    }));

    db.products.unshift(product);
    db.productVariants.push(...createdVariants);
    db.productImages.push(...createdImages);
    saveDb(db);
    return res.status(201).json({ ...product, variants: createdVariants, images: createdImages });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });

    const { name, categoryId, description, specs, status, gstRate, featured, variants, imageUrls } = req.body;
    if (name) product.name = String(name).trim();
    if (categoryId) product.categoryId = String(categoryId);
    if (description !== undefined) product.description = String(description).trim();
    if (Array.isArray(specs)) product.specs = specs.map(String);
    if (status === 'draft' || status === 'published') product.status = status;
    if (gstRate !== undefined) product.gstRate = Number(gstRate) || 18;
    if (featured !== undefined) product.featured = Boolean(featured);

    if (Array.isArray(variants)) {
      db.productVariants = db.productVariants.filter((v) => v.productId !== product.id);
      for (const v of variants) {
        db.productVariants.push({
          id: v.id || newId('var'),
          productId: product.id,
          sku: String(v.sku || `DST-${Date.now()}`),
          size: String(v.size || 'Standard'),
          color: String(v.color || 'Default'),
          colorHex: String(v.colorHex || '#18181B'),
          priceInr: Math.max(1, Number(v.priceInr) || 1990),
          discountPriceInr: v.discountPriceInr ? Number(v.discountPriceInr) : null,
          stock: Math.max(0, Number(v.stock) || 0),
        });
      }
    }

    if (Array.isArray(imageUrls)) {
      db.productImages = db.productImages.filter((i) => i.productId !== product.id);
      imageUrls
        .map(sanitizeImageUrl)
        .filter(Boolean)
        .forEach((url, idx) => {
          db.productImages.push({
            id: newId('img'),
            productId: product.id,
            url,
            altText: product.name,
            sortOrder: idx + 1,
          });
        });
    }

    saveDb(db);
    res.json({
      ...product,
      variants: db.productVariants.filter((v) => v.productId === product.id),
      images: db.productImages.filter((i) => i.productId === product.id),
    });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.products = db.products.filter((p) => p.id !== req.params.id);
    db.productVariants = db.productVariants.filter((v) => v.productId !== req.params.id);
    db.productImages = db.productImages.filter((i) => i.productId !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  // Bulk CSV Import: name,categorySlug,sku,size,color,priceInr,discountPriceInr,stock,gstRate,status,description
  app.post('/api/admin/products/import-csv', requireAdmin, (req, res) => {
    const db = getDb();
    const csvText = String(req.body?.csv || '').trim();
    if (!csvText) return res.status(400).json({ error: 'CSV content is empty.' });

    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return res.status(400).json({ error: 'CSV must include header row and at least one product row.' });
    }

    const headers = lines[0].split(',').map((h) => h.trim());
    let importedCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim());
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = cols[idx] || '';
      });
      if (!row.name) continue;

      const cat =
        db.categories.find((c) => c.slug === row.categorySlug || c.name.toLowerCase() === (row.categorySlug || '').toLowerCase()) ||
        db.categories[0];

      const productId = newId('prod');
      const slug = row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + i;
      db.products.unshift({
        id: productId,
        name: row.name,
        slug,
        categoryId: cat.id,
        description: row.description || 'Crafted by DSTAR Studio.',
        specs: ['Imported via Bulk CSV'],
        status: row.status === 'draft' ? 'draft' : 'published',
        gstRate: Number(row.gstRate) || 18,
        featured: false,
        createdAt: new Date().toISOString(),
      });
      db.productVariants.push({
        id: newId('var'),
        productId,
        sku: row.sku || `DST-CSV-${Date.now().toString().slice(-4)}-${i}`,
        size: row.size || 'Standard',
        color: row.color || 'Charcoal',
        colorHex: '#18181B',
        priceInr: Math.max(1, Number(row.priceInr) || 1990),
        discountPriceInr: row.discountPriceInr ? Number(row.discountPriceInr) : null,
        stock: Math.max(0, Number(row.stock) || 10),
      });
      importedCount += 1;
    }

    saveDb(db);
    res.json({ importedCount });
  });

  // Orders Management + Status Notifications + Razorpay Refund
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const db = getDb();
    const orders = db.orders.map((o) => ({
      ...o,
      items: db.orderItems.filter((oi) => oi.orderId === o.id),
    }));
    res.json({ orders });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const allowedStatuses: OrderStatus[] = ['placed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'];
    const nextStatus = req.body?.orderStatus as OrderStatus;
    if (!allowedStatuses.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }

    order.orderStatus = nextStatus;
    if (req.body?.trackingNumber !== undefined) order.trackingNumber = String(req.body.trackingNumber).trim();
    if (req.body?.courierName !== undefined) order.courierName = String(req.body.courierName).trim();
    if (nextStatus === 'paid') order.paymentStatus = 'paid';
    if (nextStatus === 'delivered' && order.paymentMethod === 'cod') order.paymentStatus = 'paid';
    order.updatedAt = new Date().toISOString();
    saveDb(db);

    if (['packed', 'shipped', 'delivered', 'cancelled'].includes(nextStatus)) {
      await dispatchOrderNotifications({ order, eventType: 'status_update' });
    }

    return res.json({
      ...order,
      items: db.orderItems.filter((oi) => oi.orderId === order.id),
    });
  });

  app.post('/api/admin/orders/:id/refund', requireAdmin, async (req, res) => {
    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.paymentStatus === 'refunded') {
      return res.status(400).json({ error: 'Order is already refunded.' });
    }

    // Call Razorpay Refund API when live credentials + paymentId exist
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (order.paymentMethod === 'razorpay' && order.razorpayPaymentId && keyId && keySecret) {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const refundResp = await fetch(`https://api.razorpay.com/v1/payments/${order.razorpayPaymentId}/refund`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: Math.round(order.totalInr * 100) }),
      });
      if (!refundResp.ok) {
        return res.status(502).json({ error: 'Razorpay refund API call failed.' });
      }
    }

    order.paymentStatus = 'refunded';
    order.orderStatus = 'refunded';
    order.updatedAt = new Date().toISOString();

    const payment = db.payments.find((p) => p.orderId === order.id);
    if (payment) payment.status = 'refunded';

    // Restore stock on refund
    const items = db.orderItems.filter((oi) => oi.orderId === order.id);
    for (const item of items) {
      const variant = db.productVariants.find((v) => v.id === item.variantId);
      if (variant) variant.stock += item.quantity;
    }

    saveDb(db);
    await dispatchOrderNotifications({ order, eventType: 'status_update' });
    return res.json({ order, items });
  });

  app.get('/api/admin/payments', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ payments: db.payments });
  });

  app.get('/api/admin/notifications', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ logs: db.notificationLogs });
  });

  // Coupons & Categories
  app.get('/api/admin/coupons', requireAdmin, (_req, res) => {
    res.json({ coupons: getDb().coupons });
  });

  app.post('/api/admin/coupons', requireAdmin, (req, res) => {
    const db = getDb();
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Coupon code is required.' });
    if (db.coupons.some((c) => c.code === code)) return res.status(409).json({ error: 'Coupon already exists.' });
    const coupon = {
      id: newId('cpn'),
      code,
      type: req.body?.type === 'flat' ? ('flat' as const) : ('percent' as const),
      value: Math.max(1, Number(req.body?.value) || 10),
      minOrderInr: Math.max(0, Number(req.body?.minOrderInr) || 0),
      maxDiscountInr: req.body?.maxDiscountInr ? Number(req.body.maxDiscountInr) : null,
      usageLimit: Math.max(1, Number(req.body?.usageLimit) || 100),
      usedCount: 0,
      active: true,
      expiresAt: String(req.body?.expiresAt || '2027-12-31T23:59:59.000Z'),
    };
    db.coupons.unshift(coupon);
    saveDb(db);
    res.status(201).json(coupon);
  });

  app.patch('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const coupon = db.coupons.find((c) => c.id === req.params.id);
    if (!coupon) return res.status(404).json({ error: 'Coupon not found.' });
    if (req.body?.active !== undefined) coupon.active = Boolean(req.body.active);
    saveDb(db);
    res.json(coupon);
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.coupons = db.coupons.filter((c) => c.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.get('/api/admin/categories', requireAdmin, (_req, res) => {
    res.json({ categories: getDb().categories });
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Category name is required.' });
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const category = {
      id: newId('cat'),
      name,
      slug,
      description: String(req.body?.description || '').trim(),
      displayOrder: db.categories.length + 1,
    };
    db.categories.push(category);
    saveDb(db);
    res.status(201).json(category);
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.categories = db.categories.filter((c) => c.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  // Store Settings & Staff Management (Owner only)
  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    res.json({ settings: getDb().storeSettings });
  });

  app.put('/api/admin/settings', requireOwner, (req, res) => {
    const db = getDb();
    const s = db.storeSettings;
    const b = req.body || {};
    if (b.storeName) s.storeName = String(b.storeName).trim();
    if (b.tagline !== undefined) s.tagline = String(b.tagline).trim();
    if (b.legalName !== undefined) s.legalName = String(b.legalName).trim();
    if (b.gstin !== undefined) s.gstin = String(b.gstin).trim().toUpperCase();
    if (b.registeredAddress !== undefined) s.registeredAddress = String(b.registeredAddress).trim();
    if (b.stateName !== undefined) s.stateName = String(b.stateName).trim();
    if (b.supportEmail !== undefined) s.supportEmail = String(b.supportEmail).trim();
    if (b.supportPhone !== undefined) s.supportPhone = String(b.supportPhone).trim();
    if (b.freeShippingThresholdInr !== undefined) s.freeShippingThresholdInr = Math.max(0, Number(b.freeShippingThresholdInr));
    if (b.flatShippingInr !== undefined) s.flatShippingInr = Math.max(0, Number(b.flatShippingInr));
    if (b.razorpayEnabled !== undefined) s.razorpayEnabled = Boolean(b.razorpayEnabled);
    if (b.codEnabled !== undefined) s.codEnabled = Boolean(b.codEnabled);
    if (b.whatsappEnabled !== undefined) s.whatsappEnabled = Boolean(b.whatsappEnabled);
    if (b.emailEnabled !== undefined) s.emailEnabled = Boolean(b.emailEnabled);
    if (b.whatsappOrderTemplate) s.whatsappOrderTemplate = String(b.whatsappOrderTemplate).trim();
    if (b.whatsappStatusTemplate) s.whatsappStatusTemplate = String(b.whatsappStatusTemplate).trim();
    if (b.emailOrderSubject) s.emailOrderSubject = String(b.emailOrderSubject).trim();
    saveDb(db);
    res.json({ settings: s });
  });

  app.get('/api/admin/staff', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({
      staff: db.adminUsers.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        role: a.role,
        active: a.active,
        createdAt: a.createdAt,
      })),
    });
  });

  app.post('/api/admin/staff', requireOwner, (req, res) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const role: AdminRole = req.body?.role === 'owner' ? 'owner' : 'staff';

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid name and email required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Staff password must be at least 8 characters.' });
    }
    if (db.adminUsers.some((a) => a.email.toLowerCase() === email)) {
      return res.status(409).json({ error: 'An admin user with this email already exists.' });
    }

    const member = {
      id: newId('adm'),
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.adminUsers.push(member);
    saveDb(db);
    return res.status(201).json({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      active: member.active,
      createdAt: member.createdAt,
    });
  });

  app.delete('/api/admin/staff/:id', requireOwner, (req, res) => {
    const db = getDb();
    const admin = (req as express.Request & { admin: JwtPayload }).admin;
    if (req.params.id === admin.sub) {
      return res.status(400).json({ error: 'Cannot delete your own active Owner account.' });
    }
    db.adminUsers = db.adminUsers.filter((a) => a.id !== req.params.id);
    saveDb(db);
    return res.json({ ok: true });
  });

  // Mount Vite middleware in dev or serve static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DSTAR server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
