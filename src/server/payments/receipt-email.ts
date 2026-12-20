import "server-only";
import { createAdminClient } from "../admin/client";
import { serverEnv } from "../env";
import { loadReceipt, renderReceiptPdf } from "./receipt";

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

const COPY = {
  fr: {
    subject: (n: string) => `Votre reçu Carrera ${n}`,
    hello: "Merci pour votre paiement.",
    item: "Article",
    total: "Total payé",
    attached: "Votre reçu est joint à ce message en PDF.",
  },
  en: {
    subject: (n: string) => `Your Carrera receipt ${n}`,
    hello: "Thank you for your payment.",
    item: "Item",
    total: "Total paid",
    attached: "Your receipt is attached to this message as a PDF.",
  },
};

/**
 * Emails the receipt once, with the PDF attached, through Resend. No-op without RESEND_API_KEY
 * or when the buyer has no email address (phone-only accounts see the receipt in the app).
 */
export async function sendReceiptEmail(orderId: string): Promise<boolean> {
  const env = serverEnv();
  if (!env.RESEND_API_KEY) return false;
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("user_id, receipt_emailed_at")
    .eq("id", orderId)
    .single();
  if (!order || order.receipt_emailed_at) return false;
  const { data: user } = await admin.auth.admin.getUserById(order.user_id);
  const email = user.user?.email;
  if (!email) return false;
  const { data: profile } = await admin
    .from("profiles")
    .select("locale")
    .eq("id", order.user_id)
    .single();
  const locale = profile?.locale === "en" ? "en" : "fr";
  const receipt = await loadReceipt(orderId, locale);
  if (!receipt) return false;
  const t = COPY[locale];
  const pdf = await renderReceiptPdf(receipt);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `receipt-${orderId}`,
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: t.subject(receipt.receiptNo),
      html: `<div style="font-family:Arial,sans-serif;max-width:520px"><h2 style="color:#0b3a5b">Carrera</h2><p>${t.hello}</p><p><strong>${t.item}:</strong> ${esc(receipt.item)}<br><strong>${t.total}:</strong> ${esc(receipt.amount)}<br><strong>${esc(receipt.receiptNo)}</strong></p><p>${t.attached}</p></div>`,
      attachments: [
        {
          filename: `${receipt.receiptNo}.pdf`,
          content: pdf.toString("base64"),
        },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return false;
  await admin
    .from("orders")
    .update({ receipt_emailed_at: new Date().toISOString() })
    .eq("id", orderId);
  return true;
}
