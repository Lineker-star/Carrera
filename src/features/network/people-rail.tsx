import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Suggestion } from "@/server/queries/network";
import { PersonActions } from "./people-actions";

function initials(name: string | null) {
  return (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

/** Swipeable "People you may know" cards: the local community at a glance, one tap to connect. */
export async function PeopleRail({ people }: { people: Suggestion[] }) {
  const t = await getTranslations("network.rail");
  if (people.length === 0) return null;
  return (
    <section aria-labelledby="rail-h" className="space-y-2">
      <div className="flex items-end justify-between gap-3">
        <h2 id="rail-h" className="text-lg font-bold">
          {t("title")}
        </h2>
        <Link
          href="/network/people"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-text"
        >
          {t("all")}
        </Link>
      </div>
      <ul className="hscroll">
        {people.map((p) => (
          <li
            key={p.id}
            className="flex w-40 shrink-0 snap-start flex-col items-center gap-2 rounded-2xl border bg-card p-3 text-center"
          >
            <span
              aria-hidden="true"
              className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-brand/30 to-highlight/40 text-lg font-bold"
            >
              {initials(p.name)}
            </span>
            {p.handle ? (
              <Link
                href={`/u/${p.handle}`}
                className="line-clamp-1 text-sm font-semibold hover:underline"
              >
                {p.name}
              </Link>
            ) : (
              <span className="line-clamp-1 text-sm font-semibold">
                {p.name}
              </span>
            )}
            <span className="line-clamp-2 min-h-8 text-xs text-muted-foreground">
              {p.headline ??
                (p.mutual > 0
                  ? t("mutual", { count: p.mutual })
                  : p.shared_skills > 0
                    ? t("skills", { count: p.shared_skills })
                    : "")}
            </span>
            <PersonActions userId={p.id} relation="none" />
          </li>
        ))}
      </ul>
    </section>
  );
}
