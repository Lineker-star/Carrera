import "server-only";
import { createElement } from "react";
import { publicEnv } from "@/lib/env";
import { createAdminClient } from "../admin/client";
import { emailConfigured, sendEmail } from "../email/send";
import { ReceiptEmail } from "../email/templates";
import { loadReceipt, renderReceiptPdf } from "./receipt";

/**
 * Emails the receipt once, with the PDF attached. No-op without RESEND_API_KEY or when the buyer
 * has no email address (phone-only accounts download the receipt in the app).
 */
export async function sendReceiptEmail(orderId: string): Promise<boolean> {
  if (!emailConfigured()) return false;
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
  const pdf = await renderReceiptPdf(receipt);
  const prefsUrl = `${publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/${locale}/settings/notifications`;
  const res = await sendEmail({
    to: email,
    subject:
      locale === "fr"
        ? `Votre reçu Carreraa ${receipt.receiptNo}`
        : `Your Carreraa receipt ${receipt.receiptNo}`,
    react: createElement(ReceiptEmail, {
      locale,
      receiptNo: receipt.receiptNo,
      item: receipt.item,
      amount: receipt.amount,
      prefsUrl,
    }),
    attachments: [
      {
        filename: `${receipt.receiptNo}.pdf`,
        content: pdf,
        contentType: "application/pdf",
      },
    ],
    unsubscribeUrl: prefsUrl,
    idempotencyKey: `receipt-${orderId}`,
  });
  if (!res.ok) return false;
  await admin
    .from("orders")
    .update({ receipt_emailed_at: new Date().toISOString() })
    .eq("id", orderId);
  return true;
}
