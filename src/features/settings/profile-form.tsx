"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { usePathname, useRouter } from "@/i18n/navigation";
import { profileSchema, type ProfileInput } from "@/features/auth/schemas";
import { updateProfile } from "@/server/actions/profile";

type Props = { defaults: ProfileInput };

export function ProfileForm({ defaults }: Props) {
  const t = useTranslations("settings");
  const e = useTranslations("errors");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    start(async () => {
      const res = await updateProfile(values);
      if (!res.ok) {
        toast.error(e(res.error.code as Parameters<typeof e>[0]));
        return;
      }
      toast.success(t("saved"));
      if (res.data.locale !== locale) {
        router.replace(pathname, { locale: res.data.locale });
      } else {
        router.refresh();
      }
    });
  });

  const field = (
    name: "full_name" | "headline" | "region" | "city",
    autoComplete?: string,
  ) => (
    <div className="space-y-2">
      <Label htmlFor={name}>{t(`fields.${name}`)}</Label>
      <Input
        id={name}
        autoComplete={autoComplete}
        aria-invalid={Boolean(errors[name])}
        {...form.register(name)}
      />
      {errors[name] ? (
        <p role="alert" className="text-sm text-destructive">
          {e("invalid_input")}
        </p>
      ) : null}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {field("full_name", "name")}
      {field("headline")}
      <div className="space-y-2">
        <Label htmlFor="bio">{t("fields.bio")}</Label>
        <Textarea
          id="bio"
          rows={4}
          maxLength={2000}
          {...form.register("bio")}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("region", "address-level1")}
        {field("city", "address-level2")}
      </div>
      <div className="space-y-2">
        <Label htmlFor="locale">{t("fields.locale")}</Label>
        <select
          id="locale"
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          {...form.register("locale")}
        >
          <option value="fr">Français</option>
          <option value="en">English</option>
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("save")}
      </Button>
    </form>
  );
}
