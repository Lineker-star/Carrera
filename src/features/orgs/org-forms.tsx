"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { uploadFile } from "@/lib/upload-client";
import {
  acceptInvite,
  changeMemberRole,
  createOrganization,
  inviteMember,
  removeMember,
  revokeInvite,
  submitVerification,
  updateOrganization,
} from "@/server/actions/orgs";
import {
  createOrgSchema,
  orgSettingsSchema,
  type OrgSettingsInput,
} from "./schemas";
import { z } from "zod";

const selectCls =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

function useErr() {
  const e = useTranslations("errors");
  return (code: string) => e(code as Parameters<typeof e>[0]);
}

export function CreateOrgForm() {
  const t = useTranslations("org.create");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof createOrgSchema>>({
    resolver: zodResolver(createOrgSchema),
    defaultValues: { name: "", type: "company", city: "" },
  });
  const onSubmit = form.handleSubmit((v) => {
    setError(null);
    start(async () => {
      const res = await createOrganization(v);
      if (!res.ok) return setError(res.error.code);
      router.push(`/org/${res.data.slug}`);
    });
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="org-name">{t("name")}</Label>
        <Input
          id="org-name"
          autoComplete="organization"
          aria-invalid={Boolean(form.formState.errors.name)}
          {...form.register("name")}
        />
        {form.formState.errors.name ? (
          <p role="alert" className="text-sm text-destructive">
            {err("invalid_input")}
          </p>
        ) : null}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("type")}</legend>
        {(["company", "institution"] as const).map((type) => (
          <label
            key={type}
            className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-brand has-[:checked]:bg-brand/10"
          >
            <input
              type="radio"
              value={type}
              className="mt-1"
              {...form.register("type")}
            />
            <span>
              <span className="block text-sm font-medium">
                {t(`types.${type}.label`)}
              </span>
              <span className="block text-xs text-muted-foreground">
                {t(`types.${type}.hint`)}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="org-city">{t("city")}</Label>
        <Input
          id="org-city"
          autoComplete="address-level2"
          {...form.register("city")}
        />
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {err(error)}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("submit")}
      </Button>
    </form>
  );
}

export function OrgSettingsForm({
  orgId,
  defaults,
  canEdit,
}: {
  orgId: string;
  defaults: OrgSettingsInput;
  canEdit: boolean;
}) {
  const t = useTranslations("org.settings");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<
    OrgSettingsInput,
    unknown,
    z.output<typeof orgSettingsSchema>
  >({ resolver: zodResolver(orgSettingsSchema), defaultValues: defaults });
  const { errors } = form.formState;
  // Validated by the resolver, but the server re-parses the raw (pre-transform) values.
  const onSubmit = form.handleSubmit(() => {
    start(async () => {
      const res = await updateOrganization(orgId, form.getValues());
      if (!res.ok) return void toast.error(err(res.error.code));
      toast.success(t("saved"));
      router.refresh();
    });
  });
  const text = (
    name:
      | "name"
      | "website"
      | "email"
      | "phone"
      | "city"
      | "address"
      | "industry"
      | "registration_number",
    type = "text",
  ) => (
    <div className="space-y-2">
      <Label htmlFor={`o-${name}`}>{t(`fields.${name}`)}</Label>
      <Input
        id={`o-${name}`}
        type={type}
        disabled={!canEdit}
        aria-invalid={Boolean(errors[name])}
        {...form.register(name)}
      />
      {errors[name] ? (
        <p role="alert" className="text-sm text-destructive">
          {err(
            errors[name]?.message === "invalid_website" ||
              errors[name]?.message === "invalid_email"
              ? errors[name]!.message!
              : "invalid_input",
          )}
        </p>
      ) : null}
    </div>
  );
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {text("name")}
      <div className="space-y-2">
        <Label htmlFor="o-description">{t("fields.description")}</Label>
        <Textarea
          id="o-description"
          rows={4}
          disabled={!canEdit}
          {...form.register("description")}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("website", "url")}
        {text("email", "email")}
        {text("phone", "tel")}
        {text("city")}
      </div>
      {text("address")}
      <div className="grid gap-4 sm:grid-cols-2">
        {text("industry")}
        <div className="space-y-2">
          <Label htmlFor="o-size">{t("fields.size_range")}</Label>
          <select
            id="o-size"
            className={selectCls}
            disabled={!canEdit}
            {...form.register("size_range")}
          >
            <option value="">—</option>
            {["1-10", "11-50", "51-200", "201-500", "501+"].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
      {text("registration_number")}
      {canEdit ? (
        <Button type="submit" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("save")}
        </Button>
      ) : null}
    </form>
  );
}

export function VerificationUpload({
  orgId,
  hasRegistration,
}: {
  orgId: string;
  hasRegistration: boolean;
}) {
  const t = useTranslations("org.verification");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        const files = new FormData(ev.currentTarget)
          .getAll("files")
          .filter((f): f is File => f instanceof File && f.size > 0);
        setError(null);
        if (files.length < 1 || files.length > 5) return setError("file_count");
        start(async () => {
          const paths: string[] = [];
          for (const file of files) {
            const up = await uploadFile("verification", file, {
              folder: orgId,
            });
            if (!up.ok) return setError(up.error.code);
            paths.push(up.data.path);
          }
          const res = await submitVerification({ orgId, paths });
          if (!res.ok) return setError(res.error.code);
          toast.success(t("submitted"));
          router.refresh();
        });
      }}
    >
      {!hasRegistration ? (
        <p role="alert" className="rounded-md bg-warning/15 p-3 text-sm">
          {t("needRegistration")}
        </p>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="v-files">{t("files")}</Label>
        <Input
          id="v-files"
          name="files"
          type="file"
          multiple
          required
          accept="application/pdf,image/jpeg,image/png"
          disabled={!hasRegistration}
        />
        <p className="text-xs text-muted-foreground">{t("filesHint")}</p>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {err(error)}
        </p>
      ) : null}
      <Button type="submit" disabled={pending || !hasRegistration}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("submit")}
      </Button>
    </form>
  );
}

const inviteRoles = ["recruiter", "instructor", "member", "admin"] as const;

export function InviteForm({
  orgId,
  isOwner,
}: {
  orgId: string;
  isOwner: boolean;
}) {
  const t = useTranslations("org.members");
  const err = useErr();
  const router = useRouter();
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [contact, setContact] = useState("");
  const [role, setRole] = useState<(typeof inviteRoles)[number]>("member");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        setError(null);
        setLink(null);
        start(async () => {
          const res = await inviteMember({ orgId, role, [mode]: contact });
          if (!res.ok) return setError(res.error.code);
          setLink(
            `${window.location.origin}/${document.documentElement.lang}/invite/${res.data.token}`,
          );
          setContact("");
          router.refresh();
        });
      }}
    >
      <div className="flex gap-2" role="radiogroup" aria-label={t("inviteBy")}>
        {(["email", "phone"] as const).map((m) => (
          <Button
            key={m}
            type="button"
            size="sm"
            variant={mode === m ? "default" : "outline"}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
          >
            {t(`by.${m}`)}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="invite-contact">{t(`by.${mode}`)}</Label>
          <Input
            id="invite-contact"
            type={mode === "email" ? "email" : "tel"}
            required
            value={contact}
            onChange={(ev) => setContact(ev.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="invite-role">{t("role")}</Label>
          <select
            id="invite-role"
            className={selectCls}
            value={role}
            onChange={(ev) => setRole(ev.target.value as typeof role)}
          >
            {inviteRoles
              .filter((r) => r !== "admin" || isOwner)
              .map((r) => (
                <option key={r} value={r}>
                  {t(`roles.${r}`)}
                </option>
              ))}
          </select>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("invite")}
        </Button>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {err(error)}
        </p>
      ) : null}
      {link ? <CopyLink link={link} label={t("inviteCreated")} /> : null}
    </form>
  );
}

export function CopyLink({ link, label }: { link: string; label: string }) {
  const t = useTranslations("org.members");
  const [copied, setCopied] = useState(false);
  return (
    <div
      role="status"
      className="space-y-2 rounded-md border bg-muted p-3 text-sm"
    >
      <p className="font-medium">{label}</p>
      <div className="flex gap-2">
        <Input
          readOnly
          value={link}
          aria-label={t("linkLabel")}
          onFocus={(ev) => ev.currentTarget.select()}
        />
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? t("copied") : t("copy")}
        </Button>
      </div>
    </div>
  );
}

export function InviteRow({
  inviteId,
  token,
}: {
  inviteId: string;
  token: string;
}) {
  const t = useTranslations("org.members");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const locale = useLocale();
  return (
    <div className="flex gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={async () => {
          await navigator.clipboard.writeText(
            `${window.location.origin}/${locale}/invite/${token}`,
          );
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? t("copied") : t("copy")}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await revokeInvite(inviteId);
            if (!res.ok) return void toast.error(err(res.error.code));
            router.refresh();
          })
        }
      >
        {t("revoke")}
      </Button>
    </div>
  );
}

export function MemberActions({
  orgId,
  userId,
  role,
  isSelf,
  canManage,
  isOwnerViewer,
}: {
  orgId: string;
  userId: string;
  role: string;
  isSelf: boolean;
  canManage: boolean;
  isOwnerViewer: boolean;
}) {
  const t = useTranslations("org.members");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const canChangeRole =
    canManage && !isSelf && (role !== "owner" || isOwnerViewer);
  const canRemove =
    (canManage && !isSelf && (role !== "owner" || isOwnerViewer)) || isSelf;
  const roles = ["owner", "admin", "recruiter", "instructor", "member"].filter(
    (r) => r !== "owner" || isOwnerViewer,
  );
  return (
    <div className="flex items-center gap-2">
      {canChangeRole ? (
        <select
          aria-label={t("changeRole")}
          className={selectCls + " w-36"}
          value={role}
          disabled={pending}
          onChange={(ev) =>
            start(async () => {
              const res = await changeMemberRole({
                orgId,
                userId,
                role: ev.target.value,
              });
              if (!res.ok) toast.error(err(res.error.code));
              router.refresh();
            })
          }
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {t(`roles.${r}`)}
            </option>
          ))}
        </select>
      ) : (
        <span className="text-sm text-muted-foreground">
          {t(`roles.${role}`)}
        </span>
      )}
      {canRemove ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await removeMember({ orgId, userId });
              if (!res.ok) return void toast.error(err(res.error.code));
              if (res.data.left) router.push("/settings");
              else router.refresh();
            })
          }
        >
          {isSelf ? t("leave") : t("remove")}
        </Button>
      ) : null}
    </div>
  );
}

export function AcceptInvite({ token }: { token: string }) {
  const t = useTranslations("org.invite");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {err(error)}
        </p>
      ) : null}
      <Button
        type="button"
        className="w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await acceptInvite(token);
            if (!res.ok) return setError(res.error.code);
            router.replace(`/org/${res.data.slug}`);
          })
        }
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("accept")}
      </Button>
    </div>
  );
}
