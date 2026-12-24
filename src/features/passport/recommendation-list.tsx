import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type {
  MyRecommendation,
  PublicRecommendation,
} from "@/server/queries/recommendations";
import { ReviewButtons } from "./recommendation-forms";

type Item = PublicRecommendation & { status?: MyRecommendation["status"] };

/** Recommendation cards. With `manage`, the owner also sees status and accept/hide/delete controls. */
export async function RecommendationList({
  items,
  manage,
}: {
  items: Item[];
  manage?: "recipient" | "author";
}) {
  const [t, format] = await Promise.all([
    getTranslations("passport.recommend"),
    getFormatter(),
  ]);
  return (
    <ul className="space-y-3">
      {items.map((r) => (
        <li key={r.id} className="space-y-2 rounded-xl border bg-card p-4">
          <p className="text-sm">
            {r.person.handle ? (
              <Link
                href={`/u/${r.person.handle}`}
                className="font-semibold underline-offset-2 hover:underline"
              >
                {r.person.name ?? r.person.handle}
              </Link>
            ) : (
              <span className="font-semibold">{r.person.name ?? "—"}</span>
            )}
            <span className="text-muted-foreground">
              {" · "}
              {t(`relationships.${r.relationship as "colleague"}`)}
              {" · "}
              {format.dateTime(new Date(r.created_at), { dateStyle: "medium" })}
            </span>
            {manage && r.status ? (
              <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs">
                {t(`status.${r.status}`)}
              </span>
            ) : null}
          </p>
          <p className="text-sm whitespace-pre-line">{r.body}</p>
          {manage ? (
            <ReviewButtons
              id={r.id}
              status={r.status ?? "pending"}
              mine={manage}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
