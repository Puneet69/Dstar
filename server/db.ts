import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { DatabaseSchema } from './types.ts';
import { hashPassword } from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'dstar-db.json');

function daysAgoIso(days: number, hoursOffset = 0): string {
  const d = new Date(Date.now() - days * 86400000 - hoursOffset * 3600000);
  return d.toISOString();
}

function createSeedDatabase(): DatabaseSchema {
  // Note: No hardcoded admin passwords are seeded; Owner is claimed on first run or verified via ADMIN_PASSCODE env.
  const demoCustomerHash = hashPassword(crypto.randomBytes(16).toString('hex'));

  const categories = [
    {
      id: 'cat_timepieces',
      name: 'Timepieces',
      slug: 'timepieces',
      description: 'Precision quartz and mechanical chronographs machined from 316L steel.',
      displayOrder: 1,
    },
    {
      id: 'cat_carry',
      name: 'Leather & Carry',
      slug: 'leather-carry',
      description: 'Vegetable-tanned full-grain architectural bags and travel organizers.',
      displayOrder: 2,
    },
    {
      id: 'cat_home',
      name: 'Home & Lighting',
      slug: 'home-lighting',
      description: 'Matte stoneware vessels and anodized brass lighting for studio desks.',
      displayOrder: 3,
    },
    {
      id: 'cat_apparel',
      name: 'Apparel',
      slug: 'apparel',
      description: 'Heavyweight organic cotton layers tailored in small batches in Bengaluru.',
      displayOrder: 4,
    },
  ];

  const products = [
    {
      id: 'prod_01',
      name: 'DSTAR Meridian Chronograph',
      slug: 'meridian-chronograph',
      categoryId: 'cat_timepieces',
      description:
        '40mm bead-blasted 316L stainless steel case with flat sapphire crystal, Japanese Miyota 6S21 chronograph movement, and 5 ATM water resistance.',
      specs: [
        'Case: 40mm × 10.5mm 316L Steel',
        'Crystal: Anti-reflective Sapphire',
        'Movement: Miyota 6S21 Quartz Chrono',
        'Water Resistance: 50 Meters',
      ],
      status: 'published' as const,
      gstRate: 18,
      featured: true,
      createdAt: daysAgoIso(45),
    },
    {
      id: 'prod_02',
      name: 'Atelier Structured Leather Tote',
      slug: 'atelier-leather-tote',
      categoryId: 'cat_carry',
      description:
        'Hand-stitched full-grain saddle leather tote built with a padded 16-inch laptop sleeve, solid brass D-rings, and cotton twill lining.',
      specs: [
        'Material: Full-Grain Vegetable-Tanned Leather',
        'Capacity: Fits 16" Laptop + Daily Essentials',
        'Hardware: Solid Brushed Brass Zippers',
        'Dimensions: 38cm × 30cm × 13cm',
      ],
      status: 'published' as const,
      gstRate: 18,
      featured: true,
      createdAt: daysAgoIso(42),
    },
    {
      id: 'prod_03',
      name: 'Obsidian Stoneware Pour-Over Set',
      slug: 'obsidian-pour-over-set',
      categoryId: 'cat_home',
      description:
        'Wheel-thrown matte obsidian stoneware dripper paired with a 600ml thermal-retaining carafe. Fired at 1240°C for a velvety mineral finish.',
      specs: [
        'Capacity: 600ml Carafe + 02 Dripper',
        'Material: High-Fired Matte Stoneware',
        'Care: Dishwasher Safe',
        'Origin: Crafted in Pondicherry',
      ],
      status: 'published' as const,
      gstRate: 12,
      featured: true,
      createdAt: daysAgoIso(38),
    },
    {
      id: 'prod_04',
      name: 'Heavyweight Twill Studio Overshirt',
      slug: 'heavyweight-twill-overshirt',
      categoryId: 'cat_apparel',
      description:
        '380 GSM organic Indian cotton twill overshirt cut with boxy architectural shoulders, corozo nut buttons, and twin utility chest pockets.',
      specs: [
        'Fabric: 380 GSM 100% Organic Cotton',
        'Buttons: Natural Corozo Nut',
        'Fit: Relaxed Architectural Box Cut',
        'Pre-washed for zero shrinkage',
      ],
      status: 'published' as const,
      gstRate: 12,
      featured: true,
      createdAt: daysAgoIso(35),
    },
    {
      id: 'prod_05',
      name: 'Axis Articulated Brass Desk Lamp',
      slug: 'axis-brass-desk-lamp',
      categoryId: 'cat_home',
      description:
        'Dual-arm articulated task lamp machined from brushed gunmetal aluminum and solid brass joints with 2700K–4000K stepless warm dimming.',
      specs: [
        'Light Source: High-CRI 95+ Integrated LED',
        'Color Temp: 3000K Warm Studio Glow',
        'Finish: Gunmetal Steel & Brushed Brass',
        'Cord: 1.8m Braided Nylon Cable',
      ],
      status: 'published' as const,
      gstRate: 18,
      featured: true,
      createdAt: daysAgoIso(30),
    },
    {
      id: 'prod_06',
      name: 'Monolith Anodized Desk Tray',
      slug: 'monolith-desk-tray',
      categoryId: 'cat_home',
      description:
        'CNC-milled solid 6061 aluminum catchall tray with micro-suede base pad to organize watches, keys, and fountain pens without surface scratches.',
      specs: [
        'Material: CNC-Milled 6061 Aluminum',
        'Finish: Bead-Blasted Matte Anodized',
        'Base: Charcoal Micro-Suede Cushion',
        'Dimensions: 24cm × 12cm × 1.8cm',
      ],
      status: 'published' as const,
      gstRate: 18,
      featured: false,
      createdAt: daysAgoIso(24),
    },
    {
      id: 'prod_07',
      name: 'Nomad Waxed Canvas Dopp Kit',
      slug: 'nomad-dopp-kit',
      categoryId: 'cat_carry',
      description:
        'Water-resistant 18oz dry-waxed cotton canvas travel pouch with full-grain leather pull tabs and wipeable ripstop interior dividers.',
      specs: [
        'Shell: 18oz Dry-Waxed Cotton Canvas',
        'Lining: Waterproof Nylon Ripstop',
        'Zipper: YKK AquaGuard Matte Black',
        'Volume: 3.2 Liters',
      ],
      status: 'published' as const,
      gstRate: 18,
      featured: false,
      createdAt: daysAgoIso(20),
    },
    {
      id: 'prod_08',
      name: 'Supima Core Pocket Tee',
      slug: 'supima-core-pocket-tee',
      categoryId: 'cat_apparel',
      description:
        '240 GSM long-staple Supima cotton jersey knit with a high-ribbed crew collar and reinforced single chest pocket.',
      specs: [
        'Fabric: 240 GSM Combed Supima Cotton',
        'Collar: 1.2" High-Recovery Rib',
        'Stitching: Double-Needle Coverstitch',
        'Origin: Tiruppur, India',
      ],
      status: 'published' as const,
      gstRate: 12,
      featured: false,
      createdAt: daysAgoIso(15),
    },
  ];

  const productVariants = [
    { id: 'var_01a', productId: 'prod_01', sku: 'DST-WCH-SLT', size: '40mm', color: 'Slate Steel', colorHex: '#4A4E54', priceInr: 14990, discountPriceInr: 12490, stock: 18 },
    { id: 'var_01b', productId: 'prod_01', sku: 'DST-WCH-OBS', size: '40mm', color: 'Obsidian', colorHex: '#18181B', priceInr: 14990, discountPriceInr: 12990, stock: 9 },
    { id: 'var_02a', productId: 'prod_02', sku: 'DST-BAG-COG', size: 'Standard', color: 'Cognac Tan', colorHex: '#8C4E27', priceInr: 9800, discountPriceInr: 8490, stock: 14 },
    { id: 'var_02b', productId: 'prod_02', sku: 'DST-BAG-ESP', size: 'Standard', color: 'Espresso', colorHex: '#3B2820', priceInr: 9800, discountPriceInr: null, stock: 7 },
    { id: 'var_03a', productId: 'prod_03', sku: 'DST-CER-OBS', size: '600ml', color: 'Matte Obsidian', colorHex: '#1C1C1B', priceInr: 3490, discountPriceInr: 2990, stock: 32 },
    { id: 'var_03b', productId: 'prod_03', sku: 'DST-CER-STN', size: '600ml', color: 'Raw Stone', colorHex: '#D6D1C7', priceInr: 3490, discountPriceInr: null, stock: 15 },
    { id: 'var_04a', productId: 'prod_04', sku: 'DST-OVR-CHR-M', size: 'M', color: 'Charcoal', colorHex: '#27272A', priceInr: 4990, discountPriceInr: 4290, stock: 22 },
    { id: 'var_04b', productId: 'prod_04', sku: 'DST-OVR-CHR-L', size: 'L', color: 'Charcoal', colorHex: '#27272A', priceInr: 4990, discountPriceInr: 4290, stock: 19 },
    { id: 'var_04c', productId: 'prod_04', sku: 'DST-OVR-OLV-M', size: 'M', color: 'Olive Moss', colorHex: '#4A5240', priceInr: 4990, discountPriceInr: null, stock: 11 },
    { id: 'var_05a', productId: 'prod_05', sku: 'DST-LMP-BRS', size: 'Standard', color: 'Gunmetal & Brass', colorHex: '#B69354', priceInr: 11490, discountPriceInr: 9990, stock: 12 },
    { id: 'var_06a', productId: 'prod_06', sku: 'DST-TRY-ALU', size: '24cm', color: 'Anodized Charcoal', colorHex: '#2C2D30', priceInr: 2490, discountPriceInr: 1990, stock: 40 },
    { id: 'var_07a', productId: 'prod_07', sku: 'DST-DOP-KAK', size: '3.2L', color: 'Field Khaki', colorHex: '#7A725E', priceInr: 2890, discountPriceInr: 2490, stock: 26 },
    { id: 'var_08a', productId: 'prod_08', sku: 'DST-TEE-CHK-M', size: 'M', color: 'Chalk White', colorHex: '#EFECE6', priceInr: 1690, discountPriceInr: 1490, stock: 45 },
    { id: 'var_08b', productId: 'prod_08', sku: 'DST-TEE-INK-L', size: 'L', color: 'Ink Black', colorHex: '#18181B', priceInr: 1690, discountPriceInr: 1490, stock: 38 },
  ];

  const productImages = [
    { id: 'img_01a', productId: 'prod_01', url: '/src/assets/images/product_chronograph_watch_1796465782493.jpg', altText: 'DSTAR Meridian Chronograph on travertine', sortOrder: 1 },
    { id: 'img_01b', productId: 'prod_01', url: '/src/assets/images/hero_dstar_collection_1796465780807.jpg', altText: 'DSTAR Meridian Chronograph lifestyle studio view', sortOrder: 2 },
    { id: 'img_02a', productId: 'prod_02', url: '/src/assets/images/product_leather_tote_1796465782755.jpg', altText: 'Atelier Structured Leather Tote in Cognac Tan', sortOrder: 1 },
    { id: 'img_03a', productId: 'prod_03', url: '/src/assets/images/product_ceramic_pour_over_1796465782185.jpg', altText: 'Obsidian Stoneware Pour-Over Set', sortOrder: 1 },
    { id: 'img_04a', productId: 'prod_04', url: '/src/assets/images/product_merino_overshirt_1796465783741.jpg', altText: 'Heavyweight Twill Studio Overshirt in Charcoal', sortOrder: 1 },
    { id: 'img_05a', productId: 'prod_05', url: '/src/assets/images/product_brass_desk_lamp_1796465783990.jpg', altText: 'Axis Articulated Brass Desk Lamp', sortOrder: 1 },
  ];

  const users = [
    {
      id: 'usr_01',
      name: 'Aarav Mehta',
      email: 'aarav.mehta@example.in',
      phone: '+91 98201 44120',
      passwordHash: demoCustomerHash,
      preferredChannel: 'whatsapp' as const,
      createdAt: daysAgoIso(28),
    },
    {
      id: 'usr_02',
      name: 'Diya Krishnan',
      email: 'diya.k@example.in',
      phone: '+91 98450 78311',
      passwordHash: demoCustomerHash,
      preferredChannel: 'both' as const,
      createdAt: daysAgoIso(18),
    },
    {
      id: 'usr_03',
      name: 'Rohan Kapoor',
      email: 'rohan.kapoor@example.in',
      phone: '+91 98112 33019',
      passwordHash: demoCustomerHash,
      preferredChannel: 'email' as const,
      createdAt: daysAgoIso(4),
    },
    {
      id: 'usr_04',
      name: 'Meera Nair',
      email: 'meera.nair@example.in',
      phone: '+91 97400 19283',
      passwordHash: demoCustomerHash,
      preferredChannel: 'whatsapp' as const,
      createdAt: daysAgoIso(1),
    },
  ];

  const addresses = [
    {
      id: 'addr_01',
      userId: 'usr_01',
      fullName: 'Aarav Mehta',
      phone: '+91 98201 44120',
      line1: '402 Horizon Crest, Bandra West',
      line2: 'Near Pali Hill',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400050',
      isDefault: true,
    },
    {
      id: 'addr_02',
      userId: 'usr_02',
      fullName: 'Diya Krishnan',
      phone: '+91 98450 78311',
      line1: '18 Indiranagar 100 Feet Road',
      line2: 'HAL 2nd Stage',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      isDefault: true,
    },
  ];

  const orders = [
    {
      id: 'ord_1001',
      orderNumber: 'DST-2026-1001',
      userId: 'usr_01',
      guestEmail: 'aarav.mehta@example.in',
      guestPhone: '+91 98201 44120',
      shippingAddress: {
        fullName: 'Aarav Mehta',
        phone: '+91 98201 44120',
        email: 'aarav.mehta@example.in',
        line1: '402 Horizon Crest, Bandra West',
        line2: 'Near Pali Hill',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
      },
      subtotalInr: 12490,
      discountInr: 0,
      couponCode: null,
      taxableValueInr: 10584.75,
      gstAmountInr: 1905.25,
      cgstInr: 0,
      sgstInr: 0,
      igstInr: 1905.25,
      shippingInr: 0,
      totalInr: 12490,
      paymentMethod: 'razorpay' as const,
      paymentStatus: 'paid' as const,
      orderStatus: 'delivered' as const,
      trackingNumber: 'BLUEDART-88412091',
      courierName: 'BlueDart Express',
      razorpayOrderId: 'order_seed_1001',
      razorpayPaymentId: 'pay_seed_1001',
      preferredChannel: 'whatsapp' as const,
      createdAt: daysAgoIso(19),
      updatedAt: daysAgoIso(15),
    },
    {
      id: 'ord_1002',
      orderNumber: 'DST-2026-1002',
      userId: 'usr_02',
      guestEmail: 'diya.k@example.in',
      guestPhone: '+91 98450 78311',
      shippingAddress: {
        fullName: 'Diya Krishnan',
        phone: '+91 98450 78311',
        email: 'diya.k@example.in',
        line1: '18 Indiranagar 100 Feet Road',
        line2: 'HAL 2nd Stage',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038',
      },
      subtotalInr: 11480,
      discountInr: 1148,
      couponCode: 'DSTAR10',
      taxableValueInr: 8755.93,
      gstAmountInr: 1576.07,
      cgstInr: 788.03,
      sgstInr: 788.04,
      igstInr: 0,
      shippingInr: 0,
      totalInr: 10332,
      paymentMethod: 'razorpay' as const,
      paymentStatus: 'paid' as const,
      orderStatus: 'shipped' as const,
      trackingNumber: 'DELHIVERY-5590124',
      courierName: 'Delhivery Air',
      razorpayOrderId: 'order_seed_1002',
      razorpayPaymentId: 'pay_seed_1002',
      preferredChannel: 'both' as const,
      createdAt: daysAgoIso(7),
      updatedAt: daysAgoIso(5),
    },
    {
      id: 'ord_1003',
      orderNumber: 'DST-2026-1003',
      userId: 'usr_03',
      guestEmail: 'rohan.kapoor@example.in',
      guestPhone: '+91 98112 33019',
      shippingAddress: {
        fullName: 'Rohan Kapoor',
        phone: '+91 98112 33019',
        email: 'rohan.kapoor@example.in',
        line1: 'B-44 Defence Colony',
        line2: '',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110024',
      },
      subtotalInr: 9990,
      discountInr: 200,
      couponCode: 'WELCOME200',
      taxableValueInr: 8296.61,
      gstAmountInr: 1493.39,
      cgstInr: 0,
      sgstInr: 0,
      igstInr: 1493.39,
      shippingInr: 0,
      totalInr: 9790,
      paymentMethod: 'razorpay' as const,
      paymentStatus: 'paid' as const,
      orderStatus: 'packed' as const,
      trackingNumber: '',
      courierName: '',
      razorpayOrderId: 'order_seed_1003',
      razorpayPaymentId: 'pay_seed_1003',
      preferredChannel: 'email' as const,
      createdAt: daysAgoIso(2),
      updatedAt: daysAgoIso(1),
    },
    {
      id: 'ord_1004',
      orderNumber: 'DST-2026-1004',
      userId: 'usr_04',
      guestEmail: 'meera.nair@example.in',
      guestPhone: '+91 97400 19283',
      shippingAddress: {
        fullName: 'Meera Nair',
        phone: '+91 97400 19283',
        email: 'meera.nair@example.in',
        line1: '12th Main, Koramangala 4th Block',
        line2: '',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560034',
      },
      subtotalInr: 4290,
      discountInr: 0,
      couponCode: null,
      taxableValueInr: 3635.59,
      gstAmountInr: 654.41,
      cgstInr: 327.2,
      sgstInr: 327.21,
      igstInr: 0,
      shippingInr: 0,
      totalInr: 4290,
      paymentMethod: 'cod' as const,
      paymentStatus: 'pending' as const,
      orderStatus: 'placed' as const,
      trackingNumber: '',
      courierName: '',
      razorpayOrderId: null,
      razorpayPaymentId: null,
      preferredChannel: 'whatsapp' as const,
      createdAt: daysAgoIso(0, 3),
      updatedAt: daysAgoIso(0, 3),
    },
    {
      id: 'ord_1005',
      orderNumber: 'DST-2026-1005',
      userId: 'usr_01',
      guestEmail: 'aarav.mehta@example.in',
      guestPhone: '+91 98201 44120',
      shippingAddress: {
        fullName: 'Aarav Mehta',
        phone: '+91 98201 44120',
        email: 'aarav.mehta@example.in',
        line1: '402 Horizon Crest, Bandra West',
        line2: 'Near Pali Hill',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
      },
      subtotalInr: 4980,
      discountInr: 0,
      couponCode: null,
      taxableValueInr: 4220.34,
      gstAmountInr: 759.66,
      cgstInr: 0,
      sgstInr: 0,
      igstInr: 759.66,
      shippingInr: 0,
      totalInr: 4980,
      paymentMethod: 'razorpay' as const,
      paymentStatus: 'paid' as const,
      orderStatus: 'paid' as const,
      trackingNumber: '',
      courierName: '',
      razorpayOrderId: 'order_seed_1005',
      razorpayPaymentId: 'pay_seed_1005',
      preferredChannel: 'whatsapp' as const,
      createdAt: daysAgoIso(0, 6),
      updatedAt: daysAgoIso(0, 6),
    },
  ];

  const orderItems = [
    { id: 'oi_1', orderId: 'ord_1001', productId: 'prod_01', variantId: 'var_01a', productName: 'DSTAR Meridian Chronograph', sku: 'DST-WCH-SLT', variantLabel: '40mm · Slate Steel', quantity: 1, unitPriceInr: 12490, gstRate: 18, lineTotalInr: 12490 },
    { id: 'oi_2', orderId: 'ord_1002', productId: 'prod_02', variantId: 'var_02a', productName: 'Atelier Structured Leather Tote', sku: 'DST-BAG-COG', variantLabel: 'Standard · Cognac Tan', quantity: 1, unitPriceInr: 8490, gstRate: 18, lineTotalInr: 8490 },
    { id: 'oi_3', orderId: 'ord_1002', productId: 'prod_03', variantId: 'var_03a', productName: 'Obsidian Stoneware Pour-Over Set', sku: 'DST-CER-OBS', variantLabel: '600ml · Matte Obsidian', quantity: 1, unitPriceInr: 2990, gstRate: 12, lineTotalInr: 2990 },
    { id: 'oi_4', orderId: 'ord_1003', productId: 'prod_05', variantId: 'var_05a', productName: 'Axis Articulated Brass Desk Lamp', sku: 'DST-LMP-BRS', variantLabel: 'Standard · Gunmetal & Brass', quantity: 1, unitPriceInr: 9990, gstRate: 18, lineTotalInr: 9990 },
    { id: 'oi_5', orderId: 'ord_1004', productId: 'prod_04', variantId: 'var_04a', productName: 'Heavyweight Twill Studio Overshirt', sku: 'DST-OVR-CHR-M', variantLabel: 'M · Charcoal', quantity: 1, unitPriceInr: 4290, gstRate: 12, lineTotalInr: 4290 },
    { id: 'oi_6', orderId: 'ord_1005', productId: 'prod_03', variantId: 'var_03a', productName: 'Obsidian Stoneware Pour-Over Set', sku: 'DST-CER-OBS', variantLabel: '600ml · Matte Obsidian', quantity: 1, unitPriceInr: 2990, gstRate: 12, lineTotalInr: 2990 },
    { id: 'oi_7', orderId: 'ord_1005', productId: 'prod_06', variantId: 'var_06a', productName: 'Monolith Anodized Desk Tray', sku: 'DST-TRY-ALU', variantLabel: '24cm · Anodized Charcoal', quantity: 1, unitPriceInr: 1990, gstRate: 18, lineTotalInr: 1990 },
  ];

  const payments = [
    { id: 'pay_01', orderId: 'ord_1001', orderNumber: 'DST-2026-1001', provider: 'razorpay' as const, razorpayOrderId: 'order_seed_1001', razorpayPaymentId: 'pay_seed_1001', razorpaySignature: 'verified_hmac', method: 'UPI (GPay)', amountInr: 12490, status: 'paid' as const, webhookEventId: 'evt_seed_1001', createdAt: daysAgoIso(19) },
    { id: 'pay_02', orderId: 'ord_1002', orderNumber: 'DST-2026-1002', provider: 'razorpay' as const, razorpayOrderId: 'order_seed_1002', razorpayPaymentId: 'pay_seed_1002', razorpaySignature: 'verified_hmac', method: 'Visa Card', amountInr: 10332, status: 'paid' as const, webhookEventId: 'evt_seed_1002', createdAt: daysAgoIso(7) },
    { id: 'pay_03', orderId: 'ord_1003', orderNumber: 'DST-2026-1003', provider: 'razorpay' as const, razorpayOrderId: 'order_seed_1003', razorpayPaymentId: 'pay_seed_1003', razorpaySignature: 'verified_hmac', method: 'Netbanking (HDFC)', amountInr: 9790, status: 'paid' as const, webhookEventId: 'evt_seed_1003', createdAt: daysAgoIso(2) },
    { id: 'pay_04', orderId: 'ord_1004', orderNumber: 'DST-2026-1004', provider: 'cod' as const, razorpayOrderId: null, razorpayPaymentId: null, razorpaySignature: null, method: 'Cash on Delivery', amountInr: 4290, status: 'pending' as const, webhookEventId: null, createdAt: daysAgoIso(0, 3) },
    { id: 'pay_05', orderId: 'ord_1005', orderNumber: 'DST-2026-1005', provider: 'razorpay' as const, razorpayOrderId: 'order_seed_1005', razorpayPaymentId: 'pay_seed_1005', razorpaySignature: 'verified_hmac', method: 'UPI (PhonePe)', amountInr: 4980, status: 'paid' as const, webhookEventId: 'evt_seed_1005', createdAt: daysAgoIso(0, 6) },
  ];

  const coupons = [
    {
      id: 'cpn_01',
      code: 'DSTAR10',
      type: 'percent' as const,
      value: 10,
      minOrderInr: 2500,
      maxDiscountInr: 2000,
      usageLimit: 500,
      usedCount: 14,
      active: true,
      expiresAt: '2027-12-31T23:59:59.000Z',
    },
    {
      id: 'cpn_02',
      code: 'WELCOME200',
      type: 'flat' as const,
      value: 200,
      minOrderInr: 1499,
      maxDiscountInr: 200,
      usageLimit: 1000,
      usedCount: 28,
      active: true,
      expiresAt: '2027-12-31T23:59:59.000Z',
    },
  ];

  const notificationLogs = [
    {
      id: 'notif_01',
      orderId: 'ord_1002',
      orderNumber: 'DST-2026-1002',
      channel: 'whatsapp' as const,
      recipient: '+91 98450 78311',
      templateName: 'dstar_order_shipped_v1',
      status: 'sent' as const,
      providerMessageId: 'wamid.HBgMOTE5ODQ1MDc4MzEx',
      previewText: 'Hi Diya Krishnan, your DSTAR order DST-2026-1002 has shipped via Delhivery Air (Tracking: DELHIVERY-5590124).',
      createdAt: daysAgoIso(5),
    },
    {
      id: 'notif_02',
      orderId: 'ord_1003',
      orderNumber: 'DST-2026-1003',
      channel: 'email' as const,
      recipient: 'rohan.kapoor@example.in',
      templateName: 'order_confirmation_gst_invoice',
      status: 'sent' as const,
      providerMessageId: 'msg_smtp_9031',
      previewText: 'Tax Invoice & Order Confirmation for DST-2026-1003 (INR 9,790.00 Paid via Razorpay).',
      createdAt: daysAgoIso(2),
    },
    {
      id: 'notif_03',
      orderId: 'ord_1005',
      orderNumber: 'DST-2026-1005',
      channel: 'whatsapp' as const,
      recipient: '+91 98201 44120',
      templateName: 'dstar_order_confirmed_v1',
      status: 'sent' as const,
      providerMessageId: 'wamid.HBgMOTE5ODIwMTQ0MTIw',
      previewText: 'Thank you Aarav Mehta! Order DST-2026-1005 (INR 4,980.00) is confirmed. GST Invoice attached.',
      createdAt: daysAgoIso(0, 6),
    },
  ];

  // Seed lightweight traffic analytics over the last 14 days
  const samplePaths = [
    { path: '/', title: 'DSTAR Home' },
    { path: '/shop', title: 'Catalog' },
    { path: '/product/meridian-chronograph', title: 'Meridian Chronograph' },
    { path: '/product/atelier-leather-tote', title: 'Atelier Leather Tote' },
    { path: '/product/obsidian-pour-over-set', title: 'Obsidian Pour-Over Set' },
    { path: '/product/axis-brass-desk-lamp', title: 'Axis Brass Desk Lamp' },
    { path: '/checkout', title: 'Checkout' },
  ];
  const sampleSources = ['Direct', 'Instagram', 'Google Search', 'WhatsApp Share', 'Newsletter'];
  const sampleCities = ['Bengaluru', 'Mumbai', 'New Delhi', 'Hyderabad', 'Pune', 'Chennai'];
  const sampleDevices: Array<'Desktop' | 'Mobile' | 'Tablet'> = ['Mobile', 'Desktop', 'Mobile', 'Desktop', 'Tablet'];

  const sessions = Array.from({ length: 28 }).map((_, idx) => {
    const day = Math.floor(idx / 2);
    return {
      id: `sess_${idx + 1}`,
      visitorId: `vis_${(idx % 19) + 1}`,
      deviceType: sampleDevices[idx % sampleDevices.length],
      source: sampleSources[idx % sampleSources.length],
      city: sampleCities[idx % sampleCities.length],
      lastSeenAt: daysAgoIso(day, idx % 5),
      createdAt: daysAgoIso(day, (idx % 5) + 1),
    };
  });

  const pageViews = Array.from({ length: 64 }).map((_, idx) => {
    const p = samplePaths[idx % samplePaths.length];
    const sess = sessions[idx % sessions.length];
    return {
      id: `pv_${idx + 1}`,
      sessionId: sess.id,
      path: p.path,
      title: p.title,
      referrer: sess.source === 'Direct' ? '' : `https://${sess.source.toLowerCase().replace(/\s+/g, '')}.com`,
      source: sess.source,
      deviceType: sess.deviceType,
      city: sess.city,
      country: 'India',
      createdAt: daysAgoIso(idx % 14, idx % 10),
    };
  });

  return {
    users,
    adminUsers: [],
    addresses,
    categories,
    products,
    productVariants,
    productImages,
    carts: [],
    orders,
    orderItems,
    payments,
    coupons,
    wishlists: [{ id: 'wl_01', userId: 'usr_01', productId: 'prod_05', createdAt: daysAgoIso(5) }],
    notificationLogs,
    pageViews,
    sessions,
    storeSettings: {
      storeName: 'DSTAR',
      tagline: 'Precision Everyday Objects',
      legalName: 'DSTAR Studio Private Limited',
      gstin: '29AABCD4821F1Z5',
      registeredAddress: '42 Lavelle Road, Shanthala Nagar, Bengaluru, Karnataka 560001',
      stateName: 'Karnataka',
      supportEmail: 'care@dstarstudio.in',
      supportPhone: '+91 80 4129 8800',
      freeShippingThresholdInr: 2500,
      flatShippingInr: 149,
      razorpayEnabled: true,
      codEnabled: true,
      whatsappEnabled: true,
      emailEnabled: true,
      whatsappOrderTemplate: 'dstar_order_confirmed_v1',
      whatsappStatusTemplate: 'dstar_order_status_v1',
      emailOrderSubject: 'Your DSTAR Order Confirmation & GST Tax Invoice',
    },
  };
}

let dbCache: DatabaseSchema | null = null;

export function getDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      dbCache = JSON.parse(raw) as DatabaseSchema;
      return dbCache;
    }
  } catch (err) {
    console.error('Failed to read existing database, creating fresh seed:', err);
  }
  dbCache = createSeedDatabase();
  saveDb(dbCache);
  return dbCache;
}

export function saveDb(db: DatabaseSchema): void {
  dbCache = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.error('Failed to persist database:', err);
  }
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}
