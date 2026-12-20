"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cancelEvent, createEvent, rsvpEvent } from "@/server/actions/network";
import { useAction } from "./use-action";

export function RsvpButtons({
  eventId,
  status,
}: {
  eventId: string;
  status: "going" | "interested" | null;
}) {
  const t = useTranslations("network.events");
  const { pending, run } = useAction();
  const set = (next: "going" | "interested") =>
    run(() => rsvpEvent({ eventId, status: status === next ? "none" : next }));
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t("rsvp")}>
      <Button
        type="button"
        size="sm"
        className="min-h-11"
        variant={status === "going" ? "default" : "outline"}
        aria-pressed={status === "going"}
        disabled={pending}
        onClick={() => set("going")}
      >
        {t("going")}
      </Button>
      <Button
        type="button"
        size="sm"
        className="min-h-11"
        variant={status === "interested" ? "default" : "outline"}
        aria-pressed={status === "interested"}
        disabled={pending}
        onClick={() => set("interested")}
      >
        {t("interested")}
      </Button>
    </div>
  );
}

export function CancelEventButton({ eventId }: { eventId: string }) {
  const t = useTranslations("network.events");
  const { pending, run } = useAction();
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="min-h-11"
      disabled={pending}
      onClick={() => run(() => cancelEvent(eventId))}
    >
      {t("cancel")}
    </Button>
  );
}

export function CreateEventForm({
  groups,
}: {
  groups: { id: string; name: string }[];
}) {
  const t = useTranslations("network.events");
  const [mode, setMode] = useState<"online" | "offline">("online");
  const [form, setForm] = useState({
    title: "",
    description: "",
    location: "",
    url: "",
    startsAt: "",
    endsAt: "",
    capacity: "",
    groupId: "",
  });
  const { pending, run } = useAction();
  const set = (k: keyof typeof form) => (ev: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: ev.target.value }));
  const iso = (v: string) => (v ? new Date(v).toISOString() : undefined);
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            createEvent({
              title: form.title,
              description: form.description,
              mode,
              location: mode === "offline" ? form.location : undefined,
              url: mode === "online" ? form.url : undefined,
              startsAt: iso(form.startsAt),
              endsAt: iso(form.endsAt),
              capacity: form.capacity ? Number(form.capacity) : undefined,
              groupId: form.groupId || null,
            }),
          () =>
            setForm({
              title: "",
              description: "",
              location: "",
              url: "",
              startsAt: "",
              endsAt: "",
              capacity: "",
              groupId: "",
            }),
          t("created"),
        );
      }}
    >
      <h2 className="text-base font-semibold">{t("createTitle")}</h2>
      <div className="space-y-1">
        <label htmlFor="ev-title" className="text-sm font-medium">
          {t("eventTitle")}
        </label>
        <Input
          id="ev-title"
          required
          minLength={3}
          maxLength={140}
          value={form.title}
          onChange={set("title")}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="ev-desc" className="text-sm font-medium">
          {t("description")}
        </label>
        <Textarea
          id="ev-desc"
          maxLength={4000}
          value={form.description}
          onChange={set("description")}
        />
      </div>
      <fieldset className="flex gap-4">
        <legend className="text-sm font-medium">{t("mode")}</legend>
        {(["online", "offline"] as const).map((m) => (
          <label key={m} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="radio"
              name="ev-mode"
              checked={mode === m}
              onChange={() => setMode(m)}
            />
            {t(m)}
          </label>
        ))}
      </fieldset>
      {mode === "online" ? (
        <div className="space-y-1">
          <label htmlFor="ev-url" className="text-sm font-medium">
            {t("url")}
          </label>
          <Input
            id="ev-url"
            type="url"
            required
            placeholder="https://"
            value={form.url}
            onChange={set("url")}
          />
        </div>
      ) : (
        <div className="space-y-1">
          <label htmlFor="ev-loc" className="text-sm font-medium">
            {t("location")}
          </label>
          <Input
            id="ev-loc"
            required
            maxLength={200}
            value={form.location}
            onChange={set("location")}
          />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="ev-start" className="text-sm font-medium">
            {t("starts")}
          </label>
          <Input
            id="ev-start"
            type="datetime-local"
            required
            value={form.startsAt}
            onChange={set("startsAt")}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="ev-end" className="text-sm font-medium">
            {t("ends")}
          </label>
          <Input
            id="ev-end"
            type="datetime-local"
            value={form.endsAt}
            onChange={set("endsAt")}
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="ev-cap" className="text-sm font-medium">
            {t("capacity")}
          </label>
          <Input
            id="ev-cap"
            type="number"
            min={1}
            value={form.capacity}
            onChange={set("capacity")}
          />
        </div>
        {groups.length > 0 ? (
          <div className="space-y-1">
            <label htmlFor="ev-group" className="text-sm font-medium">
              {t("group")}
            </label>
            <select
              id="ev-group"
              className="min-h-11 w-full rounded-lg border bg-background px-2 text-sm"
              value={form.groupId}
              onChange={set("groupId")}
            >
              <option value="">{t("noGroup")}</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>
      <Button type="submit" className="min-h-11" disabled={pending}>
        {t("create")}
      </Button>
    </form>
  );
}
