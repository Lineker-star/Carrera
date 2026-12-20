import "server-only";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";
import { createAdminClient } from "../admin/client";
import { ReceiptDocument, type ReceiptData } from "../pdf/receipt-document";

const METHOD = {
  fr: {
    mtn_momo: "MTN Mobile Money",
    orange_money: "Orange Money",
    card: "Carte bancaire",
  },
  en: {
    mtn_momo: "MTN Mobile Money",
    orange_money: "Orange Money",
    card: "Card",
  },
} as const;

export function formatMinor(
  amount: number,
  currency: string,
  locale: "fr" | "en",
) {
  const digits = currency === "XAF" || currency === "XOF" ? 0 : 2;
  const value = digits === 0 ? amount : amount / 100;
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Receipt content for a succeeded order; null when it has not been paid. */
export async function loadReceipt(
  orderId: string,
  locale: "fr" | "en",
): Promise<(ReceiptData & { userId: string }) | null> {
  const admin = createAdminClient();
  const { data: o } = await admin
    .from("orders")
    .select(
      "user_id, amount_minor, currency, channel, provider_ref, receipt_no, paid_at, products(name)",
    )
    .eq("id", orderId)
    .eq("status", "succeeded")
    .maybeSingle();
  if (!o || !o.receipt_no || !o.paid_at) return null;
  const { data: p } = await admin
    .from("profiles")
    .select("full_name, handle")
    .eq("id", o.user_id)
    .single();
  const name = (o.products?.name ?? {}) as { en?: string; fr?: string };
  return {
    userId: o.user_id,
    locale,
    receiptNo: o.receipt_no,
    date: new Date(o.paid_at).toLocaleDateString(
      locale === "fr" ? "fr-FR" : "en-GB",
      {
        dateStyle: "long",
        timeZone: "Africa/Douala",
      },
    ),
    buyer: p?.full_name || p?.handle || "—",
    item: name[locale] ?? name.en ?? "—",
    amount: formatMinor(o.amount_minor, o.currency, locale),
    fee: null,
    method:
      METHOD[locale][(o.channel ?? "mtn_momo") as keyof (typeof METHOD)["fr"]],
    reference: o.provider_ref ?? o.receipt_no,
  };
}

export async function renderReceiptPdf(data: ReceiptData): Promise<Buffer> {
  return renderToBuffer(
    createElement(ReceiptDocument, {
      data,
    }) as unknown as ReactElement<DocumentProps>,
  );
}
