"use client";

import { CheckCircle2, KeyRound, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import {
  removeAiKey,
  saveAiKey,
  saveAiSettings,
  testAiProvider,
} from "@/server/actions/ai-settings";
import type { AiSettingsView } from "@/server/queries/ai-settings";

type Props = { view: AiSettingsView };

function KeyRow({ p }: { p: AiSettingsView["providers"][number] }) {
  const t = useTranslations("admin.aiSettings");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [key, setKey] = useState("");
  const status = p.saved
    ? t("keySaved", { last4: p.last4 ?? "" })
    : p.fromEnv
      ? t("keyEnv")
      : t("keyNone");
  return (
    <li className="space-y-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <KeyRound className="size-4" aria-hidden="true" />
          {t(`providers.${p.id}`)}
        </p>
        <span
          className={
            p.saved || p.fromEnv
              ? "rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success"
              : "rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
          }
        >
          {status}
        </span>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1 space-y-1">
          <Label htmlFor={`key-${p.id}`}>{t("keyLabel")}</Label>
          <Input
            id={`key-${p.id}`}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={t("keyPlaceholder")}
          />
        </div>
        <Button
          type="button"
          className="min-h-11"
          disabled={pending || key.trim().length < 12}
          onClick={() =>
            start(async () => {
              const r = await saveAiKey({ provider: p.id, key });
              if (!r.ok) return void toast.error(t("saveFailed"));
              setKey("");
              toast.success(t("keyStored"));
              router.refresh();
            })
          }
        >
          {t("saveKey")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending || !(p.saved || p.fromEnv)}
          onClick={() =>
            start(async () => {
              const r = await testAiProvider({ provider: p.id });
              if (!r.ok) return void toast.error(t("testFailed"));
              toast.success(
                t("testOk", { model: r.data.model, ms: r.data.ms }),
              );
            })
          }
        >
          <CheckCircle2 className="me-1 size-4" aria-hidden="true" />
          {t("test")}
        </Button>
        {p.saved ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            aria-label={t("removeKey")}
            onClick={() =>
              start(async () => {
                if (!window.confirm(t("removeConfirm"))) return;
                const r = await removeAiKey({ provider: p.id });
                if (!r.ok) return void toast.error(t("saveFailed"));
                toast.success(t("keyRemoved"));
                router.refresh();
              })
            }
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function AiSettingsForm({ view }: Props) {
  const t = useTranslations("admin.aiSettings");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [provider, setProvider] = useState<string>(view.provider ?? "");
  const [modelChat, setModelChat] = useState(view.modelChat);
  const [modelFast, setModelFast] = useState(view.modelFast);
  const [bot, setBot] = useState(view.publicBotEnabled);
  const [limit, setLimit] = useState(String(view.publicDailyLimit));
  const [budget, setBudget] = useState(String(view.budgetUsd));
  const chosen = view.providers.find((p) => p.id === provider);
  return (
    <div className="space-y-6">
      <section aria-labelledby="keys-h" className="space-y-3">
        <h2 id="keys-h" className="text-lg font-semibold">
          {t("keysTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("keysHelp")}</p>
        <ul className="space-y-3">
          {view.providers.map((p) => (
            <KeyRow key={p.id} p={p} />
          ))}
        </ul>
      </section>
      <section aria-labelledby="model-h" className="space-y-3">
        <h2 id="model-h" className="text-lg font-semibold">
          {t("modelTitle")}
        </h2>
        <form
          className="grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await saveAiSettings({
                provider: provider || null,
                modelChat: modelChat || null,
                modelFast: modelFast || null,
                publicBotEnabled: bot,
                publicDailyLimit: limit,
                budgetUsd: budget ? budget : null,
              });
              if (!r.ok) return void toast.error(t("saveFailed"));
              toast.success(t("saved"));
              router.refresh();
            });
          }}
        >
          <div className="space-y-1 md:col-span-2">
            <Label htmlFor="ai-provider">{t("active")}</Label>
            <select
              id="ai-provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="min-h-11 w-full rounded-lg border bg-background px-3 text-sm"
            >
              <option value="">{t("useEnv")}</option>
              {view.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {t(`providers.${p.id}`)}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">{t("activeHelp")}</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ai-chat">{t("modelChat")}</Label>
            <Input
              id="ai-chat"
              value={modelChat}
              onChange={(e) => setModelChat(e.target.value)}
              placeholder={chosen?.defaults.chat ?? ""}
              maxLength={120}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ai-fast">{t("modelFast")}</Label>
            <Input
              id="ai-fast"
              value={modelFast}
              onChange={(e) => setModelFast(e.target.value)}
              placeholder={chosen?.defaults.fast ?? ""}
              maxLength={120}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ai-budget">{t("budget")}</Label>
            <Input
              id="ai-budget"
              type="number"
              min={1}
              step="1"
              inputMode="decimal"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ai-limit">{t("publicLimit")}</Label>
            <Input
              id="ai-limit"
              type="number"
              min={1}
              max={500}
              inputMode="numeric"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm md:col-span-2">
            <input
              type="checkbox"
              checked={bot}
              onChange={(e) => setBot(e.target.checked)}
              className="size-5"
            />
            {t("publicBot")}
          </label>
          <div className="md:col-span-2">
            <Button type="submit" className="min-h-11" disabled={pending}>
              {t("save")}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
