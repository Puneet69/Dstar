import { jsPDF } from 'jspdf';
import type { Order, StoreSettings } from '../types.ts';

function inrText(n: number): string {
  return `INR ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function downloadOrderInvoicePdf(order: Order, settings: StoreSettings) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 48;

  // Header band
  doc.setFillColor(20, 20, 19);
  doc.rect(0, 0, pageW, 86, 'F');

  // Star emblem in Warm Brass (#B68D40)
  doc.setFillColor(182, 141, 64);
  doc.circle(48, 43, 8, 'F');

  doc.setTextColor(250, 250, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('DSTAR', 66, 50);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(200, 196, 188);
  doc.text('TAX INVOICE / RECEIPT', pageW - 44, 38, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(250, 250, 248);
  doc.text(`INV-${order.orderNumber}`, pageW - 44, 54, { align: 'right' });

  y = 114;

  // Seller & Invoice Meta
  doc.setTextColor(20, 20, 19);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(settings.legalName, 44, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 86);
  doc.text(`GSTIN: ${settings.gstin}`, 44, y + 14);
  doc.text(settings.registeredAddress, 44, y + 28, { maxWidth: 260 });
  doc.text(`${settings.supportEmail} · ${settings.supportPhone}`, 44, y + 54);

  // Order metadata right
  doc.setTextColor(20, 20, 19);
  doc.setFont('helvetica', 'bold');
  doc.text('Order Details', 350, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(90, 90, 86);
  doc.text(`Order Number: ${order.orderNumber}`, 350, y + 14);
  doc.text(`Date: ${new Date(order.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}`, 350, y + 28);
  doc.text(`Payment: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus.toUpperCase()})`, 350, y + 42);
  if (order.razorpayPaymentId) {
    doc.text(`Payment Ref: ${order.razorpayPaymentId}`, 350, y + 56);
  }

  y += 86;

  // Divider
  doc.setDrawColor(228, 226, 220);
  doc.line(44, y, pageW - 44, y);
  y += 22;

  // Bill / Ship To
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(20, 20, 19);
  doc.text('Billed & Shipped To', 44, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 56);
  const addr = order.shippingAddress;
  doc.text(addr.fullName, 44, y + 15);
  doc.text(`${addr.line1}${addr.line2 ? `, ${addr.line2}` : ''}`, 44, y + 29);
  doc.text(`${addr.city}, ${addr.state} - ${addr.pincode}`, 44, y + 43);
  doc.text(`Phone: ${addr.phone} · Email: ${addr.email || order.guestEmail}`, 44, y + 57);

  y += 82;

  // Table header
  doc.setFillColor(244, 242, 237);
  doc.rect(44, y, pageW - 88, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(20, 20, 19);
  doc.text('ITEM / SKU', 52, y + 15);
  doc.text('QTY', 320, y + 15, { align: 'right' });
  doc.text('GST %', 380, y + 15, { align: 'right' });
  doc.text('RATE', 455, y + 15, { align: 'right' });
  doc.text('AMOUNT', pageW - 52, y + 15, { align: 'right' });

  y += 38;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  for (const item of order.items) {
    doc.setTextColor(20, 20, 19);
    doc.text(`${item.productName}`, 52, y);
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 104);
    doc.text(`${item.sku} · ${item.variantLabel}`, 52, y + 12);

    doc.setFontSize(9);
    doc.setTextColor(20, 20, 19);
    doc.text(String(item.quantity), 320, y + 4, { align: 'right' });
    doc.text(`${item.gstRate}%`, 380, y + 4, { align: 'right' });
    doc.text(inrText(item.unitPriceInr), 455, y + 4, { align: 'right' });
    doc.text(inrText(item.lineTotalInr), pageW - 52, y + 4, { align: 'right' });

    y += 30;
    doc.setDrawColor(240, 238, 233);
    doc.line(44, y - 8, pageW - 44, y - 8);
  }

  y += 14;

  // Totals block
  const summaryX = 330;
  const valX = pageW - 52;
  const rows: Array<[string, string, boolean?]> = [
    ['Subtotal (MRP/Selling)', inrText(order.subtotalInr)],
    ...(order.discountInr > 0 ? [[`Discount (${order.couponCode || 'Promo'})`, `- ${inrText(order.discountInr)}`] as [string, string]] : []),
    ['Taxable Value', inrText(order.taxableValueInr)],
    ...(order.cgstInr > 0
      ? [
          ['CGST (Intra-State)', inrText(order.cgstInr)] as [string, string],
          ['SGST (Intra-State)', inrText(order.sgstInr)] as [string, string],
        ]
      : [['IGST (Inter-State)', inrText(order.igstInr)] as [string, string]]),
    ['Shipping Charges', order.shippingInr === 0 ? 'FREE' : inrText(order.shippingInr)],
    ['Total Paid / Payable', inrText(order.totalInr), true],
  ];

  for (const [label, value, bold] of rows) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11 : 9);
    doc.setTextColor(bold ? 20 : 85, bold ? 20 : 85, bold ? 19 : 80);
    if (bold) {
      doc.setDrawColor(20, 20, 19);
      doc.line(summaryX, y - 10, valX, y - 10);
      y += 4;
    }
    doc.text(label, summaryX, y);
    doc.text(value, valX, y, { align: 'right' });
    y += 18;
  }

  y += 24;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 114);
  doc.text('This is a computer-generated GST tax invoice and does not require a physical signature.', 44, y);
  doc.text(`Thank you for choosing ${settings.storeName}.`, 44, y + 14);

  doc.save(`DSTAR-Invoice-${order.orderNumber}.pdf`);
}
