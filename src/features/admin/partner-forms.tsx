"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { JOB_TYPES } from "@/features/partners/admin-schemas";
import { useRouter } from "@/i18n/navigation";
import {
  addPartnerCourse,
  addPartnerJob,
  deleteAdminListing,
  setListingActive,
  setPartnerCourseHidden,
  syncPartnersNow,
} from "@/server/actions/partner-admin";

const selectCls =
  "min-h-11 w-full rounded-lg border bg-background px-3 text-sm";

function useRun() {
  const e = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = <T,>(
    fn: () => Promise<
      { ok: true; data: T } | { ok: false; error: { code: string } }
    >,
    onOk?: (d: T) => void,
  ) =>
    start(async () => {
      const r = await fn();
      if (!r.ok)
        return void toast.error(
          e.has(r.error.code as never)
            ? e(r.error.code as never)
            : e("unknown"),
        );
      onOk?.(r.data);
      router.refresh();
    });
  return { run, pending };
}

export function SyncNowButton() {
  const t = useTranslations("admin.partners");
  const { run, pending } = useRun();
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={pending}
      onClick={() =>
        run(syncPartnersNow, (d) =>
          toast.success(
            t("synced", { courses: d.courses, services: d.services }),
          ),
        )
      }
    >
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <RefreshCw aria-hidden="true" />
      )}
      {t("syncNow")}
    </Button>
  );
}

const emptyJob = {
  title: "",
  employer: "",
  city: "",
  jobType: "full_time",
  url: "",
  summary: "",
  closesOn: "",
};

export function PartnerJobForm() {
  const t = useTranslations("admin.partners");
  const tj = useTranslations("jobs.types");
  const { run, pending } = useRun();
  const [f, setF] = useState(emptyJob);
  const set =
    (k: keyof typeof emptyJob) => (ev: { target: { value: string } }) =>
      setF((s) => ({ ...s, [k]: ev.target.value }));
  return (
    <form
      className="space-y-4 rounded-2xl border bg-card p-4 md:p-5"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => addPartnerJob(f),
          () => {
            toast.success(t("jobAdded"));
            setF(emptyJob);
          },
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="pj-title">{t("jobTitle")}</Label>
          <Input
            id="pj-title"
            value={f.title}
            onChange={set("title")}
            maxLength={160}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pj-emp">{t("employer")}</Label>
          <Input
            id="pj-emp"
            value={f.employer}
            onChange={set("employer")}
            maxLength={120}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pj-city">{t("city")}</Label>
          <Input
            id="pj-city"
            value={f.city}
            onChange={set("city")}
            maxLength={80}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pj-type">{t("jobType")}</Label>
          <select
            id="pj-type"
            value={f.jobType}
            onChange={set("jobType")}
            className={selectCls}
          >
            {JOB_TYPES.map((k) => (
              <option key={k} value={k}>
                {tj(k)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="pj-close">{t("closesOn")}</Label>
          <Input
            id="pj-close"
            type="date"
            value={f.closesOn}
            onChange={set("closesOn")}
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="pj-url">{t("jobUrl")}</Label>
          <Input
            id="pj-url"
            type="url"
            inputMode="url"
            placeholder="https://www.onevillage.site/..."
            value={f.url}
            onChange={set("url")}
            maxLength={300}
            required
            aria-describedby="pj-url-h"
          />
          <p id="pj-url-h" className="text-xs text-muted-foreground">
            {t("jobUrlHint")}
          </p>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="pj-sum">{t("summary")}</Label>
          <textarea
            id="pj-sum"
            value={f.summary}
            onChange={set("summary")}
            maxLength={600}
            rows={3}
            className="w-full rounded-lg border bg-background p-3 text-sm"
          />
        </div>
      </div>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("postJob")}
      </Button>
    </form>
  );
}

export function PartnerCourseForm() {
  const t = useTranslations("admin.partners");
  const tl = useTranslations("partners.levels");
  const { run, pending } = useRun();
  const empty = { course: "", title: "", level: "", domain: "" };
  const [f, setF] = useState(empty);
  const set = (k: keyof typeof empty) => (ev: { target: { value: string } }) =>
    setF((s) => ({ ...s, [k]: ev.target.value }));
  return (
    <form
      className="space-y-4 rounded-2xl border bg-card p-4 md:p-5"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => addPartnerCourse(f),
          () => {
            toast.success(t("courseAdded"));
            setF(empty);
          },
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="pc-url">{t("courseUrl")}</Label>
          <Input
            id="pc-url"
            inputMode="url"
            placeholder="https://app.acadexxa.online/courses/..."
            value={f.course}
            onChange={set("course")}
            maxLength={300}
            required
            aria-describedby="pc-url-h"
          />
          <p id="pc-url-h" className="text-xs text-muted-foreground">
            {t("courseUrlHint")}
          </p>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="pc-title">{t("courseTitle")}</Label>
          <Input
            id="pc-title"
            value={f.title}
            onChange={set("title")}
            maxLength={200}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pc-level">{t("level")}</Label>
          <select
            id="pc-level"
            value={f.level}
            onChange={set("level")}
            className={selectCls}
          >
            <option value="">{t("anyLevel")}</option>
            {(
              [
                "beginner",
                "intermediate",
                "advanced",
                "expert",
                "master",
              ] as const
            ).map((k) => (
              <option key={k} value={k}>
                {tl(k)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="pc-domain">{t("domain")}</Label>
          <Input
            id="pc-domain"
            value={f.domain}
            onChange={set("domain")}
            maxLength={120}
          />
        </div>
      </div>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("addCourse")}
      </Button>
    </form>
  );
}

/** Show/hide (and delete, for rows created by hand) controls for one partner listing. */
export function ListingActions({
  id,
  active,
  manual,
}: {
  id: string;
  active: boolean;
  manual: boolean;
}) {
  const t = useTranslations("admin.partners");
  const { run, pending } = useRun();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        disabled={pending}
        onClick={() => run(() => setListingActive({ id, value: !active }))}
      >
        {active ? t("hide") : t("show")}
      </Button>
      {manual ? (
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="min-h-11"
          disabled={pending}
          onClick={() => {
            if (window.confirm(t("confirmDelete")))
              run(() => deleteAdminListing({ id }));
          }}
        >
          {t("delete")}
        </Button>
      ) : null}
    </div>
  );
}

export function CourseActions({ id, hidden }: { id: string; hidden: boolean }) {
  const t = useTranslations("admin.partners");
  const { run, pending } = useRun();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-11"
      disabled={pending}
      onClick={() => run(() => setPartnerCourseHidden({ id, value: !hidden }))}
    >
      {hidden ? t("show") : t("hide")}
    </Button>
  );
}
