"use client";

import { Send, Sparkles, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";

type KbLink = { href: string; label: string };
type KbReply = {
  topics: { id: string; text: string; links: KbLink[] }[];
  jobs: KbLink[];
  courses: KbLink[];
  reason?: string;
  followUps?: string[];
};
type Msg =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; kb?: KbReply; pending?: boolean };

const LINK =
  /\[([^\]]{1,120})\]\(((?:\/|https:\/\/)[^)\s]{1,300})\)|\*\*([^*]{1,120})\*\*/g;

function Anchor({ href, children }: { href: string; children: ReactNode }) {
  const cls = "font-medium text-brand-text underline underline-offset-2";
  return href.startsWith("/") ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {children}
    </a>
  );
}

/** Minimal, safe rendering: paragraphs, **bold** and [links](/path or https://...). Nothing else is interpreted. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i} className="whitespace-pre-line">
          {(() => {
            const out: ReactNode[] = [];
            let last = 0;
            for (const m of para.matchAll(LINK)) {
              out.push(para.slice(last, m.index));
              out.push(
                m[3] ? (
                  <strong key={m.index}>{m[3]}</strong>
                ) : (
                  <Anchor key={m.index} href={m[2]!}>
                    {m[1]}
                  </Anchor>
                ),
              );
              last = m.index + m[0].length;
            }
            out.push(para.slice(last));
            return out.map((n, k) => <Fragment key={k}>{n}</Fragment>);
          })()}
        </p>
      ))}
    </>
  );
}

function LinkList({ items }: { items: KbLink[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-1 space-y-1">
      {items.map((l) => (
        <li key={l.href + l.label}>
          <Anchor href={l.href}>{l.label}</Anchor>
        </li>
      ))}
    </ul>
  );
}

export default function GuidePanel({ onClose }: { onClose: () => void }) {
  const t = useTranslations("guide");
  const locale = useLocale() as "en" | "fr";
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      abort.current?.abort();
    };
  }, [onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  async function send(raw: string) {
    const text = raw.trim().slice(0, 500);
    if (!text || busy) return;
    setInput("");
    setBusy(true);
    const history = [...messages, { role: "user", text } as Msg];
    setMessages([...history, { role: "assistant", text: "", pending: true }]);
    const body = {
      locale,
      messages: history
        .filter((m) => m.text || m.role === "user")
        .map((m) => ({
          role: m.role,
          content:
            m.role === "assistant" && m.kb
              ? m.kb.topics.map((x) => x.text).join("\n") || "…"
              : m.text,
        }))
        .filter((m) => m.content),
    };
    const setLast = (patch: Partial<Extract<Msg, { role: "assistant" }>>) =>
      setMessages((all) => {
        const copy = [...all];
        const last = copy.at(-1);
        if (last?.role === "assistant")
          copy[copy.length - 1] = { ...last, ...patch };
        return copy;
      });
    try {
      abort.current = new AbortController();
      const res = await fetch("/api/ai/guide", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: abort.current.signal,
      });
      if (!res.ok) throw new Error("bad");
      if (res.headers.get("content-type")?.includes("application/json")) {
        const kb = (await res.json()) as KbReply;
        setLast({ kb, pending: false });
      } else if (res.body) {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let acc = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += dec.decode(value, { stream: true });
          setLast({ text: acc });
        }
        setLast({ text: acc || t("error"), pending: false });
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setLast({ text: t("error"), pending: false });
    } finally {
      setBusy(false);
    }
  }

  const prompts = ["p1", "p2", "p3", "p4", "p5"] as const;
  return (
    <div
      role="dialog"
      aria-label={t("title")}
      className="fixed inset-x-2 top-16 bottom-2 z-50 flex flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl md:inset-x-auto md:end-4 md:top-auto md:bottom-20 md:h-[36rem] md:w-[26rem]"
    >
      <header className="flex items-center gap-2 border-b bg-primary px-4 py-3 text-primary-foreground">
        <Sparkles className="size-5" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="leading-tight font-semibold">{t("title")}</p>
          <p className="truncate text-xs opacity-80">{t("tagline")}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="flex size-11 items-center justify-center rounded-full hover:bg-white/10"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      <div
        className="flex-1 space-y-3 overflow-y-auto p-4 text-sm"
        role="log"
        aria-live="polite"
        aria-label={t("log")}
      >
        <div className="max-w-[90%] space-y-2 rounded-2xl rounded-ss-sm bg-muted p-3">
          <Rich text={t("welcome")} />
        </div>
        {messages.length === 0 ? (
          <div className="flex flex-wrap gap-2">
            {prompts.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => send(t(`prompts.${k}`))}
                className="min-h-11 rounded-full border px-3 py-1.5 text-start text-sm hover:bg-muted"
              >
                {t(`prompts.${k}`)}
              </button>
            ))}
          </div>
        ) : null}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div
              key={i}
              className="ms-auto max-w-[85%] rounded-2xl rounded-ee-sm bg-primary p-3 text-primary-foreground"
            >
              {m.text}
            </div>
          ) : (
            <div
              key={i}
              className="max-w-[90%] space-y-2 rounded-2xl rounded-ss-sm bg-muted p-3"
            >
              {m.pending && !m.text ? (
                <p className="text-muted-foreground">{t("thinking")}</p>
              ) : null}
              {m.text ? <Rich text={m.text} /> : null}
              {m.kb ? (
                <>
                  {m.kb.topics.map((x) => (
                    <div key={x.id} className="space-y-1">
                      <Rich text={x.text} />
                      <LinkList items={x.links} />
                    </div>
                  ))}
                  {m.kb.jobs.length ? (
                    <div>
                      <p className="font-semibold">{t("jobsFound")}</p>
                      <LinkList items={m.kb.jobs} />
                    </div>
                  ) : null}
                  {m.kb.courses.length ? (
                    <div>
                      <p className="font-semibold">{t("coursesFound")}</p>
                      <LinkList items={m.kb.courses} />
                    </div>
                  ) : null}
                  {m.kb.topics.length +
                    m.kb.jobs.length +
                    m.kb.courses.length ===
                  0 ? (
                    <Rich text={t("noMatch")} />
                  ) : null}
                  {m.kb.followUps?.length ? (
                    <div>
                      <p className="font-semibold">{t("followUp")}</p>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {m.kb.followUps.map((f) => (
                          <button
                            key={f}
                            type="button"
                            disabled={busy}
                            onClick={() => send(f)}
                            className="min-h-11 rounded-full border bg-background px-3 py-1.5 text-start text-sm hover:bg-card"
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {m.kb.reason === "limit" ? (
                    <p className="text-xs text-muted-foreground">
                      {t("limit")}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>
      <form
        className="flex items-center gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <label htmlFor="guide-input" className="sr-only">
          {t("inputLabel")}
        </label>
        <input
          id="guide-input"
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={500}
          autoComplete="off"
          placeholder={t("placeholder")}
          className="min-h-11 min-w-0 flex-1 rounded-full border bg-background px-4 text-sm"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label={t("send")}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
        >
          <Send className="size-5 rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </form>
      <p className="px-4 pb-2 text-center text-[11px] text-muted-foreground">
        {t("disclaimer")}
      </p>
    </div>
  );
}
