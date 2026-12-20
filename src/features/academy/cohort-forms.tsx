"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import {
  acceptCohortInvite,
  createCohort,
  inviteToCohort,
} from "@/server/actions/cohorts";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function CreateCohortForm({
  orgId,
  courses,
}: {
  orgId: string;
  courses: { id: string; title: string }[];
}) {
  const t = useTranslations("academy.cohorts");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [v, setV] = useState({
    name: "",
    courseId: "",
    starts_on: "",
    ends_on: "",
    seat_limit: "",
  });
  return (
    <form
      className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await createCohort({
            orgId,
            ...v,
            seat_limit: v.seat_limit || undefined,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          router.push(
            `/org/${window.location.pathname.split("/org/")[1]?.split("/")[0]}/cohorts/${res.data.id}`,
          );
        });
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="co-name">{t("name")}</Label>
        <Input
          id="co-name"
          className="min-h-11"
          value={v.name}
          onChange={(e) => setV({ ...v, name: e.target.value })}
          required
          minLength={2}
          maxLength={120}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="co-course">{t("course")}</Label>
        <select
          id="co-course"
          required
          className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm"
          value={v.courseId}
          onChange={(e) => setV({ ...v, courseId: e.target.value })}
        >
          <option value="">—</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="co-start">{t("starts")}</Label>
        <Input
          id="co-start"
          type="date"
          className="min-h-11"
          value={v.starts_on}
          onChange={(e) => setV({ ...v, starts_on: e.target.value })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="co-end">{t("ends")}</Label>
        <Input
          id="co-end"
          type="date"
          className="min-h-11"
          value={v.ends_on}
          onChange={(e) => setV({ ...v, ends_on: e.target.value })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="co-seats">{t("seats")}</Label>
        <Input
          id="co-seats"
          type="number"
          min={1}
          className="min-h-11"
          value={v.seat_limit}
          onChange={(e) => setV({ ...v, seat_limit: e.target.value })}
        />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("create")}
        </Button>
      </div>
    </form>
  );
}

export function InviteForm({
  cohortId,
  siteUrl,
}: {
  cohortId: string;
  siteUrl: string;
}) {
  const t = useTranslations("academy.cohorts");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState<{
    created: number;
    invalid: string[];
    tokens: { contact: string; token: string }[];
  } | null>(null);
  return (
    <div className="space-y-3">
      <form
        className="space-y-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          start(async () => {
            const res = await inviteToCohort(cohortId, raw);
            if (!res.ok) return void toast.error(err(res.error.code));
            setResult(res.data);
            setRaw("");
            router.refresh();
          });
        }}
      >
        <Label htmlFor="inv-raw">{t("inviteLabel")}</Label>
        <Textarea
          id="inv-raw"
          rows={6}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={"ada@example.com\n+237 699 00 00 05"}
        />
        <p className="text-xs text-muted-foreground">{t("inviteHint")}</p>
        <Button
          type="submit"
          className="min-h-11"
          disabled={pending || !raw.trim()}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("invite")}
        </Button>
      </form>
      {result ? (
        <div
          role="status"
          className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm"
        >
          <p className="font-medium">
            {t("invited", { count: result.created })}
          </p>
          {result.invalid.length ? (
            <p className="text-destructive">
              {t("invalid", { list: result.invalid.join(", ") })}
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">{t("linksHint")}</p>
          <ul className="space-y-1 font-mono text-xs break-all">
            {result.tokens.map((x) => (
              <li key={x.token}>
                {x.contact}: {siteUrl}/cohort-invite/{x.token}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function AcceptInviteButton({ token }: { token: string }) {
  const t = useTranslations("academy.cohorts");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      size="lg"
      className="min-h-12"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await acceptCohortInvite(token);
          if (!res.ok) return void toast.error(err(res.error.code));
          router.push(`/learn/${res.data.slug}`);
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {t("accept")}
    </Button>
  );
}
