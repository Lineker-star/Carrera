import { Building2 } from "lucide-react";
import Image from "next/image";
import { orgLogoUrl } from "@/lib/org-logo";
import { cn } from "@/lib/utils";

/** Organisation logo, or a neutral building icon when none was uploaded. Decorative: the name sits next to it. */
export function OrgLogo({
  path,
  size = 48,
  className,
}: {
  path: string | null | undefined;
  size?: number;
  className?: string;
}) {
  const url = orgLogoUrl(path);
  return (
    <span
      style={{ width: size, height: size }}
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-xl bg-secondary text-secondary-foreground",
        className,
      )}
    >
      {url ? (
        <Image
          src={url}
          alt=""
          width={size}
          height={size}
          className="size-full bg-white object-contain"
        />
      ) : (
        <Building2 className="size-1/2" aria-hidden="true" />
      )}
    </span>
  );
}
