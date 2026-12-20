"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/features/network/use-action";
import { deleteStartup, saveStartup } from "@/server/actions/hub";
import type { MyStartup } from "@/server/queries/hub";
import { LOOKING_FOR, STAGES } from "./constants";

export function StartupForm({ startup }: { startup?: MyStartup }) {
  const t = useTranslations("hub.startups");
  const [name, setName] = useState(startup?.name ?? "");
  const [tagline, setTagline] = useState(startup?.tagline ?? "");
  const [description, setDescription] = useState(startup?.description ?? "");
  const [stage, setStage] = useState<(typeof STAGES)[number]>(
    (startup?.stage as (typeof STAGES)[number]) ?? "idea",
  );
  const [sector, setSector] = useState(startup?.sector ?? "");
  const [city, setCity] = useState(startup?.city ?? "");
  const [website, setWebsite] = useState(startup?.website ?? "");
  const [looking, setLooking] = useState<string[]>(startup?.looking_for ?? []);
  const { pending, run } = useAction();
  const uid = startup?.id ?? "new";
  const toggle = (k: string) =>
    setLooking((cur) =>
      cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k],
    );
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            saveStartup({
              id: startup?.id ?? null,
              name,
              tagline,
              description,
              stage,
              sector,
              city,
              website,
              lookingFor: looking,
            }),
          () => {
            if (!startup) {
              setName("");
              setTagline("");
              setDescription("");
            }
          },
          t("saved"),
        );
      }}
    >
      <h2 className="text-base font-semibold">
        {startup ? startup.name : t("createTitle")}
      </h2>
      {startup?.status === "hidden" ? (
        <p
          role="note"
          className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
        >
          {t("hidden")} {startup.hidden_reason}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`s-name-${uid}`} className="text-sm font-medium">
            {t("name")}
          </label>
          <Input
            id={`s-name-${uid}`}
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(ev) => setName(ev.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`s-stage-${uid}`} className="text-sm font-medium">
            {t("stage")}
          </label>
          <select
            id={`s-stage-${uid}`}
            className="min-h-11 w-full rounded-lg border bg-background px-2 text-sm"
            value={stage}
            onChange={(ev) =>
              setStage(ev.target.value as (typeof STAGES)[number])
            }
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {t(`stages.${s}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-1">
        <label htmlFor={`s-tag-${uid}`} className="text-sm font-medium">
          {t("tagline")}
        </label>
        <Input
          id={`s-tag-${uid}`}
          required
          minLength={5}
          maxLength={140}
          value={tagline}
          onChange={(ev) => setTagline(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={`s-desc-${uid}`} className="text-sm font-medium">
          {t("description")}
        </label>
        <Textarea
          id={`s-desc-${uid}`}
          maxLength={4000}
          value={description}
          onChange={(ev) => setDescription(ev.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor={`s-sector-${uid}`} className="text-sm font-medium">
            {t("sector")}
          </label>
          <Input
            id={`s-sector-${uid}`}
            maxLength={60}
            value={sector}
            onChange={(ev) => setSector(ev.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`s-city-${uid}`} className="text-sm font-medium">
            {t("city")}
          </label>
          <Input
            id={`s-city-${uid}`}
            maxLength={80}
            value={city}
            onChange={(ev) => setCity(ev.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`s-web-${uid}`} className="text-sm font-medium">
            {t("website")}
          </label>
          <Input
            id={`s-web-${uid}`}
            type="url"
            placeholder="https://"
            value={website}
            onChange={(ev) => setWebsite(ev.target.value)}
          />
        </div>
      </div>
      <fieldset className="flex flex-wrap gap-x-4">
        <legend className="text-sm font-medium">{t("lookingFor")}</legend>
        {LOOKING_FOR.map((k) => (
          <label key={k} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={looking.includes(k)}
              onChange={() => toggle(k)}
            />
            {t(`looking.${k}`)}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {startup ? t("save") : t("create")}
        </Button>
        {startup ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={() => run(() => deleteStartup(startup.id))}
          >
            {t("delete")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
