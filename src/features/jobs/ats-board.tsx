"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CalendarPlus, GripVertical, Loader2, Star } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MessageApplicationButton } from "@/features/messages/message-button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { PIPELINE, REJECT_TEMPLATES } from "@/features/jobs/schemas";
import { useRouter } from "@/i18n/navigation";
import {
  addApplicationNote,
  bulkRejectApplications,
  cancelInterview,
  loadCandidate,
  moveApplication,
  rateApplication,
  scheduleInterview,
} from "@/server/actions/applications";
import type { AtsRow, Candidate } from "@/server/queries/jobs";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}
const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-2 text-sm";

function Card({
  row,
  selected,
  onSelect,
  onOpen,
}: {
  row: AtsRow;
  selected: boolean;
  onSelect: (v: boolean) => void;
  onOpen: () => void;
}) {
  const t = useTranslations("jobs.ats");
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: row.id });
  return (
    <li
      ref={setNodeRef}
      style={
        transform
          ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
          : undefined
      }
      className={`rounded-lg border bg-background p-2 shadow-xs ${isDragging ? "relative z-20 opacity-80" : ""}`}
    >
      <div className="flex items-start gap-1">
        <button
          type="button"
          className="inline-flex size-9 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          aria-label={t("drag", { name: row.full_name ?? "—" })}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="min-h-9 flex-1 text-start"
          onClick={onOpen}
        >
          <span className="block text-sm font-semibold">
            {row.full_name ?? "—"}
          </span>
          <span className="block text-xs text-muted-foreground">
            {row.headline ?? row.city ?? ""}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            {row.match_score != null ? (
              <span className="rounded-full bg-brand/15 px-2 py-0.5 font-semibold text-brand-text">
                {row.match_score}%
              </span>
            ) : null}
            {row.rating ? (
              <span className="inline-flex items-center gap-0.5">
                <Star className="size-3 fill-current" aria-hidden="true" />
                {row.rating}
              </span>
            ) : null}
            {row.next_interview ? (
              <span className="inline-flex items-center gap-0.5">
                <CalendarPlus className="size-3" aria-hidden="true" />
                {t("interviewSoon")}
              </span>
            ) : null}
          </span>
        </button>
        <label className="inline-flex size-9 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            className="size-4"
            checked={selected}
            onChange={(e) => onSelect(e.target.checked)}
            aria-label={t("select", { name: row.full_name ?? "—" })}
          />
        </label>
      </div>
    </li>
  );
}

function Column({
  status,
  rows,
  selected,
  setSelected,
  onOpen,
}: {
  status: string;
  rows: AtsRow[];
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("jobs.pipeline");
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={t(status)}
      className={`flex w-64 shrink-0 flex-col gap-2 rounded-xl border bg-muted/40 p-2 ${isOver ? "ring-2 ring-brand" : ""}`}
    >
      <h3 className="flex items-center justify-between px-1 text-sm font-semibold">
        {t(status)}
        <span className="rounded-full bg-background px-2 text-xs">
          {rows.length}
        </span>
      </h3>
      <ul className="flex min-h-16 flex-col gap-2">
        {rows.map((r) => (
          <Card
            key={r.id}
            row={r}
            selected={selected.has(r.id)}
            onSelect={(v) => {
              const n = new Set(selected);
              if (v) n.add(r.id);
              else n.delete(r.id);
              setSelected(n);
            }}
            onOpen={() => onOpen(r.id)}
          />
        ))}
      </ul>
    </section>
  );
}

export function AtsBoard({
  rows: initialRows,
  interviewers,
}: {
  rows: AtsRow[];
  interviewers: { user_id: string; display_name: string }[];
}) {
  const t = useTranslations("jobs.ats");
  const err = useErrMsg();
  const router = useRouter();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const [rows, setRows] = useState(initialRows);
  const [prev, setPrev] = useState(initialRows);
  if (initialRows !== prev) {
    setPrev(initialRows);
    setRows(initialRows);
  }
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [, start] = useTransition();

  const move = (id: string, status: string) => {
    const before = rows;
    setRows(rows.map((r) => (r.id === id ? { ...r, status } : r)));
    start(async () => {
      const res = await moveApplication(id, status);
      if (!res.ok) {
        toast.error(err(res.error.code));
        setRows(before);
      } else {
        toast.success(t("moved"));
        router.refresh();
      }
    });
  };
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const row = rows.find((r) => r.id === e.active.id);
    if (row && row.status !== e.over.id && row.status !== "withdrawn")
      move(row.id, String(e.over.id));
  };

  const withdrawn = rows.filter((r) => r.status === "withdrawn");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted-foreground">{t("hint")}</p>
        {selected.size > 0 ? (
          <Button
            type="button"
            variant="outline"
            className="ms-auto min-h-11"
            onClick={() => setBulkOpen(true)}
          >
            {t("bulkReject", { count: selected.size })}
          </Button>
        ) : null}
      </div>
      <DndContext id="ats-board" sensors={sensors} onDragEnd={onDragEnd}>
        <div
          className="flex gap-3 overflow-x-auto pb-3"
          role="group"
          aria-label={t("board")}
        >
          {PIPELINE.map((s) => (
            <Column
              key={s}
              status={s}
              rows={rows.filter((r) => r.status === s)}
              selected={selected}
              setSelected={setSelected}
              onOpen={setOpenId}
            />
          ))}
        </div>
      </DndContext>
      {withdrawn.length ? (
        <p className="text-sm text-muted-foreground">
          {t("withdrawnCount", { count: withdrawn.length })}
        </p>
      ) : null}
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : null}
      <CandidateDrawer
        appId={openId}
        onClose={() => setOpenId(null)}
        interviewers={interviewers}
        onChanged={() => router.refresh()}
      />
      <BulkRejectDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        ids={[...selected]}
        onDone={() => {
          setSelected(new Set());
          setBulkOpen(false);
          router.refresh();
        }}
      />
    </div>
  );
}

function BulkRejectDialog({
  open,
  onClose,
  ids,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  ids: string[];
  onDone: () => void;
}) {
  const t = useTranslations("jobs.ats");
  const err = useErrMsg();
  const [tpl, setTpl] = useState<(typeof REJECT_TEMPLATES)[number]>("generic");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const text = message || t(`templates.${tpl}`);
  return (
    <Sheet open={open} onOpenChange={(o) => (!o ? onClose() : null)}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t("bulkTitle", { count: ids.length })}</SheetTitle>
          <SheetDescription>{t("bulkDesc")}</SheetDescription>
        </SheetHeader>
        <form
          className="space-y-3 px-4 pb-4"
          onSubmit={(ev) => {
            ev.preventDefault();
            start(async () => {
              const res = await bulkRejectApplications(ids, text);
              if (!res.ok) return void toast.error(err(res.error.code));
              toast.success(t("rejectedCount", { count: res.data.count }));
              onDone();
            });
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="br-tpl">{t("template")}</Label>
            <select
              id="br-tpl"
              className={selectCls}
              value={tpl}
              onChange={(e) => {
                setTpl(e.target.value as typeof tpl);
                setMessage("");
              }}
            >
              {REJECT_TEMPLATES.map((x) => (
                <option key={x} value={x}>
                  {t(`templateNames.${x}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="br-msg">{t("message")}</Label>
            <Textarea
              id="br-msg"
              rows={5}
              value={text}
              maxLength={1000}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            variant="destructive"
            className="min-h-11"
            disabled={pending}
          >
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            {t("confirmReject")}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function CandidateDrawer({
  appId,
  onClose,
  interviewers,
  onChanged,
}: {
  appId: string | null;
  onClose: () => void;
  interviewers: { user_id: string; display_name: string }[];
  onChanged: () => void;
}) {
  const t = useTranslations("jobs.ats");
  const ts = useTranslations("jobs.pipeline");
  const err = useErrMsg();
  const format = useFormatter();
  const locale = (useLocale() === "en" ? "en" : "fr") as "en" | "fr";
  const [data, setData] = useState<{
    candidate: Candidate;
    cvUrl: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [moveTo, setMoveTo] = useState("");
  const [moveNote, setMoveNote] = useState("");
  const [iv, setIv] = useState({
    at: "",
    duration: "30",
    mode: "video",
    location: "",
    who: [] as string[],
  });

  const reload = (id: string) =>
    loadCandidate(id).then((res) => {
      setLoading(false);
      if (res.ok) setData(res.data);
      else toast.error(err(res.error.code));
    });
  useEffect(() => {
    if (!appId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading flag for the fetch started by this effect
    setLoading(true);
    setData(null);
    void reload(appId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId]);

  const c = data?.candidate;
  const refresh = () => {
    if (appId) void reload(appId);
    onChanged();
  };
  return (
    <Sheet open={Boolean(appId)} onOpenChange={(o) => (!o ? onClose() : null)}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{c?.profile.full_name ?? t("candidate")}</SheetTitle>
          <SheetDescription>{c?.profile.headline ?? ""}</SheetDescription>
        </SheetHeader>
        {loading || !c ? (
          <p role="status" className="px-4 text-sm text-muted-foreground">
            {t("loading")}
          </p>
        ) : (
          <div className="space-y-6 px-4 pb-8 text-sm">
            <section className="space-y-1">
              <p>
                <span className="rounded-full bg-muted px-2 py-0.5 font-semibold">
                  {ts(c.application.status)}
                </span>
                {c.application.match_score != null ? (
                  <span className="ms-2 font-semibold text-brand-text">
                    {c.application.match_score}%
                  </span>
                ) : null}
              </p>
              <div className="pt-1">
                <MessageApplicationButton applicationId={c.application.id} />
              </div>
              {c.profile.phone ? (
                <p>
                  <a className="underline" href={`tel:${c.profile.phone}`}>
                    {c.profile.phone}
                  </a>
                </p>
              ) : null}
              {c.profile.city ? (
                <p className="text-muted-foreground">
                  {[c.profile.city, c.profile.region]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              ) : null}
              {c.profile.handle ? (
                <p>
                  <a
                    className="underline"
                    href={`/${locale}/u/${c.profile.handle}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t("publicProfile")}
                  </a>
                </p>
              ) : null}
              {data?.cvUrl ? (
                <p>
                  <a
                    className="underline"
                    href={data.cvUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t("downloadCv", {
                      name: c.application.document_name ?? "CV",
                    })}
                  </a>
                </p>
              ) : (
                <p className="text-muted-foreground">{t("noCv")}</p>
              )}
            </section>

            <section className="space-y-2" aria-label={t("move")}>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-40 flex-1 space-y-1">
                  <Label htmlFor="mv">{t("move")}</Label>
                  <select
                    id="mv"
                    className={selectCls}
                    value={moveTo}
                    onChange={(e) => setMoveTo(e.target.value)}
                  >
                    <option value="">—</option>
                    {PIPELINE.filter((s) => s !== c.application.status).map(
                      (s) => (
                        <option key={s} value={s}>
                          {ts(s)}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div className="min-w-40 flex-1 space-y-1">
                  <Label htmlFor="mvn">{t("moveNote")}</Label>
                  <Input
                    id="mvn"
                    className="min-h-11"
                    value={moveNote}
                    onChange={(e) => setMoveNote(e.target.value)}
                    maxLength={500}
                  />
                </div>
                <Button
                  type="button"
                  className="min-h-11"
                  disabled={!moveTo || pending}
                  onClick={() =>
                    start(async () => {
                      const res = await moveApplication(
                        c.application.id,
                        moveTo,
                        moveNote,
                      );
                      if (!res.ok) return void toast.error(err(res.error.code));
                      toast.success(t("moved"));
                      setMoveTo("");
                      setMoveNote("");
                      refresh();
                    })
                  }
                >
                  {t("moveBtn")}
                </Button>
              </div>
            </section>

            <section className="space-y-1" aria-label={t("rating")}>
              <p className="font-medium">{t("rating")}</p>
              <div className="flex gap-1" role="group" aria-label={t("rating")}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Button
                    key={n}
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={t("rateN", { n })}
                    aria-pressed={(c.application.rating ?? 0) >= n}
                    onClick={() =>
                      start(async () => {
                        const res = await rateApplication(c.application.id, n);
                        if (!res.ok)
                          return void toast.error(err(res.error.code));
                        refresh();
                      })
                    }
                  >
                    <Star
                      className={
                        (c.application.rating ?? 0) >= n
                          ? "fill-current text-brand-text"
                          : ""
                      }
                      aria-hidden="true"
                    />
                  </Button>
                ))}
              </div>
            </section>

            {c.application.cover_letter ? (
              <section className="space-y-1">
                <h3 className="font-medium">{t("cover")}</h3>
                <p className="whitespace-pre-line text-muted-foreground">
                  {c.application.cover_letter}
                </p>
              </section>
            ) : null}
            {c.application.answers.length ? (
              <section className="space-y-2">
                <h3 className="font-medium">{t("answers")}</h3>
                <dl className="space-y-2">
                  {c.application.answers.map((a) => (
                    <div key={a.id}>
                      <dt className="text-muted-foreground">{a.question}</dt>
                      <dd className="font-medium">{a.answer || "—"}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}

            {c.application.match_explanation ? (
              <section className="space-y-1">
                <h3 className="font-medium">{t("matchTitle")}</h3>
                <p>
                  {t("matchSummary", {
                    have: c.application.match_explanation.matched.length,
                    total: c.application.match_explanation.total,
                  })}
                </p>
                {c.application.match_explanation.missing.length ? (
                  <p className="text-muted-foreground">
                    {t("missing")}:{" "}
                    {c.application.match_explanation.missing
                      .map((m) => m.name[locale])
                      .join(", ")}
                  </p>
                ) : null}
              </section>
            ) : null}

            <section className="space-y-1">
              <h3 className="font-medium">{t("skills")}</h3>
              <ul className="flex flex-wrap gap-2">
                {c.skills.map((s, i) => (
                  <li
                    key={i}
                    className="rounded-full border px-2 py-0.5 text-xs"
                  >
                    {s.name[locale]} · L{s.level}
                    {s.source !== "self" ? ` · ${t(`source.${s.source}`)}` : ""}
                  </li>
                ))}
              </ul>
            </section>
            {c.experiences.length ? (
              <section className="space-y-1">
                <h3 className="font-medium">{t("experience")}</h3>
                <ul className="space-y-1">
                  {c.experiences.map((e, i) => (
                    <li key={i}>
                      {e.title} — {e.company}{" "}
                      <span className="text-muted-foreground">
                        ({e.start_date.slice(0, 4)}–
                        {e.end_date ? e.end_date.slice(0, 4) : t("present")})
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {c.educations.length ? (
              <section className="space-y-1">
                <h3 className="font-medium">{t("education")}</h3>
                <ul className="space-y-1">
                  {c.educations.map((e, i) => (
                    <li key={i}>
                      {e.degree}
                      {e.field ? `, ${e.field}` : ""} — {e.institution}
                      {e.end_year ? ` (${e.end_year})` : ""}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {c.credentials.length ? (
              <section className="space-y-1">
                <h3 className="font-medium">{t("credentials")}</h3>
                <ul className="space-y-1">
                  {c.credentials.map((cr) => (
                    <li key={cr.code}>
                      <a
                        className="underline"
                        href={`/${locale}/verify/${cr.code}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {cr.title[locale]}
                      </a>{" "}
                      <span className="text-muted-foreground">
                        — {cr.issuer}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="space-y-2">
              <h3 className="font-medium">{t("interviews")}</h3>
              {c.interviews.length ? (
                <ul className="space-y-2">
                  {c.interviews.map((i) => (
                    <li
                      key={i.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2"
                    >
                      <span>
                        {format.dateTime(new Date(i.scheduled_at), {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "Africa/Douala",
                        })}{" "}
                        · {t(`modes.${i.mode}`)}
                        {i.status !== "scheduled" ? (
                          <em className="ms-2 text-muted-foreground">
                            {t(`ivStatus.${i.status}`)}
                          </em>
                        ) : null}
                      </span>
                      {i.status === "scheduled" ? (
                        <span className="flex gap-1">
                          <a
                            className="inline-flex min-h-11 items-center px-2 underline"
                            href={`/api/ics/${i.id}`}
                          >
                            {t("ics")}
                          </a>
                          <Button
                            type="button"
                            variant="ghost"
                            className="min-h-11"
                            disabled={pending}
                            onClick={() =>
                              start(async () => {
                                const res = await cancelInterview(i.id);
                                if (!res.ok)
                                  return void toast.error(err(res.error.code));
                                refresh();
                              })
                            }
                          >
                            {t("cancelInterview")}
                          </Button>
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              <form
                className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  start(async () => {
                    const res = await scheduleInterview({
                      applicationId: c.application.id,
                      at: new Date(iv.at).toISOString(),
                      duration: iv.duration,
                      mode: iv.mode,
                      location: iv.location,
                      interviewers: iv.who,
                    });
                    if (!res.ok) return void toast.error(err(res.error.code));
                    toast.success(t("scheduled"));
                    setIv({ ...iv, at: "", location: "", who: [] });
                    refresh();
                  });
                }}
              >
                <div className="space-y-1">
                  <Label htmlFor="iv-at">{t("ivAt")}</Label>
                  <Input
                    id="iv-at"
                    type="datetime-local"
                    required
                    className="min-h-11"
                    value={iv.at}
                    onChange={(e) => setIv({ ...iv, at: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="iv-dur">{t("ivDuration")}</Label>
                  <Input
                    id="iv-dur"
                    type="number"
                    min={10}
                    max={480}
                    className="min-h-11"
                    value={iv.duration}
                    onChange={(e) => setIv({ ...iv, duration: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="iv-mode">{t("ivMode")}</Label>
                  <select
                    id="iv-mode"
                    className={selectCls}
                    value={iv.mode}
                    onChange={(e) => setIv({ ...iv, mode: e.target.value })}
                  >
                    {(["video", "phone", "onsite"] as const).map((m) => (
                      <option key={m} value={m}>
                        {t(`modes.${m}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="iv-loc">{t("ivLocation")}</Label>
                  <Input
                    id="iv-loc"
                    className="min-h-11"
                    value={iv.location}
                    onChange={(e) => setIv({ ...iv, location: e.target.value })}
                    maxLength={300}
                  />
                </div>
                {interviewers.length ? (
                  <fieldset className="sm:col-span-2">
                    <legend className="text-sm font-medium">
                      {t("interviewers")}
                    </legend>
                    <div className="flex flex-wrap gap-3">
                      {interviewers.map((m) => (
                        <label
                          key={m.user_id}
                          className="flex min-h-9 items-center gap-2"
                        >
                          <input
                            type="checkbox"
                            className="size-4"
                            checked={iv.who.includes(m.user_id)}
                            onChange={(e) =>
                              setIv({
                                ...iv,
                                who: e.target.checked
                                  ? [...iv.who, m.user_id]
                                  : iv.who.filter((x) => x !== m.user_id),
                              })
                            }
                          />
                          {m.display_name}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ) : null}
                <div className="sm:col-span-2">
                  <Button type="submit" className="min-h-11" disabled={pending}>
                    <CalendarPlus aria-hidden="true" />
                    {t("schedule")}
                  </Button>
                </div>
              </form>
            </section>

            <section className="space-y-2">
              <h3 className="font-medium">{t("timeline")}</h3>
              <ol className="space-y-2 border-s-2 ps-3">
                {c.events.map((e) => (
                  <li key={e.id}>
                    <p className={e.kind === "note" ? "italic" : "font-medium"}>
                      {e.kind === "status_change" && e.to
                        ? ts(e.to)
                        : e.kind === "note"
                          ? t("noteLabel")
                          : t("interviewLabel")}
                      {e.actor ? (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          · {e.actor}
                        </span>
                      ) : null}
                    </p>
                    {e.body ? (
                      <p className="text-muted-foreground">{e.body}</p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {format.dateTime(new Date(e.created_at), {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </li>
                ))}
              </ol>
              <form
                className="space-y-2"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  start(async () => {
                    const res = await addApplicationNote(
                      c.application.id,
                      note,
                    );
                    if (!res.ok) return void toast.error(err(res.error.code));
                    setNote("");
                    refresh();
                  });
                }}
              >
                <Label htmlFor="note">{t("addNote")}</Label>
                <Textarea
                  id="note"
                  rows={3}
                  value={note}
                  maxLength={4000}
                  onChange={(e) => setNote(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">{t("noteHint")}</p>
                <Button
                  type="submit"
                  variant="outline"
                  className="min-h-11"
                  disabled={pending || !note.trim()}
                >
                  {t("saveNote")}
                </Button>
              </form>
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
