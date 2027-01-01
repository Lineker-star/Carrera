import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  EXPERIENCE_LEVELS,
  JOB_SORTS,
  JOB_TYPES,
  WORKPLACES,
  type JobSearchParams,
} from "./schemas";

const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-2 text-sm";

function Pill({
  name,
  value,
  checked,
  label,
}: {
  name: string;
  value: string;
  checked?: boolean;
  label: string;
}) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-background px-3 text-sm has-checked:border-brand has-checked:bg-brand/15 has-checked:font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className="size-4 accent-brand outline-none"
      />
      {label}
    </label>
  );
}

/** The job filters as plain form fields; used in the page on computers and in the sheet on phones. */
export function JobFilterFields({
  idPrefix,
  sp,
  withSort = false,
}: {
  idPrefix: string;
  sp: JobSearchParams;
  withSort?: boolean;
}) {
  const t = useTranslations("jobs.search");
  const tj = useTranslations("jobs");
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <div className="grid gap-4 pt-2 lg:grid-cols-3">
      {sp.region ? (
        <input type="hidden" name="region" value={sp.region} />
      ) : null}
      {sp.skill_ids?.map((s) => (
        <input key={s} type="hidden" name="skill_ids" value={s} />
      ))}
      {withSort ? (
        <div className="space-y-1">
          <Label htmlFor={id("sort")}>{t("sort")}</Label>
          <select
            id={id("sort")}
            name="sort"
            className={selectCls}
            defaultValue={sp.sort ?? ""}
          >
            <option value="">{t("sortDefault")}</option>
            {JOB_SORTS.map((x) => (
              <option key={x} value={x}>
                {t(`sorts.${x}`)}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("type")}</legend>
        <div className="flex flex-wrap gap-2">
          {JOB_TYPES.map((x) => (
            <Pill
              key={x}
              name="types"
              value={x}
              checked={sp.types?.includes(x)}
              label={tj(`types.${x}`)}
            />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("workplace")}</legend>
        <div className="flex flex-wrap gap-2">
          {WORKPLACES.map((x) => (
            <Pill
              key={x}
              name="workplaces"
              value={x}
              checked={sp.workplaces?.includes(x)}
              label={tj(`workplaces.${x}`)}
            />
          ))}
          <Pill
            name="verified_only"
            value="1"
            checked={sp.verified_only}
            label={t("verifiedOnly")}
          />
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        <div className="space-y-1">
          <Label htmlFor={id("city")}>{t("city")}</Label>
          <Input
            id={id("city")}
            name="city"
            className="min-h-11"
            maxLength={80}
            defaultValue={sp.city}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={id("salary")}>{t("salaryMin")}</Label>
          <Input
            id={id("salary")}
            name="salary_min"
            type="number"
            min={0}
            max={999999999}
            inputMode="numeric"
            className="min-h-11"
            defaultValue={sp.salary_min}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={id("experience")}>{t("experience")}</Label>
          <select
            id={id("experience")}
            name="experience"
            className={selectCls}
            defaultValue={sp.experience ?? ""}
          >
            <option value="">{t("any")}</option>
            {EXPERIENCE_LEVELS.map((x) => (
              <option key={x} value={x}>
                {tj(`experience.${x}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={id("posted")}>{t("posted")}</Label>
          <select
            id={id("posted")}
            name="posted_days"
            className={selectCls}
            defaultValue={sp.posted_days ?? ""}
          >
            <option value="">{t("any")}</option>
            <option value="1">{t("last24h")}</option>
            <option value="7">{t("last7d")}</option>
            <option value="30">{t("last30d")}</option>
          </select>
        </div>
      </div>
    </div>
  );
}
