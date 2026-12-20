"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/features/network/use-action";
import {
  adminDecideInvestor,
  adminSaveFunding,
  adminSaveResource,
  adminSetStartupStatus,
} from "@/server/actions/hub";
import { FUNDING_KINDS, RESOURCE_KINDS, splitList } from "./constants";

export function ResourceForm() {
  const t = useTranslations("hub.admin");
  const [f, setF] = useState({
    slug: "",
    kind: "guide" as (typeof RESOURCE_KINDS)[number],
    titleEn: "",
    titleFr: "",
    sumEn: "",
    sumFr: "",
    bodyEn: "",
    bodyFr: "",
    tags: "",
    published: true,
  });
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) =>
    setF((s) => ({ ...s, [k]: ev.target.value }));
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            adminSaveResource({
              id: null,
              slug: f.slug,
              kind: f.kind,
              title: { en: f.titleEn, fr: f.titleFr },
              summary: { en: f.sumEn, fr: f.sumFr },
              body: { en: f.bodyEn, fr: f.bodyFr },
              tags: splitList(f.tags, 8),
              published: f.published,
            }),
          () =>
            setF((s) => ({
              ...s,
              slug: "",
              titleEn: "",
              titleFr: "",
              sumEn: "",
              sumFr: "",
              bodyEn: "",
              bodyFr: "",
              tags: "",
            })),
          t("saved"),
        );
      }}
    >
      <h2 className="text-lg font-semibold">{t("addResource")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="r-slug" className="text-sm font-medium">
            {t("slug")}
          </label>
          <Input
            id="r-slug"
            required
            pattern="[a-z0-9][a-z0-9\-]{2,80}"
            value={f.slug}
            onChange={set("slug")}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="r-kind" className="text-sm font-medium">
            {t("kind")}
          </label>
          <select
            id="r-kind"
            className="min-h-11 w-full rounded-lg border bg-background px-2 text-sm"
            value={f.kind}
            onChange={set("kind")}
          >
            {RESOURCE_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`resourceKinds.${k}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {(["En", "Fr"] as const).map((L) => (
        <fieldset key={L} className="space-y-2 rounded-lg border p-3">
          <legend className="px-1 text-sm font-semibold">
            {L === "En" ? "English" : "Français"}
          </legend>
          <div className="space-y-1">
            <label htmlFor={`r-title-${L}`} className="text-sm font-medium">
              {t("titleField")}
            </label>
            <Input
              id={`r-title-${L}`}
              required
              value={f[`title${L}` as "titleEn"]}
              onChange={set(`title${L}` as "titleEn")}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`r-sum-${L}`} className="text-sm font-medium">
              {t("summary")}
            </label>
            <Input
              id={`r-sum-${L}`}
              required
              value={f[`sum${L}` as "sumEn"]}
              onChange={set(`sum${L}` as "sumEn")}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`r-body-${L}`} className="text-sm font-medium">
              {t("body")}
            </label>
            <Textarea
              id={`r-body-${L}`}
              required
              value={f[`body${L}` as "bodyEn"]}
              onChange={set(`body${L}` as "bodyEn")}
            />
          </div>
        </fieldset>
      ))}
      <div className="space-y-1">
        <label htmlFor="r-tags" className="text-sm font-medium">
          {t("tags")}
        </label>
        <Input id="r-tags" value={f.tags} onChange={set("tags")} />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={f.published}
          onChange={(ev) =>
            setF((s) => ({ ...s, published: ev.target.checked }))
          }
        />
        {t("publish")}
      </label>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("saveResource")}
      </Button>
    </form>
  );
}

export function FundingForm() {
  const t = useTranslations("hub.admin");
  const [f, setF] = useState({
    kind: "grant" as (typeof FUNDING_KINDS)[number],
    org: "",
    titleEn: "",
    titleFr: "",
    descEn: "",
    descFr: "",
    min: "",
    max: "",
    deadline: "",
    link: "",
    sectors: "",
    published: true,
  });
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) =>
    setF((s) => ({ ...s, [k]: ev.target.value }));
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            adminSaveFunding({
              id: null,
              kind: f.kind,
              organization: f.org,
              title: { en: f.titleEn, fr: f.titleFr },
              description: { en: f.descEn, fr: f.descFr },
              min: f.min ? Number(f.min) : null,
              max: f.max ? Number(f.max) : null,
              deadline: f.deadline || null,
              link: f.link,
              sectors: splitList(f.sectors),
              published: f.published,
            }),
          () =>
            setF((s) => ({
              ...s,
              org: "",
              titleEn: "",
              titleFr: "",
              descEn: "",
              descFr: "",
              min: "",
              max: "",
              deadline: "",
              link: "",
              sectors: "",
            })),
          t("saved"),
        );
      }}
    >
      <h2 className="text-lg font-semibold">{t("addFunding")}</h2>
      <p className="text-sm text-muted-foreground">{t("fundingRule")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="f-kind" className="text-sm font-medium">
            {t("kind")}
          </label>
          <select
            id="f-kind"
            className="min-h-11 w-full rounded-lg border bg-background px-2 text-sm"
            value={f.kind}
            onChange={set("kind")}
          >
            {FUNDING_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`fundingKinds.${k}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="f-org" className="text-sm font-medium">
            {t("organization")}
          </label>
          <Input id="f-org" required value={f.org} onChange={set("org")} />
        </div>
      </div>
      {(["En", "Fr"] as const).map((L) => (
        <fieldset key={L} className="space-y-2 rounded-lg border p-3">
          <legend className="px-1 text-sm font-semibold">
            {L === "En" ? "English" : "Français"}
          </legend>
          <div className="space-y-1">
            <label htmlFor={`f-title-${L}`} className="text-sm font-medium">
              {t("titleField")}
            </label>
            <Input
              id={`f-title-${L}`}
              required
              value={f[`title${L}` as "titleEn"]}
              onChange={set(`title${L}` as "titleEn")}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`f-desc-${L}`} className="text-sm font-medium">
              {t("description")}
            </label>
            <Textarea
              id={`f-desc-${L}`}
              required
              value={f[`desc${L}` as "descEn"]}
              onChange={set(`desc${L}` as "descEn")}
            />
          </div>
        </fieldset>
      ))}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor="f-min" className="text-sm font-medium">
            {t("amountMin")}
          </label>
          <Input
            id="f-min"
            type="number"
            min={0}
            value={f.min}
            onChange={set("min")}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="f-max" className="text-sm font-medium">
            {t("amountMax")}
          </label>
          <Input
            id="f-max"
            type="number"
            min={0}
            value={f.max}
            onChange={set("max")}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="f-deadline" className="text-sm font-medium">
            {t("deadline")}
          </label>
          <Input
            id="f-deadline"
            type="date"
            value={f.deadline}
            onChange={set("deadline")}
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="f-link" className="text-sm font-medium">
            {t("link")}
          </label>
          <Input
            id="f-link"
            type="url"
            required
            placeholder="https://"
            value={f.link}
            onChange={set("link")}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="f-sectors" className="text-sm font-medium">
            {t("sectors")}
          </label>
          <Input id="f-sectors" value={f.sectors} onChange={set("sectors")} />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={f.published}
          onChange={(ev) =>
            setF((s) => ({ ...s, published: ev.target.checked }))
          }
        />
        {t("publish")}
      </label>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("saveFunding")}
      </Button>
    </form>
  );
}

export function InvestorDecision({ userId }: { userId: string }) {
  const t = useTranslations("hub.admin");
  const { pending, run } = useAction();
  return (
    <div className="flex gap-2">
      <Button
        type="button"
        className="min-h-11"
        disabled={pending}
        onClick={() => run(() => adminDecideInvestor({ userId, verify: true }))}
      >
        {t("verify")}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        onClick={() =>
          run(() => adminDecideInvestor({ userId, verify: false }))
        }
      >
        {t("reject")}
      </Button>
    </div>
  );
}

export function StartupModeration({
  id,
  status,
}: {
  id: string;
  status: "published" | "hidden";
}) {
  const t = useTranslations("hub.admin");
  const [reason, setReason] = useState("");
  const { pending, run } = useAction();
  return (
    <div className="flex flex-wrap items-end gap-2">
      {status === "published" ? (
        <>
          <div className="space-y-1">
            <label htmlFor={`h-${id}`} className="text-xs font-medium">
              {t("hideReason")}
            </label>
            <Input
              id={`h-${id}`}
              value={reason}
              onChange={(ev) => setReason(ev.target.value)}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending || !reason.trim()}
            onClick={() =>
              run(() => adminSetStartupStatus({ id, status: "hidden", reason }))
            }
          >
            {t("hide")}
          </Button>
        </>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() =>
              adminSetStartupStatus({ id, status: "published", reason: "" }),
            )
          }
        >
          {t("unhide")}
        </Button>
      )}
    </div>
  );
}
