"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  requestSession,
  saveMentorProfile,
  updateSession,
} from "@/server/actions/network";
import type { MentorProfile } from "@/server/queries/network";
import { useAction } from "./use-action";

export function MentorProfileForm({
  profile,
}: {
  profile: MentorProfile | null;
}) {
  const t = useTranslations("network.mentors");
  const [headline, setHeadline] = useState(profile?.headline ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [expertise, setExpertise] = useState(
    (profile?.expertise ?? []).join(", "),
  );
  const [languages, setLanguages] = useState<string[]>(
    profile?.languages ?? ["fr"],
  );
  const [active, setActive] = useState(profile?.active ?? true);
  const { pending, run } = useAction();
  const toggleLang = (l: string) =>
    setLanguages((cur) =>
      cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l],
    );
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            saveMentorProfile({
              headline,
              bio,
              expertise: expertise
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 10),
              languages: languages.length ? languages : ["fr"],
              active,
            }),
          undefined,
          t("saved"),
        );
      }}
    >
      <h2 className="text-base font-semibold">
        {profile ? t("editProfile") : t("becomeMentor")}
      </h2>
      <div className="space-y-1">
        <label htmlFor="m-headline" className="text-sm font-medium">
          {t("headline")}
        </label>
        <Input
          id="m-headline"
          required
          minLength={3}
          maxLength={140}
          value={headline}
          onChange={(ev) => setHeadline(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="m-bio" className="text-sm font-medium">
          {t("bio")}
        </label>
        <Textarea
          id="m-bio"
          maxLength={2000}
          value={bio}
          onChange={(ev) => setBio(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="m-exp" className="text-sm font-medium">
          {t("expertise")}
        </label>
        <Input
          id="m-exp"
          value={expertise}
          onChange={(ev) => setExpertise(ev.target.value)}
          aria-describedby="m-exp-hint"
        />
        <p id="m-exp-hint" className="text-xs text-muted-foreground">
          {t("expertiseHint")}
        </p>
      </div>
      <fieldset className="flex gap-4">
        <legend className="text-sm font-medium">{t("languages")}</legend>
        {["fr", "en"].map((l) => (
          <label key={l} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={languages.includes(l)}
              onChange={() => toggleLang(l)}
            />
            {t(`lang.${l}` as "lang.fr")}
          </label>
        ))}
      </fieldset>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={active}
          onChange={(ev) => setActive(ev.target.checked)}
        />
        {t("accepting")}
      </label>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("save")}
      </Button>
    </form>
  );
}

export function RequestSessionForm({ mentorId }: { mentorId: string }) {
  const t = useTranslations("network.mentors");
  const [open, setOpen] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [minutes, setMinutes] = useState<15 | 30 | 45 | 60>(30);
  const [topic, setTopic] = useState("");
  const { pending, run } = useAction();
  if (!open)
    return (
      <Button
        type="button"
        size="sm"
        className="min-h-11"
        onClick={() => setOpen(true)}
      >
        {t("requestSession")}
      </Button>
    );
  return (
    <form
      className="space-y-3 rounded-lg border p-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            requestSession({
              mentorId,
              startsAt: new Date(startsAt).toISOString(),
              minutes,
              topic,
            }),
          () => setOpen(false),
          t("requested"),
        );
      }}
    >
      <div className="space-y-1">
        <label htmlFor={`s-start-${mentorId}`} className="text-sm font-medium">
          {t("when")}
        </label>
        <Input
          id={`s-start-${mentorId}`}
          type="datetime-local"
          required
          value={startsAt}
          onChange={(ev) => setStartsAt(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={`s-min-${mentorId}`} className="text-sm font-medium">
          {t("duration")}
        </label>
        <select
          id={`s-min-${mentorId}`}
          className="min-h-11 w-full rounded-lg border bg-background px-2 text-sm"
          value={minutes}
          onChange={(ev) =>
            setMinutes(Number(ev.target.value) as 15 | 30 | 45 | 60)
          }
        >
          {[15, 30, 45, 60].map((m) => (
            <option key={m} value={m}>
              {t("minutes", { count: m })}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor={`s-topic-${mentorId}`} className="text-sm font-medium">
          {t("topic")}
        </label>
        <Textarea
          id={`s-topic-${mentorId}`}
          required
          minLength={3}
          maxLength={500}
          value={topic}
          onChange={(ev) => setTopic(ev.target.value)}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {t("send")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={() => setOpen(false)}
        >
          {t("close")}
        </Button>
      </div>
    </form>
  );
}

export function SessionActions({
  sessionId,
  status,
  iAmMentor,
  past,
}: {
  sessionId: string;
  status: string;
  iAmMentor: boolean;
  past: boolean;
}) {
  const t = useTranslations("network.mentors");
  const { pending, run } = useAction();
  const act = (action: "confirm" | "decline" | "cancel" | "complete") => () =>
    run(() => updateSession({ sessionId, action }));
  return (
    <div className="flex flex-wrap gap-2">
      {iAmMentor && status === "requested" ? (
        <>
          <Button
            type="button"
            size="sm"
            className="min-h-11"
            disabled={pending}
            onClick={act("confirm")}
          >
            {t("confirm")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={act("decline")}
          >
            {t("decline")}
          </Button>
        </>
      ) : null}
      {iAmMentor && status === "confirmed" && past ? (
        <Button
          type="button"
          size="sm"
          className="min-h-11"
          disabled={pending}
          onClick={act("complete")}
        >
          {t("complete")}
        </Button>
      ) : null}
      {(status === "requested" || status === "confirmed") && !past ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="min-h-11"
          disabled={pending}
          onClick={act("cancel")}
        >
          {t("cancelSession")}
        </Button>
      ) : null}
    </div>
  );
}
