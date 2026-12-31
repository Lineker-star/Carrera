"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelEvent,
  createEvent,
  rsvpEvent,
  updateEvent,
} from "@/server/actions/network";
import type { NetworkEvent } from "@/server/queries/network";
import { toLocalInput } from "./local-input";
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

/** Edit and cancel, for the host. */
export function EventHostTools({ event }: { event: NetworkEvent }) {
  const t = useTranslations("network.events");
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { pending, run } = useAction();
  if (editing)
    return <EventForm event={event} onClose={() => setEditing(false)} />;
  return (
    <div className="flex flex-wrap gap-2 border-t pt-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="min-h-11"
        onClick={() => setEditing(true)}
      >
        <Pencil aria-hidden="true" />
        {t("edit")}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11 text-destructive"
        onClick={() => setConfirming(true)}
      >
        {t("cancel")}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("cancelTitle", { title: event.title })}
        description={t("cancelBody")}
        confirmLabel={t("cancel")}
        pending={pending}
        onConfirm={() =>
          run(
            () => cancelEvent(event.id),
            () => setConfirming(false),
            t("cancelled"),
          )
        }
      />
    </div>
  );
}

const EMPTY = {
  title: "",
  description: "",
  location: "",
  url: "",
  startsAt: "",
  endsAt: "",
  capacity: "",
  groupId: "",
};

/** Creates an event, or edits the given one (its group cannot change). */
export function EventForm({
  groups = [],
  event,
  onClose,
}: {
  groups?: { id: string; name: string }[];
  event?: NetworkEvent;
  onClose?: () => void;
}) {
  const t = useTranslations("network.events");
  const id = useId();
  const [mode, setMode] = useState<"online" | "offline">(
    event?.mode ?? "online",
  );
  const [form, setForm] = useState(() =>
    event
      ? {
          title: event.title,
          description: event.description,
          location: event.location ?? "",
          url: event.url ?? "",
          startsAt: toLocalInput(event.starts_at),
          endsAt: event.ends_at ? toLocalInput(event.ends_at) : "",
          capacity: event.capacity ? String(event.capacity) : "",
          groupId: "",
        }
      : EMPTY,
  );
  const { pending, run } = useAction();
  const set = (k: keyof typeof form) => (ev: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: ev.target.value }));
  const iso = (v: string) => (v ? new Date(v).toISOString() : undefined);
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        const values = {
          title: form.title,
          description: form.description,
          mode,
          location: mode === "offline" ? form.location : undefined,
          url: mode === "online" ? form.url : undefined,
          startsAt: iso(form.startsAt),
          endsAt: iso(form.endsAt),
          capacity: form.capacity ? Number(form.capacity) : undefined,
        };
        if (event)
          return run(
            () => updateEvent({ ...values, eventId: event.id }),
            onClose,
            t("saved"),
          );
        run(
          () => createEvent({ ...values, groupId: form.groupId || null }),
          () => setForm(EMPTY),
          t("created"),
        );
      }}
    >
      <h2 className="text-base font-semibold">
        {t(event ? "editTitle" : "createTitle")}
      </h2>
      {event ? (
        <p className="text-xs text-muted-foreground">{t("editHint")}</p>
      ) : null}
      <div className="space-y-1">
        <label htmlFor={`${id}-title`} className="text-sm font-medium">
          {t("eventTitle")}
        </label>
        <Input
          id={`${id}-title`}
          required
          minLength={3}
          maxLength={140}
          value={form.title}
          onChange={set("title")}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-desc`} className="text-sm font-medium">
          {t("description")}
        </label>
        <Textarea
          id={`${id}-desc`}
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
              name={`${id}-mode`}
              checked={mode === m}
              onChange={() => setMode(m)}
            />
            {t(m)}
          </label>
        ))}
      </fieldset>
      {mode === "online" ? (
        <div className="space-y-1">
          <label htmlFor={`${id}-url`} className="text-sm font-medium">
            {t("url")}
          </label>
          <Input
            id={`${id}-url`}
            type="url"
            required
            placeholder="https://"
            value={form.url}
            onChange={set("url")}
          />
        </div>
      ) : (
        <div className="space-y-1">
          <label htmlFor={`${id}-loc`} className="text-sm font-medium">
            {t("location")}
          </label>
          <Input
            id={`${id}-loc`}
            required
            maxLength={200}
            value={form.location}
            onChange={set("location")}
          />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`${id}-start`} className="text-sm font-medium">
            {t("starts")}
          </label>
          <Input
            id={`${id}-start`}
            type="datetime-local"
            required
            value={form.startsAt}
            onChange={set("startsAt")}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-end`} className="text-sm font-medium">
            {t("ends")}
          </label>
          <Input
            id={`${id}-end`}
            type="datetime-local"
            value={form.endsAt}
            onChange={set("endsAt")}
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`${id}-cap`} className="text-sm font-medium">
            {t("capacity")}
          </label>
          <Input
            id={`${id}-cap`}
            type="number"
            min={1}
            value={form.capacity}
            onChange={set("capacity")}
          />
        </div>
        {groups.length > 0 ? (
          <div className="space-y-1">
            <label htmlFor={`${id}-group`} className="text-sm font-medium">
              {t("group")}
            </label>
            <select
              id={`${id}-group`}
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
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {t(event ? "save" : "create")}
        </Button>
        {onClose ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={onClose}
          >
            {t("cancelEdit")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
