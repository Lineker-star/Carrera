"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { TrustBadge } from "@/components/brand/trust-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SkillPicker } from "@/features/onboarding/wizard";
import { useRouter } from "@/i18n/navigation";
import {
  deleteEducation,
  deleteExperience,
  deletePortfolioItem,
  saveEducation,
  saveExperience,
  savePortfolioItem,
  saveVisibility,
  setCredentialVisibility,
  setHandle,
  setSkillLevel,
  uploadAvatar,
  uploadPortfolioMedia,
} from "@/server/actions/passport";
import { removeSkill } from "@/server/actions/onboarding";
import {
  educationSchema,
  experienceSchema,
  portfolioSchema,
  VISIBILITY_SECTIONS,
  type VisibilitySection,
} from "./schemas";

const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-3 text-base";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

// ------------------------------------------------------------------ profile
export function HandleForm({
  handle,
  publicUrlBase,
}: {
  handle: string | null;
  publicUrlBase: string;
}) {
  const t = useTranslations("passport.handle");
  const err = useErrMsg();
  const router = useRouter();
  const [value, setValue] = useState(handle ?? "");
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await setHandle({ handle: value });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          router.refresh();
        });
      }}
    >
      <Label htmlFor="handle">{t("label")}</Label>
      <div className="flex flex-wrap gap-2">
        <span className="inline-flex min-h-11 items-center text-sm text-muted-foreground">
          {publicUrlBase}/u/
        </span>
        <Input
          id="handle"
          value={value}
          onChange={(e) => setValue(e.target.value.toLowerCase())}
          className="min-h-11 w-48"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={30}
          aria-describedby="handle-help"
        />
        <Button
          type="submit"
          disabled={pending || value.length < 3}
          className="min-h-11"
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("save")}
        </Button>
      </div>
      <p id="handle-help" className="text-xs text-muted-foreground">
        {t("help")}
      </p>
    </form>
  );
}

export function AvatarUpload() {
  const t = useTranslations("passport.avatar");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <Label htmlFor="avatar">{t("label")}</Label>
      <Input
        id="avatar"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={pending}
        onChange={(ev) => {
          const file = ev.target.files?.[0];
          if (!file) return;
          const fd = new FormData();
          fd.set("avatar", file);
          start(async () => {
            const res = await uploadAvatar(fd);
            if (!res.ok) toast.error(err(res.error.code));
            else {
              toast.success(t("saved"));
              router.refresh();
            }
          });
        }}
      />
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
    </div>
  );
}

export type VisibilityState = {
  profile: "public" | "private";
  sections: Record<VisibilitySection, "public" | "private">;
  open_to_work: boolean;
  browse_private: boolean;
  hasHandle: boolean;
};

export function VisibilityForm({ initial }: { initial: VisibilityState }) {
  const t = useTranslations("passport.privacy");
  const err = useErrMsg();
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [pending, start] = useTransition();
  const isPublic = state.profile === "public";
  return (
    <form
      className="space-y-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await saveVisibility({
            profile: state.profile,
            sections: state.sections,
            open_to_work: state.open_to_work,
            browse_private: state.browse_private,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          router.refresh();
        });
      }}
    >
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5"
          checked={isPublic}
          disabled={!initial.hasHandle}
          onChange={(e) =>
            setState({
              ...state,
              profile: e.target.checked ? "public" : "private",
            })
          }
        />
        <span>
          <span className="block font-medium">{t("profilePublic")}</span>
          <span className="block text-xs text-muted-foreground">
            {initial.hasHandle ? t("profilePublicHelp") : t("needHandle")}
          </span>
        </span>
      </label>
      <fieldset className="space-y-1" disabled={!isPublic}>
        <legend className="text-sm font-medium">{t("sections")}</legend>
        {VISIBILITY_SECTIONS.map((s) => (
          <label key={s} className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-5"
              checked={state.sections[s] === "public"}
              onChange={(e) =>
                setState({
                  ...state,
                  sections: {
                    ...state.sections,
                    [s]: e.target.checked ? "public" : "private",
                  },
                })
              }
            />
            {t(`section.${s}`)}
          </label>
        ))}
      </fieldset>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5"
          checked={state.open_to_work}
          onChange={(e) =>
            setState({ ...state, open_to_work: e.target.checked })
          }
        />
        {t("openToWork")}
      </label>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5"
          checked={state.browse_private}
          onChange={(e) =>
            setState({ ...state, browse_private: e.target.checked })
          }
        />
        <span>
          <span className="block">{t("browsePrivate")}</span>
          <span className="block text-xs text-muted-foreground">
            {t("browsePrivateHelp")}
          </span>
        </span>
      </label>
      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("save")}
      </Button>
    </form>
  );
}

// ------------------------------------------------------------------- skills
export type PassportSkill = {
  skill_id: string;
  level: number;
  source: "self" | "course" | "assessment" | "endorsement" | "org_verified";
  endorsement_count: number;
  name: { en: string; fr: string };
};

export function PassportSkills({ skills }: { skills: PassportSkill[] }) {
  const t = useTranslations("passport.skills");
  const err = useErrMsg();
  const router = useRouter();
  const locale = (useLocale() === "en" ? "en" : "fr") as "en" | "fr";
  const [picked, setPicked] = useState<
    { id: string; slug: string; name: { en: string; fr: string } }[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    router.refresh();
  }, [picked.length, router]);

  return (
    <div className="space-y-4">
      <SkillPicker
        skills={picked}
        setSkills={setPicked}
        onError={setError}
        showSelected={false}
      />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {err(error)}
        </p>
      ) : null}
      {skills.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {skills.map((s) => {
            const locked = s.source !== "self" && s.source !== "endorsement";
            return (
              <li
                key={s.skill_id}
                className="space-y-2 rounded-xl border bg-card p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{s.name[locale]}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={locked || pending}
                    aria-label={t("remove", { name: s.name[locale] })}
                    onClick={() =>
                      start(async () => {
                        const res = await removeSkill({ skillId: s.skill_id });
                        if (!res.ok) toast.error(err(res.error.code));
                        else router.refresh();
                      })
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <TrustBadge source={s.source} />
                  {s.endorsement_count > 0 ? (
                    <span className="text-xs text-muted-foreground">
                      {t("endorsements", { count: s.endorsement_count })}
                    </span>
                  ) : null}
                </div>
                <div>
                  <Label htmlFor={`lvl-${s.skill_id}`} className="text-xs">
                    {t("level")}
                  </Label>
                  <select
                    id={`lvl-${s.skill_id}`}
                    className={selectCls}
                    value={s.level}
                    disabled={locked || pending}
                    onChange={(ev) =>
                      start(async () => {
                        const res = await setSkillLevel({
                          skillId: s.skill_id,
                          level: Number(ev.target.value),
                        });
                        if (!res.ok) toast.error(err(res.error.code));
                        else router.refresh();
                      })
                    }
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} — {t(`levels.${n}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// -------------------------------------------------------- generic list entry
function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  const e = useTranslations("errors");
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {e.has(error as never) ? e(error as never) : e("invalid_input")}
        </p>
      ) : null}
    </div>
  );
}

type Row = { id: string };
function EntrySection<T extends Row>({
  title,
  rows,
  renderRow,
  form,
  onDelete,
  addLabel,
  empty,
  editing,
  setEditing,
}: {
  title: string;
  rows: T[];
  renderRow: (r: T) => React.ReactNode;
  form: (row: T | null, close: () => void) => React.ReactNode;
  onDelete: (id: string) => Promise<{ ok: boolean; error?: { code: string } }>;
  addLabel: string;
  empty: string;
  editing: string | null;
  setEditing: (v: string | null) => void;
}) {
  const t = useTranslations("passport.entry");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const close = () => setEditing(null);
  return (
    <div className="space-y-3">
      {rows.length === 0 && editing === null ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul className="space-y-2" aria-label={title}>
          {rows.map((r) =>
            editing === r.id ? (
              <li key={r.id} className="rounded-xl border bg-card p-4">
                {form(r, close)}
              </li>
            ) : (
              <li
                key={r.id}
                className="flex items-start justify-between gap-2 rounded-xl border bg-card p-3"
              >
                <div className="min-w-0">{renderRow(r)}</div>
                <div className="flex shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("edit")}
                    onClick={() => setEditing(r.id)}
                  >
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("delete")}
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const res = await onDelete(r.id);
                        if (!res.ok)
                          toast.error(err(res.error?.code ?? "unknown"));
                        else router.refresh();
                      })
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
      {editing === "new" ? (
        <div className="rounded-xl border bg-card p-4">{form(null, close)}</div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setEditing("new")}
        >
          <Plus aria-hidden="true" />
          {addLabel}
        </Button>
      )}
    </div>
  );
}

function FormActions({
  pending,
  close,
}: {
  pending: boolean;
  close: () => void;
}) {
  const t = useTranslations("passport.entry");
  return (
    <div className="flex gap-2">
      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("save")}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={close}
      >
        {t("cancel")}
      </Button>
    </div>
  );
}

// --------------------------------------------------------------- experience
export type ExperienceRow = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  start_date: string;
  end_date: string | null;
  description: string | null;
};

function ExperienceForm({
  row,
  close,
}: {
  row: ExperienceRow | null;
  close: () => void;
}) {
  const t = useTranslations("passport.experience");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<
    z.input<typeof experienceSchema>,
    unknown,
    z.output<typeof experienceSchema>
  >({
    resolver: zodResolver(experienceSchema),
    defaultValues: {
      title: row?.title ?? "",
      company: row?.company ?? "",
      location: row?.location ?? "",
      start_date: row?.start_date ?? "",
      end_date: row?.end_date ?? "",
      description: row?.description ?? "",
    },
  });
  const er = form.formState.errors;
  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={form.handleSubmit(() =>
        start(async () => {
          const res = await saveExperience(row?.id ?? null, form.getValues());
          if (!res.ok) return void toast.error(err(res.error.code));
          close();
          router.refresh();
        }),
      )}
    >
      <Field
        id="x-title"
        label={t("jobTitle")}
        error={er.title && "invalid_input"}
      >
        <Input id="x-title" className="min-h-11" {...form.register("title")} />
      </Field>
      <Field
        id="x-company"
        label={t("company")}
        error={er.company && "invalid_input"}
      >
        <Input
          id="x-company"
          className="min-h-11"
          {...form.register("company")}
        />
      </Field>
      <Field id="x-location" label={t("location")}>
        <Input
          id="x-location"
          className="min-h-11"
          {...form.register("location")}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="x-start"
          label={t("start")}
          error={er.start_date && "invalid_input"}
        >
          <Input
            id="x-start"
            type="date"
            className="min-h-11"
            {...form.register("start_date")}
          />
        </Field>
        <Field
          id="x-end"
          label={t("end")}
          error={er.end_date && "invalid_date"}
        >
          <Input
            id="x-end"
            type="date"
            className="min-h-11"
            {...form.register("end_date")}
          />
        </Field>
      </div>
      <Field id="x-desc" label={t("description")}>
        <Textarea
          id="x-desc"
          rows={3}
          maxLength={2000}
          {...form.register("description")}
        />
      </Field>
      <FormActions pending={pending} close={close} />
    </form>
  );
}

export function ExperienceSection({ rows }: { rows: ExperienceRow[] }) {
  const t = useTranslations("passport.experience");
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <EntrySection
      title={t("title")}
      rows={rows}
      empty={t("empty")}
      addLabel={t("add")}
      editing={editing}
      setEditing={setEditing}
      onDelete={(id) => deleteExperience({ id })}
      form={(r, close) => <ExperienceForm row={r} close={close} />}
      renderRow={(r) => (
        <>
          <p className="font-medium">{r.title}</p>
          <p className="text-sm text-muted-foreground">
            {r.company}
            {r.location ? ` · ${r.location}` : ""}
          </p>
          <p className="text-xs text-muted-foreground">
            {r.start_date.slice(0, 7)} –{" "}
            {r.end_date ? r.end_date.slice(0, 7) : t("present")}
          </p>
        </>
      )}
    />
  );
}

// ---------------------------------------------------------------- education
export type EducationRow = {
  id: string;
  institution: string;
  degree: string;
  field: string | null;
  start_year: number;
  end_year: number | null;
  description: string | null;
};

function EducationForm({
  row,
  close,
}: {
  row: EducationRow | null;
  close: () => void;
}) {
  const t = useTranslations("passport.education");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<
    z.input<typeof educationSchema>,
    unknown,
    z.output<typeof educationSchema>
  >({
    resolver: zodResolver(educationSchema),
    defaultValues: {
      institution: row?.institution ?? "",
      degree: row?.degree ?? "",
      field: row?.field ?? "",
      start_year: row?.start_year ?? ("" as unknown as number),
      end_year: row?.end_year ?? "",
      description: row?.description ?? "",
    },
  });
  const er = form.formState.errors;
  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={form.handleSubmit(() =>
        start(async () => {
          const res = await saveEducation(row?.id ?? null, form.getValues());
          if (!res.ok) return void toast.error(err(res.error.code));
          close();
          router.refresh();
        }),
      )}
    >
      <Field
        id="e-inst"
        label={t("institution")}
        error={er.institution && "invalid_input"}
      >
        <Input
          id="e-inst"
          className="min-h-11"
          {...form.register("institution")}
        />
      </Field>
      <Field
        id="e-degree"
        label={t("degree")}
        error={er.degree && "invalid_input"}
      >
        <Input
          id="e-degree"
          className="min-h-11"
          {...form.register("degree")}
        />
      </Field>
      <Field id="e-field" label={t("field")}>
        <Input id="e-field" className="min-h-11" {...form.register("field")} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="e-start"
          label={t("start")}
          error={er.start_year && "invalid_input"}
        >
          <Input
            id="e-start"
            type="number"
            inputMode="numeric"
            className="min-h-11"
            {...form.register("start_year")}
          />
        </Field>
        <Field
          id="e-end"
          label={t("end")}
          error={er.end_year && "invalid_date"}
        >
          <Input
            id="e-end"
            type="number"
            inputMode="numeric"
            className="min-h-11"
            {...form.register("end_year")}
          />
        </Field>
      </div>
      <FormActions pending={pending} close={close} />
    </form>
  );
}

export function EducationSection({ rows }: { rows: EducationRow[] }) {
  const t = useTranslations("passport.education");
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <EntrySection
      title={t("title")}
      rows={rows}
      empty={t("empty")}
      addLabel={t("add")}
      editing={editing}
      setEditing={setEditing}
      onDelete={(id) => deleteEducation({ id })}
      form={(r, close) => <EducationForm row={r} close={close} />}
      renderRow={(r) => (
        <>
          <p className="font-medium">
            {r.degree}
            {r.field ? ` — ${r.field}` : ""}
          </p>
          <p className="text-sm text-muted-foreground">{r.institution}</p>
          <p className="text-xs text-muted-foreground">
            {r.start_year} – {r.end_year ?? t("present")}
          </p>
        </>
      )}
    />
  );
}

// ---------------------------------------------------------------- portfolio
export type PortfolioRow = {
  id: string;
  title: string;
  description: string | null;
  url: string | null;
  media_paths: string[];
  visibility: string;
};

function PortfolioForm({
  row,
  close,
}: {
  row: PortfolioRow | null;
  close: () => void;
}) {
  const t = useTranslations("passport.portfolio");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [paths, setPaths] = useState<string[]>(row?.media_paths ?? []);
  const [uploading, startUpload] = useTransition();
  const form = useForm<
    z.input<typeof portfolioSchema>,
    unknown,
    z.output<typeof portfolioSchema>
  >({
    resolver: zodResolver(portfolioSchema),
    defaultValues: {
      title: row?.title ?? "",
      description: row?.description ?? "",
      url: row?.url ?? "",
      media_paths: row?.media_paths ?? [],
      visibility: row?.visibility === "private" ? "private" : "public",
    },
  });
  const er = form.formState.errors;
  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={form.handleSubmit(() =>
        start(async () => {
          const res = await savePortfolioItem(row?.id ?? null, {
            ...form.getValues(),
            media_paths: paths,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          close();
          router.refresh();
        }),
      )}
    >
      <Field
        id="p-title"
        label={t("itemTitle")}
        error={er.title && "invalid_input"}
      >
        <Input id="p-title" className="min-h-11" {...form.register("title")} />
      </Field>
      <Field id="p-desc" label={t("description")}>
        <Textarea
          id="p-desc"
          rows={3}
          maxLength={2000}
          {...form.register("description")}
        />
      </Field>
      <Field id="p-url" label={t("url")} error={er.url && "invalid_website"}>
        <Input
          id="p-url"
          type="url"
          className="min-h-11"
          {...form.register("url")}
        />
      </Field>
      <div className="space-y-1">
        <Label htmlFor="p-file">{t("media")}</Label>
        <div className="flex items-center gap-2">
          <Upload className="size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            id="p-file"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={uploading || paths.length >= 6}
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              if (!file) return;
              const fd = new FormData();
              fd.set("media", file);
              startUpload(async () => {
                const res = await uploadPortfolioMedia(fd);
                if (!res.ok) toast.error(err(res.error.code));
                else setPaths((p) => [...p, res.data.path]);
                ev.target.value = "";
              });
            }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {t("mediaHint", { count: paths.length })}
        </p>
        {paths.length > 0 ? (
          <ul className="flex flex-wrap gap-2 text-xs">
            {paths.map((p) => (
              <li
                key={p}
                className="flex items-center gap-1 rounded-full bg-muted px-2 py-1"
              >
                {p.split("/").pop()}
                <button
                  type="button"
                  aria-label={t("removeMedia")}
                  className="min-h-6 min-w-6"
                  onClick={() => setPaths((l) => l.filter((x) => x !== p))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5"
          defaultChecked={form.getValues("visibility") === "public"}
          onChange={(e) =>
            form.setValue("visibility", e.target.checked ? "public" : "private")
          }
        />
        {t("showPublic")}
      </label>
      <FormActions pending={pending || uploading} close={close} />
    </form>
  );
}

export function PortfolioSection({ rows }: { rows: PortfolioRow[] }) {
  const t = useTranslations("passport.portfolio");
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <EntrySection
      title={t("title")}
      rows={rows}
      empty={t("empty")}
      addLabel={t("add")}
      editing={editing}
      setEditing={setEditing}
      onDelete={(id) => deletePortfolioItem({ id })}
      form={(r, close) => <PortfolioForm row={r} close={close} />}
      renderRow={(r) => (
        <>
          <p className="font-medium">
            {r.title}
            {r.visibility === "private" ? (
              <span className="ms-2 text-xs text-muted-foreground">
                ({t("private")})
              </span>
            ) : null}
          </p>
          {r.description ? (
            <p className="text-sm text-muted-foreground">{r.description}</p>
          ) : null}
          {r.url ? (
            <a
              href={r.url}
              target="_blank"
              rel="noreferrer noopener nofollow"
              className="inline-flex min-h-11 items-center gap-1 text-sm underline"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              {r.url}
            </a>
          ) : null}
        </>
      )}
    />
  );
}

// ------------------------------------------------------------- credentials
export type WalletCredential = {
  verification_code: string;
  title: { en: string; fr: string };
  issuer_name: string;
  issued_at: string;
  status: string;
  is_public: boolean;
};

export function CredentialsWallet({
  rows,
  siteUrl,
}: {
  rows: WalletCredential[];
  siteUrl: string;
}) {
  const t = useTranslations("passport.wallet");
  const err = useErrMsg();
  const router = useRouter();
  const locale = (useLocale() === "en" ? "en" : "fr") as "en" | "fr";
  const [pending, start] = useTransition();
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        {t("empty")}
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {rows.map((c) => (
        <li
          key={c.verification_code}
          className="space-y-2 rounded-xl border bg-card p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-medium">{c.title[locale]}</p>
              <p className="text-sm text-muted-foreground">
                {c.issuer_name} · {c.issued_at.slice(0, 10)}
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${c.status === "active" ? "bg-brand/15 text-brand-text" : "bg-destructive/10 text-destructive"}`}
            >
              {t(`status.${c.status}` as "status.active")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`/${locale}/verify/${c.verification_code}`}
              className="inline-flex min-h-11 items-center gap-1 text-sm underline"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              {c.verification_code}
            </a>
            {c.status === "active" ? (
              <a
                href={`/api/certificates/${c.verification_code}?lang=${locale === "en" ? "en" : "fr"}`}
                target="_blank"
                rel="noopener"
                className="inline-flex min-h-11 items-center gap-1 text-sm underline"
              >
                <Download className="size-4" aria-hidden="true" />
                {t("pdf")}
              </a>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              onClick={async () => {
                await navigator.clipboard.writeText(
                  `${siteUrl}/${locale}/verify/${c.verification_code}`,
                );
                toast.success(t("copied"));
              }}
            >
              <Copy aria-hidden="true" />
              {t("copy")}
            </Button>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-5"
                checked={c.is_public}
                disabled={pending}
                onChange={(e) =>
                  start(async () => {
                    const res = await setCredentialVisibility({
                      code: c.verification_code,
                      isPublic: e.target.checked,
                    });
                    if (!res.ok) toast.error(err(res.error.code));
                    else router.refresh();
                  })
                }
              />
              {t("showOnProfile")}
            </label>
          </div>
        </li>
      ))}
    </ul>
  );
}
