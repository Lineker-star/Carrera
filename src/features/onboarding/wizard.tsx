"use client";

import { Check, FileText, Loader2, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { usePathname, useRouter } from "@/i18n/navigation";
import { uploadFile } from "@/lib/upload-client";
import { CAMEROON_REGIONS } from "@/lib/cameroon";
import { cn } from "@/lib/utils";
import {
  addSkill,
  completeOnboarding,
  reachStep,
  removeSkill,
  saveGoals,
  saveLanguage,
  saveLocation,
  savePersonas,
  searchSkillsAction,
  uploadCv,
  type SkillHit,
} from "@/server/actions/onboarding";
import {
  GOALS,
  MAX_ONBOARDING_SKILLS,
  ONBOARDING_PERSONAS,
  ONBOARDING_TOTAL,
} from "./constants";

export type WizardInitial = {
  step: number; // 1..6, first unfinished step
  locale: "fr" | "en";
  personas: string[];
  region: string;
  city: string;
  skills: SkillHit[];
  goals: string[];
  cvName: string | null;
};

const select =
  "h-11 w-full rounded-md border border-input bg-background px-3 text-base";

function Choice({
  checked,
  onChange,
  children,
  type = "checkbox",
  name,
}: {
  checked: boolean;
  onChange: () => void;
  children: React.ReactNode;
  type?: "checkbox" | "radio";
  name?: string;
}) {
  return (
    <label
      className={cn(
        "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm font-medium focus-within:outline-2 focus-within:outline-ring",
        checked ? "border-brand bg-brand/10" : "hover:bg-accent",
      )}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-full border",
          checked
            ? "border-brand bg-brand text-brand-foreground"
            : "border-input",
        )}
      >
        {checked ? <Check className="size-3.5" /> : null}
      </span>
      {children}
    </label>
  );
}

export function OnboardingWizard({ initial }: { initial: WizardInitial }) {
  const t = useTranslations("onboarding");
  const e = useTranslations("errors");
  const tc = useTranslations("consent");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [step, setStep] = useState(Math.min(initial.step, ONBOARDING_TOTAL));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [lang, setLang] = useState<"fr" | "en">(initial.locale);
  const [personas, setPersonas] = useState<string[]>(initial.personas);
  const [region, setRegion] = useState(initial.region);
  const [city, setCity] = useState(initial.city);
  const [skills, setSkills] = useState<SkillHit[]>(initial.skills);
  const [goals, setGoals] = useState<string[]>(initial.goals);
  const [accepted, setAccepted] = useState(false);
  const [cvName, setCvName] = useState<string | null>(initial.cvName);

  const toggle = (list: string[], v: string) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  const msg = (code: string) => e(code as Parameters<typeof e>[0]);

  const run = (
    fn: () => Promise<{ ok: boolean; error?: { code: string } }>,
    then: () => void,
  ) => {
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        setError(res.error?.code ?? "unknown");
        return;
      }
      then();
    });
  };

  const next = () => setStep((s) => Math.min(s + 1, ONBOARDING_TOTAL));
  const back = () => {
    setError(null);
    setStep((s) => Math.max(s - 1, 1));
  };
  const skip = () =>
    run(() => reachStep({ step }), step === ONBOARDING_TOTAL ? finish : next);
  const finish = () => {
    setError(null);
    start(async () => {
      const res = await completeOnboarding();
      if (res && !res.ok) setError(res.error.code);
    });
  };

  const stepKey = ["language", "personas", "location", "skills", "goals", "cv"][
    step - 1
  ];
  const regionCities =
    CAMEROON_REGIONS.find((r) => r.region === region)?.cities ?? [];

  const onContinue = () => {
    switch (step) {
      case 1:
        return run(
          () => saveLanguage({ locale: lang, acceptTerms: accepted as true }),
          () => {
            if (lang !== locale) router.replace(pathname, { locale: lang });
            next();
          },
        );
      case 2:
        return run(() => savePersonas({ personas }), next);
      case 3:
        return run(() => saveLocation({ region, city }), next);
      case 4:
        return run(() => reachStep({ step: 4 }), next);
      case 5:
        return run(() => saveGoals({ goals }), next);
      default:
        return finish();
    }
  };

  const canContinue =
    step === 1
      ? accepted
      : step === 2
        ? personas.length > 0
        : step === 3
          ? Boolean(region && city)
          : step === 5
            ? goals.length > 0
            : true;
  const skippable = step !== 1;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t("progress", { current: step, total: ONBOARDING_TOTAL })}
        </p>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={ONBOARDING_TOTAL}
          aria-valuenow={step}
          aria-label={t("progressLabel")}
          className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-200"
            style={{ width: `${(step / ONBOARDING_TOTAL) * 100}%` }}
          />
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-bold">{t(`${stepKey}.title`)}</h1>
        <p className="mt-1 text-muted-foreground">{t(`${stepKey}.subtitle`)}</p>
      </div>

      {step === 1 ? (
        <fieldset className="grid gap-2" aria-label={t("language.title")}>
          <Choice
            type="radio"
            name="lang"
            checked={lang === "fr"}
            onChange={() => setLang("fr")}
          >
            Français
          </Choice>
          <Choice
            type="radio"
            name="lang"
            checked={lang === "en"}
            onChange={() => setLang("en")}
          >
            English
          </Choice>
          <label className="mt-2 flex min-h-11 items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(ev) => setAccepted(ev.target.checked)}
              className="mt-1 size-5"
              aria-describedby="terms-help"
            />
            <span id="terms-help">
              {tc.rich("label", {
                terms: (chunks) => (
                  <a
                    href={`/${lang}/legal/terms`}
                    target="_blank"
                    rel="noopener"
                    className="underline"
                  >
                    {chunks}
                  </a>
                ),
                privacy: (chunks) => (
                  <a
                    href={`/${lang}/legal/privacy`}
                    target="_blank"
                    rel="noopener"
                    className="underline"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </span>
          </label>
        </fieldset>
      ) : null}

      {step === 2 ? (
        <fieldset className="grid gap-2" aria-label={t("personas.title")}>
          {ONBOARDING_PERSONAS.map((p) => (
            <Choice
              key={p}
              checked={personas.includes(p)}
              onChange={() => setPersonas((l) => toggle(l, p))}
            >
              <span>
                <span className="block">
                  {t(`personas.options.${p}.label`)}
                </span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {t(`personas.options.${p}.hint`)}
                </span>
              </span>
            </Choice>
          ))}
        </fieldset>
      ) : null}

      {step === 3 ? (
        <div className="grid gap-4">
          <div className="space-y-2">
            <Label htmlFor="region">{t("location.region")}</Label>
            <select
              id="region"
              className={select}
              value={region}
              onChange={(ev) => {
                setRegion(ev.target.value);
                setCity("");
              }}
            >
              <option value="">{t("location.choose")}</option>
              {CAMEROON_REGIONS.map((r) => (
                <option key={r.region} value={r.region}>
                  {r.region}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">{t("location.city")}</Label>
            <select
              id="city"
              className={select}
              value={city}
              disabled={!region}
              onChange={(ev) => setCity(ev.target.value)}
            >
              <option value="">{t("location.choose")}</option>
              {regionCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}

      {step === 4 ? (
        <SkillPicker skills={skills} setSkills={setSkills} onError={setError} />
      ) : null}

      {step === 5 ? (
        <fieldset className="grid gap-2" aria-label={t("goals.title")}>
          {GOALS.map((g) => (
            <Choice
              key={g}
              checked={goals.includes(g)}
              onChange={() => setGoals((l) => toggle(l, g))}
            >
              {t(`goals.options.${g}`)}
            </Choice>
          ))}
        </fieldset>
      ) : null}

      {step === 6 ? (
        <CvUpload
          cvName={cvName}
          onUploaded={(name) => {
            setCvName(name);
            setError(null);
          }}
          onError={setError}
        />
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {msg(error)}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={back}
          disabled={step === 1 || pending}
        >
          {t("back")}
        </Button>
        <div className="flex items-center gap-2">
          {skippable ? (
            <Button
              type="button"
              variant="outline"
              onClick={skip}
              disabled={pending}
            >
              {t("skip")}
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={onContinue}
            disabled={pending || !canContinue}
          >
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            {step === ONBOARDING_TOTAL ? t("finish") : t("continue")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function SkillPicker({
  skills,
  setSkills,
  onError,
  showSelected = true,
}: {
  skills: SkillHit[];
  setSkills: React.Dispatch<React.SetStateAction<SkillHit[]>>;
  onError: (code: string | null) => void;
  showSelected?: boolean;
}) {
  const t = useTranslations("onboarding.skills");
  const locale = useLocale() === "en" ? "en" : "fr";
  const listId = useId();
  const [query, setQuery] = useState("");
  const [rawHits, setHits] = useState<SkillHit[]>([]);
  const hits = query.trim().length < 2 ? [] : rawHits;
  const [active, setActive] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [, start] = useTransition();
  const seq = useRef(0);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const id = ++seq.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await searchSkillsAction({ query });
      if (id !== seq.current) return;
      setSearching(false);
      if (res.ok)
        setHits(res.data.filter((h) => !skills.some((s) => s.id === h.id)));
    }, 200);
    return () => clearTimeout(timer);
  }, [query, skills]);

  const pick = (hit: SkillHit) => {
    if (skills.length >= MAX_ONBOARDING_SKILLS) return onError("skill_limit");
    onError(null);
    setSkills((l) => [...l, hit]);
    setQuery("");
    setHits([]);
    setActive(-1);
    start(async () => {
      const res = await addSkill({ skillId: hit.id });
      if (!res.ok) {
        setSkills((l) => l.filter((s) => s.id !== hit.id));
        onError(res.error.code);
      }
    });
  };

  const drop = (hit: SkillHit) => {
    setSkills((l) => l.filter((s) => s.id !== hit.id));
    start(async () => {
      const res = await removeSkill({ skillId: hit.id });
      if (!res.ok) {
        setSkills((l) => [...l, hit]);
        onError(res.error.code);
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <Label htmlFor="skill-search" className="sr-only">
          {t("search")}
        </Label>
        <Search
          className="pointer-events-none absolute start-3 top-3 size-5 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          id="skill-search"
          role="combobox"
          aria-expanded={hits.length > 0}
          aria-controls={listId}
          aria-activedescendant={
            active >= 0 ? `${listId}-${active}` : undefined
          }
          aria-autocomplete="list"
          autoComplete="off"
          placeholder={t("placeholder")}
          value={query}
          onChange={(ev) => setQuery(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === "ArrowDown") {
              ev.preventDefault();
              setActive((a) => Math.min(a + 1, hits.length - 1));
            } else if (ev.key === "ArrowUp") {
              ev.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (ev.key === "Enter" && active >= 0 && hits[active]) {
              ev.preventDefault();
              pick(hits[active]);
            } else if (ev.key === "Escape") {
              setHits([]);
            }
          }}
          className="h-11 w-full rounded-md border border-input bg-background ps-10 pe-3 text-base"
        />
        {hits.length > 0 ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-md border bg-popover p-1 shadow-lg"
          >
            {hits.map((h, i) => (
              <li
                key={h.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(ev) => {
                  ev.preventDefault();
                  pick(h);
                }}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center rounded px-3 text-sm",
                  i === active && "bg-accent",
                )}
              >
                {h.name[locale]}
              </li>
            ))}
          </ul>
        ) : null}
        {searching ? (
          <span className="sr-only" role="status">
            {t("searching")}
          </span>
        ) : null}
      </div>

      <div hidden={!showSelected}>
        <p className="mb-2 text-sm text-muted-foreground">
          {t("count", { count: skills.length, max: MAX_ONBOARDING_SKILLS })}
        </p>
        {skills.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2" aria-label={t("selected")}>
            {skills.map((s) => (
              <li
                key={s.id}
                className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 ps-3 pe-1 text-sm text-secondary-foreground"
              >
                {s.name[locale]}
                <button
                  type="button"
                  onClick={() => drop(s)}
                  aria-label={t("remove", { name: s.name[locale] })}
                  className="grid size-7 place-items-center rounded-full hover:bg-background/60"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function CvUpload({
  cvName,
  onUploaded,
  onError,
}: {
  cvName: string | null;
  onUploaded: (name: string) => void;
  onError: (code: string | null) => void;
}) {
  const t = useTranslations("onboarding.cv");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <label
        htmlFor="cv-file"
        className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-sm focus-within:outline-2 focus-within:outline-ring hover:bg-accent"
      >
        {pending ? (
          <Loader2 className="size-6 animate-spin" aria-hidden="true" />
        ) : (
          <FileText className="size-6 text-brand-text" aria-hidden="true" />
        )}
        <span className="font-medium">
          {pending ? t("uploading") : t("choose")}
        </span>
        <span className="text-muted-foreground">{t("hint")}</span>
        <input
          id="cv-file"
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          disabled={pending}
          onChange={(ev) => {
            const file = ev.target.files?.[0];
            if (!file) return;
            onError(null);
            start(async () => {
              const up = await uploadFile("cv", file);
              if (!up.ok) return onError(up.error.code);
              const res = await uploadCv({ path: up.data.path });
              if (res.ok) onUploaded(res.data.name);
              else onError(res.error.code);
            });
            ev.target.value = "";
          }}
        />
      </label>
      {cvName ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-brand-text"
        >
          <Check className="size-4" aria-hidden="true" />
          {t("uploaded", { name: cvName })}
        </p>
      ) : null}
    </div>
  );
}
