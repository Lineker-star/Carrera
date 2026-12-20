"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/features/network/use-action";
import { Link } from "@/i18n/navigation";
import {
  cancelGigQuote,
  deliverGigMilestone,
  disputeGigMilestone,
  leaveGigReview,
  releaseGigMilestone,
  requestGigQuote,
  respondGigQuote,
  submitGigQuote,
} from "@/server/actions/gigs";
import type { Milestone } from "@/server/queries/gigs";
import { Money } from "./money";

export function RequestQuoteForm({ listingId }: { listingId: string }) {
  const t = useTranslations("gigs.quote");
  const [brief, setBrief] = useState("");
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => requestGigQuote({ listingId, brief }),
          () => setBrief(""),
          t("requested"),
        );
      }}
    >
      <h2 className="text-base font-semibold">{t("requestTitle")}</h2>
      <div className="space-y-1">
        <label htmlFor="brief" className="text-sm font-medium">
          {t("brief")}
        </label>
        <Textarea
          id="brief"
          required
          minLength={10}
          maxLength={2000}
          value={brief}
          onChange={(ev) => setBrief(ev.target.value)}
          aria-describedby="brief-hint"
        />
        <p id="brief-hint" className="text-xs text-muted-foreground">
          {t("briefHint")}
        </p>
      </div>
      <Button
        type="submit"
        className="min-h-11"
        disabled={pending || brief.trim().length < 10}
      >
        {t("request")}
      </Button>
    </form>
  );
}

type Row = { title: string; amount: string };

export function SubmitQuoteForm({
  quoteId,
  initial,
}: {
  quoteId: string;
  initial: Milestone[];
}) {
  const t = useTranslations("gigs.quote");
  const [rows, setRows] = useState<Row[]>(
    initial.length
      ? initial.map((m) => ({ title: m.title, amount: String(m.amount_minor) }))
      : [{ title: "", amount: "" }],
  );
  const [days, setDays] = useState("7");
  const [note, setNote] = useState("");
  const { pending, run } = useAction();
  const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const set = (i: number, k: keyof Row, v: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            submitGigQuote({
              quoteId,
              days: Number(days),
              note,
              milestones: rows.map((r) => ({
                title: r.title,
                amount_minor: Number(r.amount),
              })),
            }),
          undefined,
          t("quoteSent"),
        );
      }}
    >
      <h2 className="text-base font-semibold">{t("writeQuote")}</h2>
      <p className="text-sm text-muted-foreground">{t("milestonesHint")}</p>
      <ul className="space-y-3">
        {rows.map((r, i) => (
          <li
            key={i}
            className="grid gap-2 sm:grid-cols-[1fr_9rem_auto] sm:items-end"
          >
            <div className="space-y-1">
              <label htmlFor={`m-title-${i}`} className="text-sm font-medium">
                {t("milestoneTitle", { n: i + 1 })}
              </label>
              <Input
                id={`m-title-${i}`}
                required
                minLength={2}
                maxLength={120}
                value={r.title}
                onChange={(ev) => set(i, "title", ev.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor={`m-amt-${i}`} className="text-sm font-medium">
                {t("milestoneAmount")}
              </label>
              <Input
                id={`m-amt-${i}`}
                type="number"
                required
                min={500}
                inputMode="numeric"
                value={r.amount}
                onChange={(ev) => set(i, "amount", ev.target.value)}
              />
            </div>
            {rows.length > 1 ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="min-h-11 min-w-11"
                aria-label={t("removeMilestone", { n: i + 1 })}
                onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {rows.length < 5 ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setRows((rs) => [...rs, { title: "", amount: "" }])}
        >
          <Plus aria-hidden="true" />
          {t("addMilestone")}
        </Button>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="q-days" className="text-sm font-medium">
            {t("days")}
          </label>
          <Input
            id="q-days"
            type="number"
            required
            min={1}
            max={365}
            value={days}
            onChange={(ev) => setDays(ev.target.value)}
          />
        </div>
        <p className="self-end text-sm font-semibold">
          {t("total")}: <Money amount={total} />
        </p>
      </div>
      <div className="space-y-1">
        <label htmlFor="q-note" className="text-sm font-medium">
          {t("note")}
        </label>
        <Textarea
          id="q-note"
          maxLength={1000}
          value={note}
          onChange={(ev) => setNote(ev.target.value)}
        />
      </div>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("sendQuote")}
      </Button>
    </form>
  );
}

export function ClientQuoteResponse({ quoteId }: { quoteId: string }) {
  const t = useTranslations("gigs.quote");
  const { pending, run } = useAction();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        className="min-h-11"
        disabled={pending}
        onClick={() => run(() => respondGigQuote({ quoteId, accept: true }))}
      >
        {t("accept")}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        onClick={() => run(() => respondGigQuote({ quoteId, accept: false }))}
      >
        {t("decline")}
      </Button>
    </div>
  );
}

export function CancelQuoteButton({ quoteId }: { quoteId: string }) {
  const t = useTranslations("gigs.quote");
  const { pending, run } = useAction();
  return (
    <Button
      type="button"
      variant="ghost"
      className="min-h-11"
      disabled={pending}
      onClick={() => run(() => cancelGigQuote(quoteId))}
    >
      {t("cancel")}
    </Button>
  );
}

export function MilestoneActions({
  quoteId,
  milestone,
  iAmClient,
}: {
  quoteId: string;
  milestone: Milestone;
  iAmClient: boolean;
}) {
  const t = useTranslations("gigs.milestone");
  const [note, setNote] = useState("");
  const [dispute, setDispute] = useState(false);
  const { pending, run } = useAction();
  const m = milestone;
  return (
    <div className="space-y-2">
      {iAmClient && m.status === "pending" && m.product_id ? (
        <Link
          href={`/checkout/${m.product_id}`}
          className={buttonVariants({ className: "min-h-11" })}
        >
          {t("fund")}
        </Link>
      ) : null}
      {!iAmClient && m.status === "funded" ? (
        <form
          className="space-y-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            run(
              () => deliverGigMilestone({ quoteId, milestoneId: m.id, note }),
              () => setNote(""),
              t("delivered"),
            );
          }}
        >
          <label htmlFor={`d-${m.id}`} className="text-sm font-medium">
            {t("deliveryNote")}
          </label>
          <Textarea
            id={`d-${m.id}`}
            maxLength={2000}
            value={note}
            onChange={(ev) => setNote(ev.target.value)}
          />
          <Button type="submit" className="min-h-11" disabled={pending}>
            {t("deliver")}
          </Button>
        </form>
      ) : null}
      {iAmClient && (m.status === "delivered" || m.status === "funded") ? (
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(
              () => releaseGigMilestone({ quoteId, milestoneId: m.id }),
              undefined,
              t("released"),
            )
          }
        >
          {t("release")}
        </Button>
      ) : null}
      {(m.status === "funded" || m.status === "delivered") && !dispute ? (
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={() => setDispute(true)}
        >
          {t("dispute")}
        </Button>
      ) : null}
      {dispute ? (
        <form
          className="space-y-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            run(
              () =>
                disputeGigMilestone({
                  quoteId,
                  milestoneId: m.id,
                  reason: note,
                }),
              () => setDispute(false),
              t("disputed"),
            );
          }}
        >
          <label htmlFor={`x-${m.id}`} className="text-sm font-medium">
            {t("disputeReason")}
          </label>
          <Textarea
            id={`x-${m.id}`}
            required
            minLength={10}
            maxLength={2000}
            value={note}
            onChange={(ev) => setNote(ev.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" className="min-h-11" disabled={pending}>
              {t("sendDispute")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              onClick={() => setDispute(false)}
            >
              {t("close")}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

export function ReviewForm({ quoteId }: { quoteId: string }) {
  const t = useTranslations("gigs.review");
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => leaveGigReview({ quoteId, rating, body }),
          undefined,
          t("thanks"),
        );
      }}
    >
      <h2 className="text-base font-semibold">{t("title")}</h2>
      <div className="space-y-1">
        <label htmlFor="rating" className="text-sm font-medium">
          {t("rating")}
        </label>
        <select
          id="rating"
          className="min-h-11 rounded-lg border bg-background px-2 text-sm"
          value={rating}
          onChange={(ev) => setRating(Number(ev.target.value))}
        >
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {t("stars", { count: n })}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="review-body" className="text-sm font-medium">
          {t("comment")}
        </label>
        <Textarea
          id="review-body"
          maxLength={1000}
          value={body}
          onChange={(ev) => setBody(ev.target.value)}
        />
      </div>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("send")}
      </Button>
    </form>
  );
}
