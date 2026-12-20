"use client";

import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { DefaultChatTransport } from "ai/ui";
import { Loader2, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { stripUnverifiedLinks } from "@/server/ai/links";

type JobOut = {
  id: string;
  title: string;
  employer: string;
  city: string | null;
  type: string;
  matchScore: number | null;
  url: string;
};
type CourseOut = {
  slug: string;
  title: string;
  hours: number | null;
  free: boolean;
  url: string;
};

type ToolPart = { type: string; state?: string; output?: unknown };

function toolOutputs(messages: UIMessage[]) {
  const jobIds = new Set<string>();
  const courseSlugs = new Set<string>();
  for (const m of messages) {
    for (const p of m.parts as ToolPart[]) {
      if (
        !p.type.startsWith("tool-") ||
        p.state !== "output-available" ||
        !p.output
      )
        continue;
      const o = p.output as Record<string, unknown>;
      if (Array.isArray(o.jobs))
        for (const j of o.jobs as JobOut[]) jobIds.add(j.id);
      if (typeof o.id === "string" && o.found === true) jobIds.add(o.id);
      if (Array.isArray(o.courses))
        for (const c of o.courses as CourseOut[]) courseSlugs.add(c.slug);
    }
  }
  return { jobIds, courseSlugs };
}

const LINK = /\[([^\]]+)\]\((\/(?:j|courses)\/[A-Za-z0-9-]+)\)/g;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > last) out.push(...bold(text.slice(last, m.index), i++));
    out.push(
      <Link key={`l${i++}`} href={m[2]} className="font-medium underline">
        {m[1]}
      </Link>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(...bold(text.slice(last), i++));
  return out;
}

function bold(text: string, k: number): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((s, i) =>
      s.startsWith("**") && s.endsWith("**") ? (
        <strong key={`${k}b${i}`}>{s.slice(2, -2)}</strong>
      ) : (
        <Fragment key={`${k}t${i}`}>{s}</Fragment>
      ),
    );
}

function AssistantText({
  text,
  allowed,
}: {
  text: string;
  allowed: { jobIds: Set<string>; courseSlugs: Set<string> };
}) {
  const safe = stripUnverifiedLinks(text, allowed);
  return (
    <div className="space-y-2">
      {safe.split(/\n{2,}/).map((para, i) => (
        <p key={i} className="whitespace-pre-line">
          {inline(para)}
        </p>
      ))}
    </div>
  );
}

function errorCode(error: Error | undefined): string | null {
  if (!error) return null;
  try {
    return (
      (JSON.parse(error.message) as { error?: { code?: string } }).error
        ?.code ?? "ai_failed"
    );
  } catch {
    return "ai_failed";
  }
}

export function ChatPanel({
  conversationId,
  initialMessages,
  used,
  limit,
}: {
  conversationId: string | null;
  initialMessages: UIMessage[];
  used: number;
  limit: number;
}) {
  const t = useTranslations("assistant.chat");
  const e = useTranslations("errors");
  const tj = useTranslations("jobs");
  const locale = useLocale() === "en" ? "en" : "fr";
  const [id] = useState(() => conversationId ?? crypto.randomUUID());
  const [input, setInput] = useState("");
  const [sent, setSent] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, status, error, stop } = useChat({
    id,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/ai/chat",
      body: () => ({ conversationId: id, locale }),
    }),
  });
  const busy = status === "submitted" || status === "streaming";
  const allowed = useMemo(() => toolOutputs(messages), [messages]);
  const code = errorCode(error);
  const remaining = Math.max(limit - used - sent, 0);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, status]);

  const send = (text: string) => {
    const v = text.trim();
    if (!v || busy) return;
    setSent((n) => n + 1);
    void sendMessage({ text: v });
    setInput("");
  };

  const suggestions = [t("s1"), t("s2"), t("s3"), t("s4")];

  return (
    <section
      aria-label={t("title")}
      className="flex min-h-[60vh] flex-col gap-4"
    >
      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        className="flex-1 space-y-4"
      >
        {messages.length === 0 ? (
          <div className="space-y-3 rounded-xl border border-dashed p-4">
            <p className="font-medium">{t("welcome")}</p>
            <p className="text-sm text-muted-foreground">{t("scope")}</p>
            <ul className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <li key={s}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 text-start whitespace-normal"
                    onClick={() => send(s)}
                  >
                    {s}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {messages.map((m) => (
          <div
            key={m.id}
            className={
              m.role === "user" ? "flex justify-end" : "flex justify-start"
            }
          >
            <div
              className={
                m.role === "user"
                  ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-sm text-primary-foreground"
                  : "max-w-[92%] space-y-2 rounded-2xl rounded-bl-sm border bg-card px-4 py-2 text-sm"
              }
            >
              <span className="sr-only">
                {m.role === "user" ? t("you") : t("assistant")}:{" "}
              </span>
              {m.parts.map((p, i) => {
                if (p.type === "text") {
                  return m.role === "user" ? (
                    <p key={i} className="whitespace-pre-line">
                      {p.text}
                    </p>
                  ) : (
                    <AssistantText key={i} text={p.text} allowed={allowed} />
                  );
                }
                const tp = p as ToolPart;
                if (!tp.type.startsWith("tool-")) return null;
                if (tp.state !== "output-available")
                  return (
                    <p key={i} className="text-xs text-muted-foreground">
                      {t("working")}
                    </p>
                  );
                const o = tp.output as Record<string, unknown>;
                if (tp.type === "tool-searchJobs" && Array.isArray(o.jobs)) {
                  return (
                    <ul key={i} className="space-y-2">
                      {(o.jobs as JobOut[]).map((j) => (
                        <li key={j.id} className="rounded-lg border p-3">
                          <Link
                            href={`/j/${j.id}`}
                            className="font-semibold hover:underline"
                          >
                            {j.title}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {[
                              j.employer,
                              j.city,
                              tj(`types.${j.type}` as never),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                            {typeof j.matchScore === "number"
                              ? ` · ${j.matchScore}%`
                              : ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  );
                }
                if (
                  (tp.type === "tool-searchCourses" ||
                    tp.type === "tool-buildLearningPath") &&
                  Array.isArray(o.courses)
                ) {
                  return (
                    <ul key={i} className="space-y-2">
                      {(o.courses as CourseOut[]).map((c) => (
                        <li key={c.slug} className="rounded-lg border p-3">
                          <Link
                            href={`/courses/${c.slug}`}
                            className="font-semibold hover:underline"
                          >
                            {c.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  );
                }
                return null;
              })}
            </div>
          </div>
        ))}
        {busy ? (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {t("thinking")}
          </p>
        ) : null}
        {code ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 p-3 text-sm"
          >
            {e.has(code as never) ? e(code as never) : e("unknown")}
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

      <form
        className="sticky bottom-20 space-y-2 rounded-xl border bg-background p-3 md:bottom-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          send(input);
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          {t("inputLabel")}
        </label>
        <Textarea
          id="chat-input"
          value={input}
          maxLength={2000}
          rows={2}
          placeholder={t("placeholder")}
          onChange={(ev) => setInput(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === "Enter" && !ev.shiftKey) {
              ev.preventDefault();
              send(input);
            }
          }}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {t("quota", { used: Math.min(used + sent, limit), limit })}
          </p>
          <div className="flex gap-2">
            {busy ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => stop()}
              >
                {t("stop")}
              </Button>
            ) : null}
            <Button
              type="submit"
              className="min-h-11"
              disabled={busy || !input.trim() || remaining === 0}
            >
              <Send aria-hidden="true" />
              {t("send")}
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t("disclaimer")}</p>
      </form>
    </section>
  );
}
