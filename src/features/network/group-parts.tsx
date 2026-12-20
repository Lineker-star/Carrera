"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { createGroup, setGroupMembership } from "@/server/actions/network";
import { useAction } from "./use-action";

export function JoinButton({
  groupId,
  joined,
}: {
  groupId: string;
  joined: boolean;
}) {
  const t = useTranslations("network.groups");
  const { pending, run } = useAction();
  return (
    <Button
      type="button"
      size="sm"
      variant={joined ? "outline" : "default"}
      className="min-h-11"
      aria-pressed={joined}
      disabled={pending}
      onClick={() => run(() => setGroupMembership({ groupId, join: !joined }))}
    >
      {joined ? t("leave") : t("join")}
    </Button>
  );
}

export function CreateGroupForm() {
  const t = useTranslations("network.groups");
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () => createGroup({ name, description }),
          (slug) => router.push(`/network/groups/${slug}`),
        );
      }}
    >
      <h2 className="text-base font-semibold">{t("createTitle")}</h2>
      <div className="space-y-1">
        <label htmlFor="group-name" className="text-sm font-medium">
          {t("name")}
        </label>
        <Input
          id="group-name"
          value={name}
          maxLength={80}
          required
          minLength={3}
          onChange={(ev) => setName(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="group-description" className="text-sm font-medium">
          {t("description")}
        </label>
        <Textarea
          id="group-description"
          value={description}
          maxLength={1000}
          onChange={(ev) => setDescription(ev.target.value)}
        />
      </div>
      <Button
        type="submit"
        className="min-h-11"
        disabled={pending || name.trim().length < 3}
      >
        {t("create")}
      </Button>
    </form>
  );
}
