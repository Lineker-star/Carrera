"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/features/network/use-action";
import { GIG_CATEGORIES } from "./categories";
import { deleteGigListing, saveGigListing } from "@/server/actions/gigs";
import type { MyGigListing } from "@/server/queries/gigs";

export function ListingForm({ listing }: { listing?: MyGigListing }) {
  const t = useTranslations("gigs.listing");
  const [title, setTitle] = useState(listing?.title ?? "");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [category, setCategory] = useState<string>(
    listing?.category ?? "other",
  );
  const [city, setCity] = useState(listing?.city ?? "");
  const [price, setPrice] = useState(String(listing?.base_price_minor ?? ""));
  const [active, setActive] = useState(
    (listing?.status ?? "active") === "active",
  );
  const { pending, run } = useAction();
  const uid = listing?.id ?? "new";
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        run(
          () =>
            saveGigListing({
              id: listing?.id ?? null,
              title,
              description,
              category,
              city,
              price: Number(price),
              status: active ? "active" : "paused",
            }),
          () => {
            if (!listing) {
              setTitle("");
              setDescription("");
              setPrice("");
            }
          },
          t("saved"),
        );
      }}
    >
      <h2 className="text-base font-semibold">
        {listing ? listing.title : t("createTitle")}
      </h2>
      <div className="space-y-1">
        <label htmlFor={`l-title-${uid}`} className="text-sm font-medium">
          {t("title")}
        </label>
        <Input
          id={`l-title-${uid}`}
          required
          minLength={5}
          maxLength={120}
          value={title}
          onChange={(ev) => setTitle(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={`l-desc-${uid}`} className="text-sm font-medium">
          {t("description")}
        </label>
        <Textarea
          id={`l-desc-${uid}`}
          maxLength={3000}
          value={description}
          onChange={(ev) => setDescription(ev.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor={`l-cat-${uid}`} className="text-sm font-medium">
            {t("category")}
          </label>
          <select
            id={`l-cat-${uid}`}
            className="min-h-11 w-full rounded-lg border bg-background px-2 text-sm"
            value={category}
            onChange={(ev) => setCategory(ev.target.value)}
          >
            {GIG_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`categories.${c}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor={`l-city-${uid}`} className="text-sm font-medium">
            {t("city")}
          </label>
          <Input
            id={`l-city-${uid}`}
            maxLength={80}
            value={city}
            onChange={(ev) => setCity(ev.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`l-price-${uid}`} className="text-sm font-medium">
            {t("price")}
          </label>
          <Input
            id={`l-price-${uid}`}
            type="number"
            required
            min={500}
            inputMode="numeric"
            value={price}
            onChange={(ev) => setPrice(ev.target.value)}
          />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={active}
          onChange={(ev) => setActive(ev.target.checked)}
        />
        {t("visible")}
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {listing ? t("save") : t("create")}
        </Button>
        {listing ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={pending}
            onClick={() => run(() => deleteGigListing(listing.id))}
          >
            {t("delete")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
