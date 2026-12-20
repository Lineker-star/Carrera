"use client";

import { useFormatter } from "next-intl";
import { minorToMajor } from "@/lib/money";

export function Money({
  amount,
  currency = "XAF",
}: {
  amount: number;
  currency?: string;
}) {
  const format = useFormatter();
  return (
    <>
      {format.number(minorToMajor(amount, currency), {
        style: "currency",
        currency,
        maximumFractionDigits: currency === "XAF" ? 0 : 2,
      })}
    </>
  );
}
