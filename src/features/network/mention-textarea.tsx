"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { mentionAtCaret } from "@/lib/mentions";
import { cn } from "@/lib/utils";
import { suggestPeople, type MentionPerson } from "@/server/actions/network";

/** A text field that suggests people while "@name" is being typed. */
export function MentionTextarea({
  value,
  onValueChange,
  ...props
}: Omit<React.ComponentProps<"textarea">, "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
}) {
  const t = useTranslations("network.mentions");
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);
  const [people, setPeople] = useState<MentionPerson[]>([]);
  const [active, setActive] = useState(0);
  const open = people.length > 0;
  useEffect(() => () => clearTimeout(timer.current), []);

  const close = () => {
    clearTimeout(timer.current);
    latest.current += 1;
    setPeople([]);
  };
  const look = (text: string, caret: number) => {
    const token = mentionAtCaret(text, caret);
    close();
    if (!token) return;
    const ticket = latest.current;
    timer.current = setTimeout(async () => {
      const res = await suggestPeople(token.query).catch(() => null);
      if (!res?.ok || ticket !== latest.current) return;
      setPeople(res.data);
      setActive(0);
    }, 250);
  };
  const choose = (p: MentionPerson) => {
    const el = field.current;
    if (!el) return;
    const caret = el.selectionStart;
    const token = mentionAtCaret(value, caret);
    close();
    if (!token) return;
    const head = `${value.slice(0, token.start)}@${p.handle} `;
    onValueChange(head + value.slice(caret).replace(/^ /, ""));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(head.length, head.length);
    });
  };

  return (
    <div>
      <Textarea
        {...props}
        ref={field}
        value={value}
        aria-autocomplete="list"
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onChange={(ev) => {
          onValueChange(ev.target.value);
          look(ev.target.value, ev.target.selectionStart);
        }}
        onBlur={close}
        onKeyDown={(ev) => {
          if (!open || ev.nativeEvent.isComposing) return;
          const last = people.length - 1;
          if (ev.key === "ArrowDown") setActive((a) => (a >= last ? 0 : a + 1));
          else if (ev.key === "ArrowUp")
            setActive((a) => (a <= 0 ? last : a - 1));
          else if (ev.key === "Enter" || ev.key === "Tab")
            choose(people[active]!);
          else if (ev.key === "Escape") close();
          else return;
          ev.preventDefault();
        }}
      />
      <p role="status" className="sr-only">
        {open ? t("found", { count: people.length }) : ""}
      </p>
      {open ? (
        <ul
          id={id}
          role="listbox"
          aria-label={t("label")}
          className="mt-1 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-soft"
        >
          {people.map((p, i) => (
            <li
              key={p.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              // keep the field focused, so the caret position survives the tap
              onPointerDown={(ev) => ev.preventDefault()}
              onClick={() => choose(p)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm hover:bg-muted",
                i === active && "bg-muted",
              )}
            >
              <span className="truncate font-medium">{p.name}</span>
              <span className="truncate text-muted-foreground">
                @{p.handle}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
