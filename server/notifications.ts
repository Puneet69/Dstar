import { getDb, newId, saveDb } from './db.ts';
import type { Order, NotificationLog } from './types.ts';

interface DispatchParams {
  order: Order;
  eventType: 'order_confirmed' | 'status_update';
}

function formatInr(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function dispatchOrderNotifications({ order, eventType }: DispatchParams): Promise<NotificationLog[]> {
  const db = getDb();
  const settings = db.storeSettings;
  const results: NotificationLog[] = [];

  const sendWhatsapp =
    settings.whatsappEnabled &&
    (order.preferredChannel === 'whatsapp' || order.preferredChannel === 'both') &&
    Boolean(order.guestPhone);

  const sendEmail =
    settings.emailEnabled &&
    (order.preferredChannel === 'email' || order.preferredChannel === 'both') &&
    Boolean(order.guestEmail);

  const messageText =
    eventType === 'order_confirmed'
      ? `Thank you ${order.shippingAddress.fullName}! Your DSTAR order ${order.orderNumber} (${formatInr(order.totalInr)}) is confirmed. GST Tax Invoice #INV-${order.orderNumber} is attached.`
      : `Update on DSTAR order ${order.orderNumber}: Status is now ${order.orderStatus.toUpperCase()}.${order.trackingNumber ? ` Tracking: ${order.trackingNumber} (${order.courierName || 'Courier'}).` : ''}`;

  if (sendWhatsapp) {
    const templateName =
      eventType === 'order_confirmed' ? settings.whatsappOrderTemplate : settings.whatsappStatusTemplate;
    let status: 'sent' | 'queued' | 'failed' = 'sent';
    let providerMessageId = `wamid.sim.${Date.now()}`;

    // Real Meta WhatsApp Cloud API call when credentials are configured
    const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (waToken && waPhoneId) {
      try {
        const cleanPhone = order.guestPhone.replace(/[^\d]/g, '');
        const resp = await fetch(`https://graph.facebook.com/v20.0/${waPhoneId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: cleanPhone,
            type: 'template',
            template: {
              name: templateName,
              language: { code: 'en' },
              components: [
                {
                  type: 'body',
                  parameters: [
                    { type: 'text', text: order.shippingAddress.fullName },
                    { type: 'text', text: order.orderNumber },
                    { type: 'text', text: order.orderStatus.toUpperCase() },
                  ],
                },
              ],
            },
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { messages?: Array<{ id: string }> };
          providerMessageId = data.messages?.[0]?.id || providerMessageId;
          status = 'sent';
        } else {
          status = 'failed';
        }
      } catch {
        status = 'failed';
      }
    }

    const log: NotificationLog = {
      id: newId('notif'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      channel: 'whatsapp',
      recipient: order.guestPhone,
      templateName,
      status,
      providerMessageId,
      previewText: messageText,
      createdAt: new Date().toISOString(),
    };
    db.notificationLogs.unshift(log);
    results.push(log);
  }

  if (sendEmail) {
    const templateName =
      eventType === 'order_confirmed' ? 'order_confirmation_gst_invoice' : 'order_status_update_email';
    const log: NotificationLog = {
      id: newId('notif'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      channel: 'email',
      recipient: order.guestEmail,
      templateName,
      status: 'sent',
      providerMessageId: `msg_${Date.now()}`,
      previewText: `${settings.emailOrderSubject} — ${messageText}`,
      createdAt: new Date().toISOString(),
    };
    db.notificationLogs.unshift(log);
    results.push(log);
  }

  saveDb(db);
  return results;
}
