"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Loader2,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LESSON_TYPES } from "@/features/academy/schemas";
import { useRouter } from "@/i18n/navigation";
import { Progress } from "@/components/ui/progress";
import { uploadFile } from "@/lib/upload-client";
import {
  addLesson,
  addModule,
  deleteLesson,
  deleteModule,
  deleteQuestion,
  renameModule,
  reorderLessons,
  reorderModules,
  saveAssignmentSettings,
  saveQuestion,
  saveQuizSettings,
  updateLesson,
  uploadLessonMedia,
} from "@/server/actions/studio";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}
const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-2 text-sm";

export type StudioLesson = {
  id: string;
  module_id: string;
  type: (typeof LESSON_TYPES)[number];
  title: string;
  body: string;
  media_url: string | null;
  audio_url: string | null;
  media_path: string | null;
  duration_min: number;
  size_mb: number;
  is_preview: boolean;
};
export type StudioModule = {
  id: string;
  title: string;
  lessons: StudioLesson[];
};
export type StudioQuestion = {
  id: string;
  kind: "single" | "multi" | "true_false" | "short";
  prompt: string;
  options: { id: string; text: string }[];
  explanation: string | null;
  points: number;
  answer: string | string[] | boolean;
};
export type StudioQuiz = {
  lessonId: string;
  quizId: string;
  pass_mark: number;
  max_attempts: number;
  questions: StudioQuestion[];
};
export type StudioAssignment = {
  lessonId: string;
  instructions: string;
  max_points: number;
  pass_percent: number;
};

// ------------------------------------------------------------------ sortable
function SortableRow({
  id,
  children,
  label,
}: {
  id: string;
  label: string;
  children: (handle: React.ReactNode) => React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const handle = (
    <button
      type="button"
      className="inline-flex size-11 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      aria-label={label}
      {...attributes}
      {...listeners}
    >
      <GripVertical aria-hidden="true" />
    </button>
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-10 opacity-80" : undefined}
    >
      {children(handle)}
    </li>
  );
}

function useSorters() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
}

// ----------------------------------------------------------------- curriculum
export function Curriculum({
  courseId,
  modules,
  quizzes,
  assignments,
  locked,
}: {
  courseId: string;
  modules: StudioModule[];
  quizzes: StudioQuiz[];
  assignments: StudioAssignment[];
  locked: boolean;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const router = useRouter();
  const sensors = useSorters();
  const [mods, setMods] = useState(modules);
  const [prev, setPrev] = useState(modules);
  if (modules !== prev) {
    setPrev(modules);
    setMods(modules);
  }
  const [newModule, setNewModule] = useState("");
  const [pending, start] = useTransition();

  const onModuleDrag = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = mods.findIndex((m) => m.id === e.active.id);
    const to = mods.findIndex((m) => m.id === e.over!.id);
    const next = arrayMove(mods, from, to);
    setMods(next);
    start(async () => {
      const res = await reorderModules({ ids: next.map((m) => m.id) });
      if (!res.ok) {
        toast.error(err(res.error.code));
        setMods(mods);
      }
    });
  };

  return (
    <div className="space-y-4">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onModuleDrag}
      >
        <SortableContext
          items={mods.map((m) => m.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="space-y-4">
            {mods.map((m) => (
              <SortableRow
                key={m.id}
                id={m.id}
                label={t("dragModule", { title: m.title })}
              >
                {(handle) => (
                  <ModuleCard
                    courseId={courseId}
                    module={m}
                    handle={locked ? null : handle}
                    quizzes={quizzes}
                    assignments={assignments}
                    locked={locked}
                    onRefresh={() => router.refresh()}
                  />
                )}
              </SortableRow>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {mods.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {t("noModules")}
        </p>
      ) : null}
      {locked ? null : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            start(async () => {
              const res = await addModule(courseId, newModule);
              if (!res.ok) return void toast.error(err(res.error.code));
              setNewModule("");
              router.refresh();
            });
          }}
        >
          <div className="min-w-48 flex-1 space-y-1">
            <Label htmlFor="new-module">{t("moduleTitle")}</Label>
            <Input
              id="new-module"
              className="min-h-11"
              value={newModule}
              onChange={(e) => setNewModule(e.target.value)}
              required
              maxLength={140}
            />
          </div>
          <Button type="submit" className="min-h-11" disabled={pending}>
            {t("addModule")}
          </Button>
        </form>
      )}
    </div>
  );
}

function ModuleCard({
  courseId,
  module: m,
  handle,
  quizzes,
  assignments,
  locked,
  onRefresh,
}: {
  courseId: string;
  module: StudioModule;
  handle: React.ReactNode;
  quizzes: StudioQuiz[];
  assignments: StudioAssignment[];
  locked: boolean;
  onRefresh: () => void;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const sensors = useSorters();
  const [title, setTitle] = useState(m.title);
  const [lessons, setLessons] = useState(m.lessons);
  const [prev, setPrev] = useState(m.lessons);
  if (m.lessons !== prev) {
    setPrev(m.lessons);
    setLessons(m.lessons);
  }
  const [, start] = useTransition();
  const [adding, setAdding] = useState<{
    type: (typeof LESSON_TYPES)[number];
    title: string;
  }>({
    type: "video",
    title: "",
  });
  const [openId, setOpenId] = useState<string | null>(null);

  const reorder = (next: StudioLesson[]) => {
    const before = lessons;
    setLessons(next);
    start(async () => {
      const res = await reorderLessons({ ids: next.map((l) => l.id) });
      if (!res.ok) {
        toast.error(err(res.error.code));
        setLessons(before);
      }
    });
  };
  const onDrag = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    reorder(
      arrayMove(
        lessons,
        lessons.findIndex((l) => l.id === e.active.id),
        lessons.findIndex((l) => l.id === e.over!.id),
      ),
    );
  };

  return (
    <section className="rounded-xl border bg-card" aria-label={m.title}>
      <div className="flex flex-wrap items-center gap-2 border-b p-2">
        {handle}
        <Input
          aria-label={t("moduleTitle")}
          className="min-h-11 flex-1 font-semibold"
          value={title}
          disabled={locked}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            if (title.trim() && title !== m.title)
              start(async () => {
                const res = await renameModule(m.id, title);
                if (!res.ok) toast.error(err(res.error.code));
                else onRefresh();
              });
          }}
        />
        {locked ? null : (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={t("deleteModule", { title: m.title })}
            onClick={() => {
              if (window.confirm(t("deleteModuleConfirm")))
                start(async () => {
                  const res = await deleteModule({ id: m.id });
                  if (!res.ok) toast.error(err(res.error.code));
                  else onRefresh();
                });
            }}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        )}
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDrag}
      >
        <SortableContext
          items={lessons.map((l) => l.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="divide-y">
            {lessons.map((l, i) => (
              <SortableRow
                key={l.id}
                id={l.id}
                label={t("dragLesson", { title: l.title })}
              >
                {(lh) => (
                  <div>
                    <div className="flex items-center gap-1 p-1">
                      {locked ? null : lh}
                      <button
                        type="button"
                        className="flex min-h-11 flex-1 items-center gap-2 rounded-md px-2 text-start text-sm hover:bg-muted"
                        aria-expanded={openId === l.id}
                        onClick={() => setOpenId(openId === l.id ? null : l.id)}
                      >
                        <span className="rounded bg-muted px-1.5 py-0.5 text-xs uppercase">
                          {t(`lessonTypes.${l.type}`)}
                        </span>
                        <span className="font-medium">{l.title}</span>
                      </button>
                      {locked ? null : (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-11"
                            disabled={i === 0}
                            aria-label={t("moveUp", { title: l.title })}
                            onClick={() =>
                              reorder(arrayMove(lessons, i, i - 1))
                            }
                          >
                            <ChevronUp aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-11"
                            disabled={i === lessons.length - 1}
                            aria-label={t("moveDown", { title: l.title })}
                            onClick={() =>
                              reorder(arrayMove(lessons, i, i + 1))
                            }
                          >
                            <ChevronDown aria-hidden="true" />
                          </Button>
                        </>
                      )}
                    </div>
                    {openId === l.id ? (
                      <LessonEditor
                        courseId={courseId}
                        lesson={l}
                        quiz={quizzes.find((q) => q.lessonId === l.id) ?? null}
                        assignment={
                          assignments.find((a) => a.lessonId === l.id) ?? null
                        }
                        locked={locked}
                        onRefresh={onRefresh}
                      />
                    ) : null}
                  </div>
                )}
              </SortableRow>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {locked ? null : (
        <form
          className="flex flex-wrap items-end gap-2 border-t p-3"
          onSubmit={(ev) => {
            ev.preventDefault();
            start(async () => {
              const res = await addLesson(m.id, {
                type: adding.type,
                title: adding.title,
                body: "",
                media_url: "",
                audio_url: "",
                duration_min: 5,
                size_mb: 0,
                is_preview: false,
              });
              if (!res.ok) return void toast.error(err(res.error.code));
              setAdding({ ...adding, title: "" });
              setOpenId(res.data.id);
              onRefresh();
            });
          }}
        >
          <div className="min-w-40 flex-1 space-y-1">
            <Label htmlFor={`nl-${m.id}`}>{t("lessonTitle")}</Label>
            <Input
              id={`nl-${m.id}`}
              className="min-h-11"
              value={adding.title}
              onChange={(e) => setAdding({ ...adding, title: e.target.value })}
              required
              maxLength={140}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`nt-${m.id}`}>{t("lessonType")}</Label>
            <select
              id={`nt-${m.id}`}
              className={selectCls}
              value={adding.type}
              onChange={(e) =>
                setAdding({
                  ...adding,
                  type: e.target.value as typeof adding.type,
                })
              }
            >
              {LESSON_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(`lessonTypes.${x}`)}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" className="min-h-11">
            {t("addLesson")}
          </Button>
        </form>
      )}
    </section>
  );
}

// -------------------------------------------------------------- lesson editor
function LessonEditor({
  courseId,
  lesson: l,
  quiz,
  assignment,
  locked,
  onRefresh,
}: {
  courseId: string;
  lesson: StudioLesson;
  quiz: StudioQuiz | null;
  assignment: StudioAssignment | null;
  locked: boolean;
  onRefresh: () => void;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const [pending, start] = useTransition();
  const [v, setV] = useState({
    type: l.type,
    title: l.title,
    body: l.body,
    media_url: l.media_url ?? "",
    audio_url: l.audio_url ?? "",
    duration_min: String(l.duration_min),
    size_mb: String(l.size_mb),
    is_preview: l.is_preview,
  });
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) =>
    setV((s) => ({ ...s, [k]: val }));
  const mediaType =
    l.type === "video" || l.type === "audio" || l.type === "pdf";
  return (
    <div className="space-y-4 bg-muted/30 p-3">
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          start(async () => {
            const res = await updateLesson(l.id, v);
            if (!res.ok) return void toast.error(err(res.error.code));
            toast.success(t("saved"));
            onRefresh();
          });
        }}
      >
        <fieldset disabled={locked} className="contents">
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`lt-${l.id}`}>{t("lessonTitle")}</Label>
            <Input
              id={`lt-${l.id}`}
              className="min-h-11"
              value={v.title}
              onChange={(e) => set("title", e.target.value)}
              required
            />
          </div>
          {l.type === "text" ? (
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`lb-${l.id}`}>{t("lessonBody")}</Label>
              <Textarea
                id={`lb-${l.id}`}
                rows={8}
                value={v.body}
                onChange={(e) => set("body", e.target.value)}
              />
            </div>
          ) : null}
          {mediaType ? (
            <>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor={`lm-${l.id}`}>{t("mediaUrl")}</Label>
                <Input
                  id={`lm-${l.id}`}
                  type="url"
                  inputMode="url"
                  className="min-h-11"
                  placeholder="https://"
                  value={v.media_url}
                  onChange={(e) => set("media_url", e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {t("mediaUrlHint")}
                </p>
              </div>
              {l.type === "video" ? (
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor={`la-${l.id}`}>{t("audioUrl")}</Label>
                  <Input
                    id={`la-${l.id}`}
                    type="url"
                    inputMode="url"
                    className="min-h-11"
                    placeholder="https://"
                    value={v.audio_url}
                    onChange={(e) => set("audio_url", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("audioUrlHint")}
                  </p>
                </div>
              ) : null}
              <div className="space-y-1">
                <Label htmlFor={`ld-${l.id}`}>{t("durationMin")}</Label>
                <Input
                  id={`ld-${l.id}`}
                  type="number"
                  min={0}
                  className="min-h-11"
                  value={v.duration_min}
                  onChange={(e) => set("duration_min", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`ls-${l.id}`}>{t("sizeMb")}</Label>
                <Input
                  id={`ls-${l.id}`}
                  type="number"
                  min={0}
                  step="0.1"
                  className="min-h-11"
                  value={v.size_mb}
                  onChange={(e) => set("size_mb", e.target.value)}
                />
              </div>
            </>
          ) : null}
          <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="size-5"
              checked={v.is_preview}
              onChange={(e) => set("is_preview", e.target.checked)}
            />
            {t("preview")}
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" className="min-h-11" disabled={pending}>
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              {t("saveLesson")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => {
                if (window.confirm(t("deleteLessonConfirm")))
                  start(async () => {
                    const res = await deleteLesson({ id: l.id });
                    if (!res.ok) toast.error(err(res.error.code));
                    else onRefresh();
                  });
              }}
            >
              {t("deleteLesson")}
            </Button>
          </div>
        </fieldset>
      </form>
      {mediaType && !locked ? (
        <MediaUpload
          courseId={courseId}
          lessonId={l.id}
          hasFile={Boolean(l.media_path)}
          onDone={onRefresh}
        />
      ) : null}
      {l.type === "quiz" && quiz ? (
        <QuizEditor quiz={quiz} locked={locked} onRefresh={onRefresh} />
      ) : null}
      {l.type === "assignment" && assignment ? (
        <AssignmentEditor
          a={assignment}
          locked={locked}
          onRefresh={onRefresh}
        />
      ) : null}
    </div>
  );
}

function MediaUpload({
  courseId,
  lessonId,
  hasFile,
  onDone,
}: {
  courseId: string;
  lessonId: string;
  hasFile: boolean;
  onDone: () => void;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const [pending, start] = useTransition();
  const [percent, setPercent] = useState<number | null>(null);
  return (
    <form
      className="space-y-1"
      onSubmit={(ev) => {
        ev.preventDefault();
        const file = new FormData(ev.currentTarget).get("file");
        if (!(file instanceof File)) return;
        setPercent(0);
        start(async () => {
          const up = await uploadFile("lesson", file, {
            folder: courseId,
            onProgress: setPercent,
          });
          setPercent(null);
          if (!up.ok) return void toast.error(err(up.error.code));
          const res = await uploadLessonMedia({
            lessonId,
            path: up.data.path,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("uploaded"));
          onDone();
        });
      }}
    >
      <Label htmlFor={`up-${lessonId}`}>{t("upload")}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={`up-${lessonId}`}
          name="file"
          type="file"
          required
          accept="video/mp4,video/webm,audio/mpeg,application/pdf"
          className="max-w-sm"
        />
        <Button
          type="submit"
          variant="outline"
          className="min-h-11"
          disabled={pending}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("uploadBtn")}
        </Button>
      </div>
      {percent !== null ? (
        <div className="max-w-sm space-y-1">
          <Progress value={percent} aria-label={t("uploadProgress")} />
          <p className="text-xs text-muted-foreground">
            {t("uploadingPercent", { percent })}
          </p>
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {hasFile ? t("hasFile") : t("uploadHint")}
      </p>
    </form>
  );
}

function AssignmentEditor({
  a,
  locked,
  onRefresh,
}: {
  a: StudioAssignment;
  locked: boolean;
  onRefresh: () => void;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const [pending, start] = useTransition();
  const [v, setV] = useState({
    instructions: a.instructions,
    max_points: String(a.max_points),
    pass_percent: String(a.pass_percent),
  });
  return (
    <form
      className="grid gap-3 rounded-lg border bg-card p-3 sm:grid-cols-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await saveAssignmentSettings({
            lessonId: a.lessonId,
            ...v,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          onRefresh();
        });
      }}
    >
      <fieldset disabled={locked} className="contents">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor={`ai-${a.lessonId}`}>{t("instructions")}</Label>
          <Textarea
            id={`ai-${a.lessonId}`}
            rows={5}
            value={v.instructions}
            onChange={(e) => setV({ ...v, instructions: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`ap-${a.lessonId}`}>{t("maxPoints")}</Label>
          <Input
            id={`ap-${a.lessonId}`}
            type="number"
            min={1}
            className="min-h-11"
            value={v.max_points}
            onChange={(e) => setV({ ...v, max_points: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`ac-${a.lessonId}`}>{t("passPercent")}</Label>
          <Input
            id={`ac-${a.lessonId}`}
            type="number"
            min={1}
            max={100}
            className="min-h-11"
            value={v.pass_percent}
            onChange={(e) => setV({ ...v, pass_percent: e.target.value })}
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" className="min-h-11" disabled={pending}>
            {t("saveAssignment")}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

// ------------------------------------------------------------------- quiz
const OPT_IDS = ["a", "b", "c", "d", "e", "f"];

function QuizEditor({
  quiz,
  locked,
  onRefresh,
}: {
  quiz: StudioQuiz;
  locked: boolean;
  onRefresh: () => void;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const [pending, start] = useTransition();
  const [settings, setSettings] = useState({
    pass_mark: String(quiz.pass_mark),
    max_attempts: String(quiz.max_attempts),
  });
  const [editing, setEditing] = useState<string | "new" | null>(null);
  return (
    <div className="space-y-3 rounded-lg border bg-card p-3">
      <h4 className="font-semibold">{t("quiz")}</h4>
      <form
        className="grid gap-3 sm:grid-cols-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          start(async () => {
            const res = await saveQuizSettings({
              lessonId: quiz.lessonId,
              ...settings,
            });
            if (!res.ok) return void toast.error(err(res.error.code));
            toast.success(t("saved"));
            onRefresh();
          });
        }}
      >
        <fieldset disabled={locked} className="contents">
          <div className="space-y-1">
            <Label htmlFor={`qm-${quiz.quizId}`}>{t("passMark")}</Label>
            <Input
              id={`qm-${quiz.quizId}`}
              type="number"
              min={1}
              max={100}
              className="min-h-11"
              value={settings.pass_mark}
              onChange={(e) =>
                setSettings({ ...settings, pass_mark: e.target.value })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`qa-${quiz.quizId}`}>{t("maxAttempts")}</Label>
            <Input
              id={`qa-${quiz.quizId}`}
              type="number"
              min={1}
              max={20}
              className="min-h-11"
              value={settings.max_attempts}
              onChange={(e) =>
                setSettings({ ...settings, max_attempts: e.target.value })
              }
            />
          </div>
          <Button
            type="submit"
            className="min-h-11 self-end"
            disabled={pending}
          >
            {t("saveQuizSettings")}
          </Button>
        </fieldset>
      </form>
      <ol className="space-y-2">
        {quiz.questions.map((q, i) => (
          <li key={q.id} className="rounded-lg border p-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                className="min-h-11 flex-1 text-start text-sm font-medium"
                onClick={() => setEditing(editing === q.id ? null : q.id)}
                aria-expanded={editing === q.id}
              >
                {i + 1}. {q.prompt}
              </button>
              {locked ? null : (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={t("deleteQuestion")}
                  onClick={() =>
                    start(async () => {
                      const res = await deleteQuestion({ id: q.id });
                      if (!res.ok) toast.error(err(res.error.code));
                      else onRefresh();
                    })
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
            </div>
            {editing === q.id ? (
              <QuestionForm
                quizId={quiz.quizId}
                q={q}
                locked={locked}
                onDone={() => {
                  setEditing(null);
                  onRefresh();
                }}
              />
            ) : null}
          </li>
        ))}
      </ol>
      {locked ? null : editing === "new" ? (
        <QuestionForm
          quizId={quiz.quizId}
          q={null}
          locked={false}
          onDone={() => {
            setEditing(null);
            onRefresh();
          }}
        />
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setEditing("new")}
        >
          {t("addQuestion")}
        </Button>
      )}
    </div>
  );
}

function QuestionForm({
  quizId,
  q,
  locked,
  onDone,
}: {
  quizId: string;
  q: StudioQuestion | null;
  locked: boolean;
  onDone: () => void;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const key = q?.id ?? "new";
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<StudioQuestion["kind"]>(q?.kind ?? "single");
  const [prompt, setPrompt] = useState(q?.prompt ?? "");
  const [explanation, setExplanation] = useState(q?.explanation ?? "");
  const [points, setPoints] = useState(String(q?.points ?? 1));
  const [options, setOptions] = useState<{ id: string; text: string }[]>(
    q?.options?.length
      ? q.options
      : [
          { id: "a", text: "" },
          { id: "b", text: "" },
        ],
  );
  const [correct, setCorrect] = useState<string[]>(
    Array.isArray(q?.answer)
      ? (q.answer as string[])
      : typeof q?.answer === "string"
        ? [q.answer]
        : [],
  );
  const [tf, setTf] = useState<boolean>(
    typeof q?.answer === "boolean" ? q.answer : true,
  );
  const [shortAns, setShortAns] = useState(
    q?.kind === "short" && Array.isArray(q.answer)
      ? (q.answer as string[]).join(", ")
      : "",
  );
  const choice = kind === "single" || kind === "multi";

  const answer = (): string | string[] | boolean =>
    kind === "single"
      ? (correct[0] ?? "")
      : kind === "multi"
        ? correct
        : kind === "true_false"
          ? tf
          : shortAns
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

  return (
    <form
      className="mt-2 space-y-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await saveQuestion(quizId, q?.id ?? null, {
            kind,
            prompt,
            options: choice ? options : [],
            explanation,
            points,
            answer: answer(),
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          onDone();
        });
      }}
    >
      <fieldset disabled={locked} className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor={`qk-${key}`}>{t("questionKind")}</Label>
          <select
            id={`qk-${key}`}
            className={selectCls}
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as typeof kind);
              setCorrect([]);
            }}
          >
            {(["single", "multi", "true_false", "short"] as const).map((k) => (
              <option key={k} value={k}>
                {t(`questionKinds.${k}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`qp-${key}`}>{t("questionPrompt")}</Label>
          <Textarea
            id={`qp-${key}`}
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            required
            maxLength={1000}
          />
        </div>
        {choice ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">{t("options")}</p>
            {options.map((o, i) => (
              <div key={o.id} className="flex items-center gap-2">
                <input
                  type={kind === "single" ? "radio" : "checkbox"}
                  name={`correct-${key}`}
                  className="size-5"
                  aria-label={t("markCorrect", { n: i + 1 })}
                  checked={correct.includes(o.id)}
                  onChange={(e) =>
                    setCorrect(
                      kind === "single"
                        ? [o.id]
                        : e.target.checked
                          ? [...correct, o.id]
                          : correct.filter((c) => c !== o.id),
                    )
                  }
                />
                <Input
                  aria-label={t("optionText", { n: i + 1 })}
                  className="min-h-11"
                  value={o.text}
                  onChange={(e) =>
                    setOptions(
                      options.map((x) =>
                        x.id === o.id ? { ...x, text: e.target.value } : x,
                      ),
                    )
                  }
                  maxLength={300}
                />
              </div>
            ))}
            {options.length < 6 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11"
                onClick={() =>
                  setOptions([
                    ...options,
                    { id: OPT_IDS[options.length], text: "" },
                  ])
                }
              >
                {t("addOption")}
              </Button>
            ) : null}
          </div>
        ) : null}
        {kind === "true_false" ? (
          <div className="flex gap-4">
            {[true, false].map((v) => (
              <label
                key={String(v)}
                className="flex min-h-11 items-center gap-2 text-sm"
              >
                <input
                  type="radio"
                  name={`tf-${key}`}
                  className="size-5"
                  checked={tf === v}
                  onChange={() => setTf(v)}
                />
                {v ? t("true") : t("false")}
              </label>
            ))}
          </div>
        ) : null}
        {kind === "short" ? (
          <div className="space-y-1">
            <Label htmlFor={`qs-${key}`}>{t("acceptedAnswers")}</Label>
            <Input
              id={`qs-${key}`}
              className="min-h-11"
              value={shortAns}
              onChange={(e) => setShortAns(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t("acceptedHint")}</p>
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
          <div className="space-y-1">
            <Label htmlFor={`qe-${key}`}>{t("explanation")}</Label>
            <Input
              id={`qe-${key}`}
              className="min-h-11"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              maxLength={1000}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`qpt-${key}`}>{t("points")}</Label>
            <Input
              id={`qpt-${key}`}
              type="number"
              min={1}
              className="min-h-11"
              value={points}
              onChange={(e) => setPoints(e.target.value)}
            />
          </div>
        </div>
        <Button type="submit" className="min-h-11" disabled={pending}>
          {t("saveQuestion")}
        </Button>
      </fieldset>
    </form>
  );
}
