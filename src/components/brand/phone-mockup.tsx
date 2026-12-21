import {
  BookOpen,
  BriefcaseBusiness,
  Home,
  ShieldCheck,
  TrendingUp,
  User,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Logo } from "./logo";

/**
 * Decorative phone showing the app's structure (no sample data).
 * Hidden from assistive tech: it repeats the pillars listed beside it.
 */
export async function PhoneMockup({ className }: { className?: string }) {
  const t = await getTranslations("home.pillars");
  const rows = [
    { key: "learn", Icon: BookOpen },
    { key: "prove", Icon: ShieldCheck },
    { key: "work", Icon: BriefcaseBusiness },
    { key: "grow", Icon: TrendingUp },
  ] as const;
  return (
    <div aria-hidden="true" className={className}>
      <div className="relative mx-auto w-[17rem] rounded-[2.5rem] border-[10px] border-navy-900 bg-background p-3 text-foreground shadow-2xl ring-1 shadow-black/40 ring-white/20 sm:w-[19rem]">
        <div className="mx-auto mb-3 h-5 w-24 rounded-full bg-navy-900" />
        <div className="flex items-center justify-between px-1 pb-3">
          <Logo size={24} />
          <span className="size-7 rounded-full bg-secondary" />
        </div>
        <div className="space-y-2.5">
          {rows.map(({ key, Icon }, i) => (
            <div
              key={key}
              className="flex items-center gap-3 rounded-2xl border bg-card p-3"
            >
              <span
                className={
                  i === 0
                    ? "grid size-10 place-items-center rounded-xl bg-highlight text-highlight-foreground"
                    : "grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground"
                }
              >
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{t(`${key}.title`)}</p>
                <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-muted" />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-around rounded-2xl border bg-card py-2.5 text-muted-foreground">
          <Home className="size-5 text-brand-text" />
          <BookOpen className="size-5" />
          <BriefcaseBusiness className="size-5" />
          <ShieldCheck className="size-5" />
          <User className="size-5" />
        </div>
      </div>
    </div>
  );
}
