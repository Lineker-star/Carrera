"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import {
  deleteBanner,
  deleteFaq,
  saveBanner,
  saveFaq,
} from "@/server/actions/admin";

type Bi = { en: string; fr: string };

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function BannerForm({
  banner,
}: {
  banner?: {
    id: string;
    message: Bi;
    level: string;
    link: string | null;
    active: boolean;
  };
}) {
  const t = useTranslations("admin.content");
  const err = useErr();
  const router = useRouter();
  const [en, setEn] = useState(banner?.message.en ?? "");
  const [fr, setFr] = useState(banner?.message.fr ?? "");
  const [level, setLevel] = useState(banner?.level ?? "info");
  const [link, setLink] = useState(banner?.link ?? "");
  const [active, setActive] = useState(banner?.active ?? true);
  const [pending, start] = useTransition();
  const k = banner?.id ?? "new";
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await saveBanner({
            id: banner?.id,
            message: { en, fr },
            level,
            link,
            active,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          if (!banner) {
            setEn("");
            setFr("");
            setLink("");
          }
          router.refresh();
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`b-en-${k}`}>{t("bannerEn")}</Label>
          <Input
            id={`b-en-${k}`}
            value={en}
            maxLength={280}
            required
            onChange={(e) => setEn(e.target.value)}
            className="min-h-11"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`b-fr-${k}`}>{t("bannerFr")}</Label>
          <Input
            id={`b-fr-${k}`}
            value={fr}
            maxLength={280}
            required
            onChange={(e) => setFr(e.target.value)}
            className="min-h-11"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`b-level-${k}`}>{t("level")}</Label>
          <select
            id={`b-level-${k}`}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
          >
            <option value="info">{t("levelInfo")}</option>
            <option value="warning">{t("levelWarning")}</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`b-link-${k}`}>{t("link")}</Label>
          <Input
            id={`b-link-${k}`}
            value={link}
            maxLength={300}
            placeholder="/jobs"
            onChange={(e) => setLink(e.target.value)}
            className="min-h-11"
          />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="size-4"
        />
        {t("active")}
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="min-h-11">
          {banner ? t("save") : t("addBanner")}
        </Button>
        {banner ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className="min-h-11"
            onClick={() =>
              start(async () => {
                const res = await deleteBanner(banner.id);
                if (!res.ok) return void toast.error(err(res.error.code));
                router.refresh();
              })
            }
          >
            {t("delete")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function FaqForm({
  faq,
}: {
  faq?: {
    id: string;
    question: Bi;
    answer: Bi;
    position: number;
    published: boolean;
  };
}) {
  const t = useTranslations("admin.content");
  const err = useErr();
  const router = useRouter();
  const [qEn, setQEn] = useState(faq?.question.en ?? "");
  const [qFr, setQFr] = useState(faq?.question.fr ?? "");
  const [aEn, setAEn] = useState(faq?.answer.en ?? "");
  const [aFr, setAFr] = useState(faq?.answer.fr ?? "");
  const [position, setPosition] = useState(String(faq?.position ?? 100));
  const [published, setPublished] = useState(faq?.published ?? true);
  const [pending, start] = useTransition();
  const k = faq?.id ?? "new";
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await saveFaq({
            id: faq?.id,
            question: { en: qEn, fr: qFr },
            answer: { en: aEn, fr: aFr },
            position: Number(position),
            published,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          if (!faq) {
            setQEn("");
            setQFr("");
            setAEn("");
            setAFr("");
          }
          router.refresh();
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`f-qen-${k}`}>{t("questionEn")}</Label>
          <Input
            id={`f-qen-${k}`}
            value={qEn}
            maxLength={200}
            required
            onChange={(e) => setQEn(e.target.value)}
            className="min-h-11"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`f-qfr-${k}`}>{t("questionFr")}</Label>
          <Input
            id={`f-qfr-${k}`}
            value={qFr}
            maxLength={200}
            required
            onChange={(e) => setQFr(e.target.value)}
            className="min-h-11"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`f-aen-${k}`}>{t("answerEn")}</Label>
          <Textarea
            id={`f-aen-${k}`}
            value={aEn}
            maxLength={2000}
            required
            rows={3}
            onChange={(e) => setAEn(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`f-afr-${k}`}>{t("answerFr")}</Label>
          <Textarea
            id={`f-afr-${k}`}
            value={aFr}
            maxLength={2000}
            required
            rows={3}
            onChange={(e) => setAFr(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`f-pos-${k}`}>{t("position")}</Label>
          <Input
            id={`f-pos-${k}`}
            type="number"
            min={0}
            max={9999}
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            className="min-h-11"
          />
        </div>
        <label className="flex min-h-11 items-center gap-2 self-end text-sm">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="size-4"
          />
          {t("published")}
        </label>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="min-h-11">
          {faq ? t("save") : t("addFaq")}
        </Button>
        {faq ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className="min-h-11"
            onClick={() =>
              start(async () => {
                const res = await deleteFaq(faq.id);
                if (!res.ok) return void toast.error(err(res.error.code));
                router.refresh();
              })
            }
          >
            {t("delete")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
