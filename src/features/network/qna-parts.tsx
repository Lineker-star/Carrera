"use client";

import { Check, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import {
  acceptAnswer,
  answerQuestion,
  askQuestion,
  deleteQnaContent,
} from "@/server/actions/network";
import { ReportButton } from "./report-button";
import { useAction } from "./use-action";

export function AskForm() {
  const t = useTranslations("network.qna");
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => askQuestion({ title, body }),
          (id) => router.push(`/network/questions/${id}`),
        );
      }}
    >
      <h2 className="text-base font-semibold">{t("askTitle")}</h2>
      <div className="space-y-1">
        <label htmlFor="q-title" className="text-sm font-medium">
          {t("questionTitle")}
        </label>
        <Input
          id="q-title"
          required
          minLength={8}
          maxLength={160}
          value={title}
          onChange={(ev) => setTitle(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="q-body" className="text-sm font-medium">
          {t("details")}
        </label>
        <Textarea
          id="q-body"
          maxLength={4000}
          value={body}
          onChange={(ev) => setBody(ev.target.value)}
        />
      </div>
      <Button
        type="submit"
        className="min-h-11"
        disabled={pending || title.trim().length < 8}
      >
        {t("ask")}
      </Button>
    </form>
  );
}

export function AnswerForm({ questionId }: { questionId: string }) {
  const t = useTranslations("network.qna");
  const [body, setBody] = useState("");
  const { pending, run } = useAction();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => answerQuestion({ questionId, body }),
          () => setBody(""),
        );
      }}
    >
      <label htmlFor="answer-body" className="text-sm font-semibold">
        {t("yourAnswer")}
      </label>
      <Textarea
        id="answer-body"
        required
        maxLength={4000}
        value={body}
        onChange={(ev) => setBody(ev.target.value)}
      />
      <Button
        type="submit"
        className="min-h-11 self-end"
        disabled={pending || body.trim().length === 0}
      >
        {t("answer")}
      </Button>
    </form>
  );
}

export function AnswerActions({
  questionId,
  answerId,
  canAccept,
  accepted,
  mine,
}: {
  questionId: string;
  answerId: string;
  canAccept: boolean;
  accepted: boolean;
  mine: boolean;
}) {
  const t = useTranslations("network.qna");
  const { pending, run } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-1">
      {canAccept && !accepted ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => run(() => acceptAnswer({ answerId, questionId }))}
        >
          <Check aria-hidden="true" />
          {t("accept")}
        </Button>
      ) : null}
      {mine ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() =>
              deleteQnaContent({ kind: "answer", id: answerId, questionId }),
            )
          }
        >
          <Trash2 aria-hidden="true" />
          {t("delete")}
        </Button>
      ) : (
        <ReportButton type="answer" id={answerId} />
      )}
    </div>
  );
}

export function QuestionActions({
  questionId,
  mine,
}: {
  questionId: string;
  mine: boolean;
}) {
  const t = useTranslations("network.qna");
  const router = useRouter();
  const { pending, run } = useAction();
  return mine ? (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="min-h-11"
      disabled={pending}
      onClick={() =>
        run(
          () =>
            deleteQnaContent({ kind: "question", id: questionId, questionId }),
          () => router.push("/network/questions"),
        )
      }
    >
      <Trash2 aria-hidden="true" />
      {t("delete")}
    </Button>
  ) : (
    <ReportButton type="question" id={questionId} />
  );
}
