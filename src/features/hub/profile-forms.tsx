"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/features/network/use-action";
import { applyInvestor, saveCofounderProfile } from "@/server/actions/hub";
import type { CofounderProfile, InvestorProfile } from "@/server/queries/hub";
import { COMMITMENTS, STAGES, splitList } from "./constants";

export function CofounderForm({
  profile,
}: {
  profile: CofounderProfile | null;
}) {
  const t = useTranslations("hub.cofounders");
  const [headline, setHeadline] = useState(profile?.headline ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [skills, setSkills] = useState((profile?.skills ?? []).join(", "));
  const [sector, setSector] = useState(profile?.sector ?? "");
  const [commitment, setCommitment] = useState<(typeof COMMITMENTS)[number]>(
    profile?.commitment ?? "full_time",
  );
  const [active, setActive] = useState(profile?.active ?? true);
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            saveCofounderProfile({
              headline,
              bio,
              skills: splitList(skills),
              sector,
              commitment,
              active,
            }),
          undefined,
          t("saved"),
        );
      }}
    >
      <h2 className="text-base font-semibold">
        {profile ? t("editTitle") : t("createTitle")}
      </h2>
      <div className="space-y-1">
        <label htmlFor="c-headline" className="text-sm font-medium">
          {t("headline")}
        </label>
        <Input
          id="c-headline"
          required
          minLength={3}
          maxLength={140}
          value={headline}
          onChange={(ev) => setHeadline(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="c-bio" className="text-sm font-medium">
          {t("bio")}
        </label>
        <Textarea
          id="c-bio"
          maxLength={2000}
          value={bio}
          onChange={(ev) => setBio(ev.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor="c-skills" className="text-sm font-medium">
            {t("skills")}
          </label>
          <Input
            id="c-skills"
            value={skills}
            onChange={(ev) => setSkills(ev.target.value)}
            aria-describedby="c-skills-hint"
          />
          <p id="c-skills-hint" className="text-xs text-muted-foreground">
            {t("listHint")}
          </p>
        </div>
        <div className="space-y-1">
          <label htmlFor="c-sector" className="text-sm font-medium">
            {t("sector")}
          </label>
          <Input
            id="c-sector"
            maxLength={60}
            value={sector}
            onChange={(ev) => setSector(ev.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="c-commit" className="text-sm font-medium">
            {t("commitment")}
          </label>
          <select
            id="c-commit"
            className="min-h-11 w-full rounded-lg border bg-background px-2 text-sm"
            value={commitment}
            onChange={(ev) =>
              setCommitment(ev.target.value as (typeof COMMITMENTS)[number])
            }
          >
            {COMMITMENTS.map((c) => (
              <option key={c} value={c}>
                {t(`commitments.${c}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={active}
          onChange={(ev) => setActive(ev.target.checked)}
        />
        {t("visible")}
      </label>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("save")}
      </Button>
    </form>
  );
}

export function InvestorForm({ profile }: { profile: InvestorProfile | null }) {
  const t = useTranslations("hub.investors");
  const [firm, setFirm] = useState(profile?.firm ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [min, setMin] = useState(
    profile?.ticket_min_minor != null ? String(profile.ticket_min_minor) : "",
  );
  const [max, setMax] = useState(
    profile?.ticket_max_minor != null ? String(profile.ticket_max_minor) : "",
  );
  const [sectors, setSectors] = useState((profile?.sectors ?? []).join(", "));
  const [stages, setStages] = useState<string[]>(profile?.stages ?? []);
  const [website, setWebsite] = useState(profile?.website ?? "");
  const { pending, run } = useAction();
  const toggle = (s: string) =>
    setStages((cur) =>
      cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s],
    );
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            applyInvestor({
              firm,
              bio,
              min: min ? Number(min) : null,
              max: max ? Number(max) : null,
              sectors: splitList(sectors),
              stages,
              website,
            }),
          undefined,
          t("submitted"),
        );
      }}
    >
      <h2 className="text-base font-semibold">{t("applyTitle")}</h2>
      {profile ? (
        <p role="status" className="rounded-lg bg-muted p-3 text-sm">
          {t(`status.${profile.verification}`)}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{t("applyIntro")}</p>
      )}
      <div className="space-y-1">
        <label htmlFor="i-firm" className="text-sm font-medium">
          {t("firm")}
        </label>
        <Input
          id="i-firm"
          required
          minLength={2}
          maxLength={120}
          value={firm}
          onChange={(ev) => setFirm(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="i-bio" className="text-sm font-medium">
          {t("bio")}
        </label>
        <Textarea
          id="i-bio"
          maxLength={2000}
          value={bio}
          onChange={(ev) => setBio(ev.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor="i-min" className="text-sm font-medium">
            {t("ticketMin")}
          </label>
          <Input
            id="i-min"
            type="number"
            min={0}
            value={min}
            onChange={(ev) => setMin(ev.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="i-max" className="text-sm font-medium">
            {t("ticketMax")}
          </label>
          <Input
            id="i-max"
            type="number"
            min={0}
            value={max}
            onChange={(ev) => setMax(ev.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="i-web" className="text-sm font-medium">
            {t("website")}
          </label>
          <Input
            id="i-web"
            type="url"
            placeholder="https://"
            value={website}
            onChange={(ev) => setWebsite(ev.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1">
        <label htmlFor="i-sectors" className="text-sm font-medium">
          {t("sectors")}
        </label>
        <Input
          id="i-sectors"
          value={sectors}
          onChange={(ev) => setSectors(ev.target.value)}
        />
      </div>
      <fieldset className="flex flex-wrap gap-x-4">
        <legend className="text-sm font-medium">{t("stages")}</legend>
        {STAGES.map((s) => (
          <label key={s} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={stages.includes(s)}
              onChange={() => toggle(s)}
            />
            {t(`stageNames.${s}`)}
          </label>
        ))}
      </fieldset>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
