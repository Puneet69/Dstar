import React, { useState } from 'react';
import { Check, Download, Mail, MapPin, Phone } from 'lucide-react';
import { DstarLogo, downloadLogoPng, downloadLogoSvg } from './DstarLogo.tsx';
import type { StoreSettings } from '../types.ts';

export const BrandGuidePage: React.FC = () => {
  const palette = [
    { name: 'Obsidian Ink', role: 'Primary Brand & CTAs', hex: '#141413' },
    { name: 'Warm Brass', role: 'Star Accent & Highlights', hex: '#B68D40' },
    { name: 'Travertine Canvas', role: 'Primary Light Background', hex: '#FAFAF8' },
    { name: 'Limestone Surface', role: 'Cards & Structural Containers', hex: '#F3F1EA' },
    { name: 'Hairline Stone', role: 'Borders & Dividers', hex: '#E5E3DC' },
    { name: 'Slate Muted', role: 'Secondary Metadata', hex: '#5C5B57' },
  ];

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-12 space-y-14">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-mono text-[#B68D40] tracking-widest uppercase">
          Brand Identity System
        </p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413]">
          DSTAR Visual Identity &amp; Logo Assets
        </h1>
        <p className="text-base text-[#5C5B57] leading-relaxed">
          The DSTAR mark pairs an architectural geometric &ldquo;D&rdquo; enclosing a four-point
          guiding star with a tracked grotesque wordmark. Download SVG vectors or high-resolution
          PNG files for packaging, invoices, favicons, and digital media.
        </p>
      </div>

      {/* Logo Lockups */}
      <section className="space-y-6">
        <h2 className="text-lg font-semibold text-[#141413]">Logo Versions &amp; Exports</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Full Color */}
          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs font-medium text-[#5C5B57] mb-4">01. Full-Color Wordmark</p>
              <div className="h-28 bg-[#FAFAF8] border border-[#E5E3DC] rounded flex items-center justify-center p-4">
                <DstarLogo variant="full-color" height={34} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadLogoSvg('full-color', false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#141413] text-[#141413] rounded hover:bg-[#141413] hover:text-white transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> SVG
              </button>
              <button
                type="button"
                onClick={() => downloadLogoPng('full-color', false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#141413] text-white rounded hover:bg-[#2A2A28] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> PNG (4x)
              </button>
            </div>
          </div>

          {/* Monochrome Dark & Light */}
          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs font-medium text-[#5C5B57] mb-4">02. Monochrome (Inverted)</p>
              <div className="h-28 bg-[#141413] rounded flex items-center justify-center p-4">
                <DstarLogo variant="monochrome" inverted height={34} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadLogoSvg('monochrome', true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#141413] text-[#141413] rounded hover:bg-[#141413] hover:text-white transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> SVG
              </button>
              <button
                type="button"
                onClick={() => downloadLogoPng('monochrome', true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#141413] text-white rounded hover:bg-[#2A2A28] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> PNG (4x)
              </button>
            </div>
          </div>

          {/* Icon Only / Favicon */}
          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs font-medium text-[#5C5B57] mb-4">03. Icon-Only / Favicon</p>
              <div className="h-28 bg-[#F3F1EA] border border-[#E5E3DC] rounded flex items-center justify-center p-4">
                <DstarLogo variant="icon" height={52} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadLogoSvg('icon', false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#141413] text-[#141413] rounded hover:bg-[#141413] hover:text-white transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> SVG
              </button>
              <button
                type="button"
                onClick={() => downloadLogoPng('icon', false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#141413] text-white rounded hover:bg-[#2A2A28] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> PNG (4x)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Color Palette */}
      <section className="space-y-6">
        <h2 className="text-lg font-semibold text-[#141413]">Color Palette (60-30-10 Discipline)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {palette.map((c) => (
            <div key={c.hex} className="border border-[#E5E3DC] bg-white rounded-lg overflow-hidden">
              <div className="h-20 border-b border-[#E5E3DC]" style={{ backgroundColor: c.hex }} />
              <div className="p-3 space-y-1">
                <p className="text-xs font-semibold text-[#141413]">{c.name}</p>
                <p className="text-[11px] font-mono text-[#5C5B57]">{c.hex}</p>
                <p className="text-[11px] text-[#7A7973]">{c.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Typography */}
      <section className="space-y-4 border-t border-[#E5E3DC] pt-10">
        <h2 className="text-lg font-semibold text-[#141413]">Typography Pairing</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-2">
            <p className="text-xs font-mono text-[#B68D40]">Display &amp; Headings</p>
            <p className="text-2xl font-display font-semibold text-[#141413]">Plus Jakarta Sans</p>
            <p className="text-xs text-[#5C5B57]">
              Geometric precision with balanced aperture proportions for headlines and brand marks.
            </p>
          </div>
          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-2">
            <p className="text-xs font-mono text-[#B68D40]">Body &amp; Editorial Copy</p>
            <p className="text-2xl font-sans font-medium text-[#141413]">DM Sans</p>
            <p className="text-xs text-[#5C5B57]">
              High legibility across product specs, checkout forms, and legal policies.
            </p>
          </div>
          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-2">
            <p className="text-xs font-mono text-[#B68D40]">INR Prices, SKUs &amp; GST</p>
            <p className="text-2xl font-mono font-medium tabular-nums text-[#141413]">
              JetBrains Mono
            </p>
            <p className="text-xs text-[#5C5B57]">
              Strict tabular numerals for aligned pricing, invoice totals, and order IDs.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export const StaticInfoPage: React.FC<{
  slug: 'about' | 'contact' | 'shipping' | 'refund' | 'privacy' | 'terms';
  settings: StoreSettings;
}> = ({ slug, settings }) => {
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const pages: Record<string, { title: string; subtitle: string; body: string[] }> = {
    about: {
      title: 'About DSTAR Studio',
      subtitle: 'Designed in Bengaluru. Built for daily permanence.',
      body: [
        `${settings.legalName} designs and manufactures everyday carry objects, timepieces, desk lighting, and organic cotton garments sold exclusively through our direct portal.`,
        'By selling directly to customers without wholesale markups or marketplace middlemen, we invest directly in 316L surgical steel, vegetable-tanned hides, high-fired stoneware, and long-staple Indian textiles.',
        `Every order ships from our Bengaluru fulfillment studio with GST tax invoicing (GSTIN: ${settings.gstin}) and insured pan-India courier coverage.`,
      ],
    },
    shipping: {
      title: 'Shipping & Delivery Policy',
      subtitle: 'Insured express courier across all serviceable Indian PIN codes.',
      body: [
        `Complimentary shipping is automatically applied on all orders above ₹${settings.freeShippingThresholdInr.toLocaleString('en-IN')}. Orders below this threshold carry a flat ₹${settings.flatShippingInr} insured shipping fee.`,
        'Orders placed before 2:00 PM IST on business days are packed and dispatched the same evening via BlueDart Express or Delhivery Air.',
        'Estimated delivery timelines: Metro cities (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Chennai, Pune) in 2–3 business days; rest of India in 4–6 business days.',
      ],
    },
    refund: {
      title: 'Returns & Refund Policy',
      subtitle: '14-day hassle-free return and exchange guarantee.',
      body: [
        'Unused items in original packaging with intact tags and protective seals can be returned or exchanged within 14 days of delivery.',
        'For prepaid Razorpay orders (UPI, cards, netbanking), approved refunds are initiated immediately to the original payment method and reflect within 5–7 business days.',
        'For Cash on Delivery orders, refunds are processed via instant UPI or NEFT transfer upon quality inspection at our Bengaluru studio.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'Respecting your personal data and payment security.',
      body: [
        'We collect only the information required to process orders, generate GST tax invoices, and send order updates on your chosen WhatsApp or Email channel.',
        'All online payments are processed securely through Razorpay with 256-bit TLS encryption and cryptographic signature verification. DSTAR never stores card numbers or UPI PINs.',
        'We do not sell, rent, or trade customer contact details with third-party data brokers.',
      ],
    },
    terms: {
      title: 'Terms of Service',
      subtitle: 'Governing use of the DSTAR direct storefront.',
      body: [
        `This website is operated by ${settings.legalName}, registered at ${settings.registeredAddress}.`,
        'All listed prices are in Indian Rupees (INR) and are inclusive of applicable Goods and Services Tax (GST).',
        'In the event of a pricing error or unexpected inventory shortage, DSTAR reserves the right to cancel the affected line item and issue a full refund immediately.',
      ],
    },
    contact: {
      title: 'Contact DSTAR Care',
      subtitle: 'Direct studio support Monday through Saturday, 10 AM – 7 PM IST.',
      body: [],
    },
  };

  const current = pages[slug];

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2 border-b border-[#E5E3DC] pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-[#141413]">{current.title}</h1>
        <p className="text-sm text-[#5C5B57]">{current.subtitle}</p>
      </div>

      {slug !== 'contact' ? (
        <div className="space-y-5 text-[15px] leading-relaxed text-[#3D3C38]">
          {current.body.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-5">
            <div className="border border-[#E5E3DC] bg-white rounded-lg p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#B68D40] mt-1 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-[#5C5B57]">Customer Care Email</p>
                  <p className="text-sm font-medium text-[#141413]">{settings.supportEmail}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#B68D40] mt-1 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-[#5C5B57]">Studio Concierge</p>
                  <p className="text-sm font-mono text-[#141413]">{settings.supportPhone}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#B68D40] mt-1 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-[#5C5B57]">Flagship Studio &amp; Dispatch</p>
                  <p className="text-sm text-[#141413]">{settings.registeredAddress}</p>
                  <p className="text-xs font-mono text-[#5C5B57] mt-1">GSTIN: {settings.gstin}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="border border-[#E5E3DC] bg-white rounded-lg p-6">
            {contactSubmitted ? (
              <div className="py-8 text-center space-y-2">
                <Check className="w-8 h-8 text-[#16A34A] mx-auto" />
                <h2 className="text-base font-semibold text-[#141413]">Message Received</h2>
                <p className="text-xs text-[#5C5B57]">
                  Our Bengaluru studio team will respond within 1 business day.
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSubmitted(true);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-[#3D3C38] mb-1">Name</label>
                  <input
                    required
                    type="text"
                    className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md bg-[#FAFAF8]"
                    placeholder="Your full name"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D3C38] mb-1">Email</label>
                  <input
                    required
                    type="email"
                    className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md bg-[#FAFAF8]"
                    placeholder="you@example.in"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D3C38] mb-1">Message</label>
                  <textarea
                    required
                    rows={4}
                    className="w-full px-3 py-2 text-sm border border-[#DDDAD0] rounded-md bg-[#FAFAF8]"
                    placeholder="Order number or product question..."
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-[#141413] text-white text-sm font-medium rounded-md hover:bg-[#2A2A28] transition-colors cursor-pointer"
                >
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
