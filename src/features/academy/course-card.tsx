import { Clock, Download, Star, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Photo, photoFor } from "@/components/brand/photo";
import { Link } from "@/i18n/navigation";
import type { CourseCard } from "@/server/queries/academy";

export async function CourseCardView({ course }: { course: CourseCard }) {
  const t = await getTranslations("academy.card");
  const price =
    course.price_minor === 0
      ? t("free")
      : new Intl.NumberFormat("fr-CM", {
          style: "currency",
          currency: course.currency,
          maximumFractionDigits: 0,
        }).format(course.price_minor);
  return (
    <li className="flex card-hover flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="relative aspect-[21/9] overflow-hidden bg-secondary sm:aspect-[16/9]">
        <Photo
          name={photoFor(course.slug)}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-900/50 to-transparent" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium tracking-wide text-brand-text uppercase">
          {t(`level.${course.level}` as "level.beginner")} ·{" "}
          {course.language.toUpperCase()}
        </p>
        <h2 className="mt-1 text-lg font-semibold">
          <Link
            href={`/courses/${course.slug}`}
            className="hover:underline focus-visible:underline"
          >
            {course.title}
          </Link>
        </h2>
        {course.subtitle ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {course.subtitle}
          </p>
        ) : null}
        <p className="mt-2 text-xs text-muted-foreground">
          {course.instructor_name}
        </p>
        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {course.est_minutes > 0 ? (
            <li className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden="true" />
              {t("minutes", { count: course.est_minutes })}
            </li>
          ) : null}
          {course.est_data_mb > 0 ? (
            <li className="inline-flex items-center gap-1">
              <Download className="size-3.5" aria-hidden="true" />~
              {course.est_data_mb} MB
            </li>
          ) : null}
          {course.rating_count > 0 ? (
            <li className="inline-flex items-center gap-1">
              <Star className="size-3.5" aria-hidden="true" />
              {course.rating_avg} ({course.rating_count})
            </li>
          ) : null}
          <li className="inline-flex items-center gap-1">
            <Users className="size-3.5" aria-hidden="true" />
            {course.enrollment_count}
          </li>
        </ul>
        <p className="mt-auto pt-3 font-semibold">{price}</p>
      </div>
    </li>
  );
}
