import { and, eq } from "drizzle-orm";
import * as schema from "./db/schema";
import { withStore } from "./tenant";

// Sends transactional email through Resend when RESEND_API_KEY is set.
// Otherwise the message is recorded in email_messages with status "logged"
// so the flow is fully testable without an external provider.

export type EmailKind =
  | "order_confirmation"
  | "shipping_confirmation"
  | "abandoned_cart"
  | "newsletter_welcome"
  | "password_reset"
  | "staff_invite";

export type SendEmailInput = {
  storeId: string;
  kind: EmailKind;
  to: string;
  subject: string;
  html: string;
};

export async function sendEmail(input: SendEmailInput): Promise<{ status: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "noobshop <onboarding@resend.dev>";
  // email_messages is RLS-protected: writes must run inside the store's
  // tenant transaction or a least-privilege app role will be rejected.
  const [record] = await withStore(input.storeId, (tx) =>
    tx
      .insert(schema.emailMessages)
      .values({ storeId: input.storeId, kind: input.kind, toEmail: input.to, subject: input.subject, html: input.html, status: apiKey ? "queued" : "logged" })
      .returning(),
  );

  if (!apiKey) return { status: "logged" };

  const markStatus = (set: Partial<typeof schema.emailMessages.$inferInsert>) =>
    withStore(input.storeId, (tx) =>
      tx
        .update(schema.emailMessages)
        .set(set)
        .where(and(eq(schema.emailMessages.id, record.id), eq(schema.emailMessages.storeId, input.storeId))),
    );

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [input.to], subject: input.subject, html: input.html }),
    });
    const body = (await res.json()) as { id?: string; message?: string };
    if (!res.ok) throw new Error(body.message ?? `Resend HTTP ${res.status}`);
    await markStatus({ status: "sent", providerId: body.id });
    return { status: "sent" };
  } catch (err) {
    await markStatus({ status: "failed", error: err instanceof Error ? err.message : String(err) });
    return { status: "failed" };
  }
}

function layout(storeName: string, body: string) {
  return `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px">
  <h2 style="margin:0 0 16px">${storeName}</h2>
  ${body}
  <p style="color:#888;font-size:12px;margin-top:32px">Sent by ${storeName} via noobshop</p>
</div>`;
}

export function orderConfirmationEmail(storeName: string, orderNumber: number, total: string, items: { title: string; quantity: number }[]) {
  const list = items.map((i) => `<li>${i.title} × ${i.quantity}</li>`).join("");
  return {
    subject: `Order #${orderNumber} confirmed`,
    html: layout(
      storeName,
      `<p>Thanks for your order! We're getting it ready.</p>
       <p><strong>Order #${orderNumber}</strong> — ${total}</p>
       <ul>${list}</ul>`,
    ),
  };
}

export function abandonedCartEmail(storeName: string, checkoutUrl: string, total: string) {
  return {
    subject: `You left something in your cart at ${storeName}`,
    html: layout(
      storeName,
      `<p>You left items worth ${total} in your cart. They're still waiting for you:</p>
       <p><a href="${checkoutUrl}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Complete your order</a></p>
       <p style="color:#888;font-size:12px">If you didn't expect this email, you can ignore it.</p>`,
    ),
  };
}

export function newsletterWelcomeEmail(storeName: string) {
  return {
    subject: `Welcome to ${storeName}`,
    html: layout(storeName, `<p>Thanks for subscribing to our newsletter. You'll hear from us when something new drops.</p>`),
  };
}

export function shippingConfirmationEmail(storeName: string, orderNumber: number, tracking: { company?: string | null; number: string; url?: string | null }) {
  return {
    subject: `Your order #${orderNumber} has shipped`,
    html: layout(
      storeName,
      `<p>Good news: order <strong>#${orderNumber}</strong> is on its way.</p>
       <p>${tracking.company ? `${tracking.company} · ` : ""}${tracking.number}</p>
       ${tracking.url ? `<p><a href="${tracking.url}">Track your package</a></p>` : ""}`,
    ),
  };
}

