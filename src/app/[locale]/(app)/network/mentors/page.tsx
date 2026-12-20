import { GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MentorProfileForm,
  RequestSessionForm,
  SessionActions,
} from "@/features/network/mentor-parts";
import { PersonName } from "@/features/network/post-parts";
import { requireOnboardedUser } from "@/server/auth/guards";
import {
  getMyMentorProfile,
  getMySessions,
  listMentors,
} from "@/server/queries/network";

const hasStarted = (iso: string) => new Date(iso).getTime() < Date.now();

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/network/mentors">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "network.mentors" });
  return { title: t("title"), robots: { index: false } };
}

export default async function MentorsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/network/mentors">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/network/mentors");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const [t, format, mentors, mine, sessions] = await Promise.all([
    getTranslations("network.mentors"),
    getFormatter(),
    listMentors(q),
    getMyMentorProfile(),
    getMySessions(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {sessions.length > 0 ? (
        <section aria-labelledby="sessions-h" className="space-y-2">
          <h2 id="sessions-h" className="text-lg font-semibold">
            {t("mySessions")}
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {sessions.map((s) => (
              <li key={s.id} className="space-y-2 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {s.i_am_mentor ? t("withMentee") : t("withMentor")}{" "}
                    <PersonName person={s.other} />
                  </span>
                  <Badge variant="secondary">{t(`status.${s.status}`)}</Badge>
                </div>
                <p className="text-muted-foreground">
                  <time dateTime={s.starts_at}>
                    {format.dateTime(new Date(s.starts_at), {
                      dateStyle: "full",
                      timeStyle: "short",
                      timeZone: "Africa/Douala",
                    })}
                  </time>
                  {" · "}
                  {t("minutes", { count: s.minutes })}
                </p>
                <p>{s.topic}</p>
                <SessionActions
                  sessionId={s.id}
                  status={s.status}
                  iAmMentor={s.i_am_mentor}
                  past={hasStarted(s.starts_at)}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="find-h" className="space-y-3">
        <h2 id="find-h" className="text-lg font-semibold">
          {t("findTitle")}
        </h2>
        <form
          role="search"
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
        >
          <label htmlFor="mentor-q" className="sr-only">
            {t("searchLabel")}
          </label>
          <Input
            id="mentor-q"
            name="q"
            defaultValue={q}
            placeholder={t("searchPlaceholder")}
            className="min-h-11 min-w-0 flex-1"
          />
          <Button type="submit" className="min-h-11 shrink-0">
            {t("search")}
          </Button>
        </form>
        {mentors.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title={t("emptyTitle")}
            description={t("emptyBody")}
          />
        ) : (
          <ul className="space-y-3">
            {mentors.map((m) => (
              <li
                key={m.id}
                className="space-y-2 rounded-xl border bg-card p-4"
              >
                <h3 className="font-semibold">
                  {m.name ?? t("unknownMember")}
                </h3>
                <p className="text-sm">{m.headline}</p>
                {m.bio ? (
                  <p className="text-sm text-muted-foreground">{m.bio}</p>
                ) : null}
                <p className="flex flex-wrap gap-1">
                  {m.expertise.map((x) => (
                    <Badge key={x} variant="outline">
                      {x}
                    </Badge>
                  ))}
                </p>
                <RequestSessionForm mentorId={m.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <MentorProfileForm profile={mine} />
    </div>
  );
}
