"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import {
  createGroup,
  deleteGroup,
  setGroupMembership,
  updateGroup,
} from "@/server/actions/network";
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

/** Edit and delete, for the owner (who cannot leave, because a group needs one). */
export function GroupOwnerTools({
  group,
}: {
  group: { id: string; name: string; description: string };
}) {
  const t = useTranslations("network.groups");
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { pending, run } = useAction();
  if (editing)
    return <GroupForm group={group} onClose={() => setEditing(false)} />;
  return (
    <div className="flex flex-wrap gap-2">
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
        <Trash2 aria-hidden="true" />
        {t("delete")}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("deleteTitle", { name: group.name })}
        description={t("deleteBody")}
        confirmLabel={t("delete")}
        pending={pending}
        onConfirm={() =>
          run(
            () => deleteGroup(group.id),
            () => router.replace("/network/groups"),
            t("deleted"),
          )
        }
      />
    </div>
  );
}

/** Creates a group, or edits the given one. */
export function GroupForm({
  group,
  onClose,
}: {
  group?: { id: string; name: string; description: string };
  onClose?: () => void;
}) {
  const t = useTranslations("network.groups");
  const router = useRouter();
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (group)
          return run(
            () => updateGroup({ groupId: group.id, name, description }),
            onClose,
            t("saved"),
          );
        run(
          () => createGroup({ name, description }),
          (slug) => router.push(`/network/groups/${slug}`),
        );
      }}
    >
      <h2 className="text-base font-semibold">
        {t(group ? "editTitle" : "createTitle")}
      </h2>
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
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="min-h-11"
          disabled={pending || name.trim().length < 3}
        >
          {t(group ? "save" : "create")}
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
