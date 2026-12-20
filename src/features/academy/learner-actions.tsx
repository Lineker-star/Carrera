"use client";

import { Loader2, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { enrollInCourse, saveCourseReview } from "@/server/actions/academy";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function EnrollButton({
  courseId,
  slug,
  signedIn,
}: {
  courseId: string;
  slug: string;
  signedIn: boolean;
}) {
  const t = useTranslations("academy.course");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      size="lg"
      className="min-h-12"
      disabled={pending}
      onClick={() => {
        if (!signedIn)
          return router.push(
            `/sign-in?next=${encodeURIComponent(`/courses/${slug}`)}`,
          );
        start(async () => {
          const res = await enrollInCourse({ id: courseId });
          if (!res.ok) return void toast.error(err(res.error.code));
          router.push(`/learn/${slug}`);
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {signedIn ? t("enroll") : t("signInToEnroll")}
    </Button>
  );
}

export function ReviewForm({
  courseId,
  initial,
}: {
  courseId: string;
  initial?: { rating: number; comment: string | null };
}) {
  const t = useTranslations("academy.reviews");
  const err = useErrMsg();
  const router = useRouter();
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!rating) return void toast.error(t("pickRating"));
        start(async () => {
          const res = await saveCourseReview({ courseId, rating, comment });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          router.refresh();
        });
      }}
    >
      <fieldset>
        <legend className="text-sm font-medium">{t("yourRating")}</legend>
        <div className="mt-1 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rating === n}
              aria-label={t("stars", { count: n })}
              onClick={() => setRating(n)}
              className="grid size-11 place-items-center rounded-md hover:bg-accent"
            >
              <Star
                className={`size-6 ${n <= rating ? "fill-current text-highlight" : "text-muted-foreground"}`}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1">
        <Label htmlFor="rv-comment">{t("comment")}</Label>
        <Textarea
          id="rv-comment"
          rows={3}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={pending} className="min-h-11">
        {t("submit")}
      </Button>
    </form>
  );
}
